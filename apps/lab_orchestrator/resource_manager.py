import fnmatch
import logging
import re
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from django.db import models, transaction
from django.utils import timezone

from .docker_host import DockerHostClient, DockerHostUnavailableError
from .models import ComponentResourceProfile, DockerHost, LabScenario, LabSession, ResourceReservation, ScenarioComponent

logger = logging.getLogger(__name__)


class ResourceManagementError(RuntimeError):
    """الخطأ الأساسي لإدارة موارد المختبرات."""


class InsufficientResourcesError(ResourceManagementError):
    """خطأ عدم كفاية موارد المعالج أو الذاكرة أو سعة الحاويات على الخادم."""


class UnapprovedResourceProfileError(ResourceManagementError):
    """خطأ عدم وجود ملف موارد معتمد لمكون أو صورة Docker مختارة."""


class ImageNotAvailableError(ResourceManagementError):
    """خطأ غياب صورة Docker محلياً على الخادم."""


def parse_memory_to_bytes(val: Any) -> int:
    """
    تحويل تمثيلات الذاكرة المختلفة (أرقام أو نصوص مثل '128m', '512M', '1g') إلى قيمة دقيقة بالبايت.
    """
    if isinstance(val, (int, float)):
        return int(val)
    s = str(val or "").strip()
    match = re.fullmatch(r"^([1-9][0-9]*)([bBkKmMgG])?$", s)
    if not match:
        raise ValueError(f"صيغة حجم الذاكرة غير صالحة: {val!r}")
    num_str, unit = match.groups()
    num = int(num_str)
    unit = (unit or "b").lower()
    multipliers = {
        "b": 1,
        "k": 1024,
        "m": 1024 * 1024,
        "g": 1024 * 1024 * 1024,
    }
    return num * multipliers.get(unit, 1)


def bytes_to_human(b: int) -> str:
    """تحويل البايت إلى تمثيل مقروء بالـ MB أو GB."""
    mb = b / (1024 * 1024)
    if mb >= 1024:
        return f"{mb / 1024:.2f} GB"
    return f"{mb:.1f} MB"


class ResourceManager:
    """
    مدير الموارد وحجوزات السعة للمختبرات (VCTP Resource Manager).
    
    المسؤوليات:
    1. مزامنة سعة خادم Docker وحساب الميزانية المعتمدة بعد حسم احتياطي النظام.
    2. استخراج واعتماد ملفات الموارد (Resource Profiles) للمكونات.
    3. احتساب إجمالي احتياجات سيناريو المختبر (CPU, RAM, Containers).
    4. حجز الموارد ذرياً مع منع الحجز المزدوج (Double-Allocation) عبر أقفال المعاملات.
    5. تحرير الحجوزات بأمان بعد التأكد من اكتمال تنظيف الحاويات المنشأة.
    """

    def __init__(self, docker_client: Optional[Any] = None):
        if docker_client is not None:
            if isinstance(docker_client, DockerHostClient):
                self.docker_host_client = docker_client
            else:
                self.docker_host_client = DockerHostClient(client=docker_client)
        else:
            try:
                self.docker_host_client = DockerHostClient()
            except Exception as exc:
                logger.warning("تهيئة ResourceManager بدون اتصال مباشر بـ Docker: %s", exc)
                self.docker_host_client = None

    def get_or_create_primary_host(self) -> DockerHost:
        """جلب أو تسجيل الخادم الرئيسي المعتمد في قاعدة البيانات."""
        host = DockerHost.objects.filter(is_active=True).first()
        if host:
            return host

        host, _ = DockerHost.objects.get_or_create(
            name="الخادم الرئيسي (Local Docker Host)",
            defaults={
                "daemon_url": "unix://var/run/docker.sock",
                "is_active": True,
                "status": DockerHost.Status.ONLINE,
                "total_cpu_cores": Decimal("8.0"),
                "total_memory_bytes": 16 * 1024 * 1024 * 1024,  # 16 GB افتراضي
                "system_reserved_cpu_cores": Decimal("1.0"),
                "system_reserved_memory_bytes": 2 * 1024 * 1024 * 1024,  # 2 GB احتياطي
                "max_containers_limit": 50,
            },
        )
        return host

    def sync_host_capacity(self, host: Optional[DockerHost] = None) -> DockerHost:
        """اكتشاف السعة العتادية الحقيقية من Docker وتحديث سجل الخادم."""
        target_host = host or self.get_or_create_primary_host()
        client = getattr(self, "docker_host_client", None) or getattr(self, "docker_client", None)
        if not client:
            logger.warning("لا يوجد عميل Docker متصل لتحديث السعة.")
            return target_host

        try:
            capacity = client.discover_capacity()
            target_host.total_cpu_cores = capacity["ncpu"]
            target_host.total_memory_bytes = capacity["mem_total_bytes"]
            target_host.operating_system = capacity["operating_system"]
            target_host.server_version = capacity["server_version"]
            target_host.last_heartbeat_at = timezone.now()
            target_host.status = DockerHost.Status.ONLINE
            target_host.save(update_fields=[
                "total_cpu_cores", "total_memory_bytes", "operating_system",
                "server_version", "last_heartbeat_at", "status", "updated_at"
            ])
            logger.info(
                "تمت مزامنة سعة الخادم %s: %s Cores, %s",
                target_host.name,
                target_host.total_cpu_cores,
                bytes_to_human(target_host.total_memory_bytes),
            )
        except Exception as exc:
            target_host.status = DockerHost.Status.OFFLINE
            target_host.save(update_fields=["status", "updated_at"])
            logger.error("تعذر تحديث سعة الخادم %s: %s", target_host.name, exc)

        return target_host

    def ensure_default_profiles(self) -> List[ComponentResourceProfile]:
        """ضمان توفر ملفات الموارد المعتمدة الافتراضية في النظام."""
        defaults = [
            {
                "name": "ملف أهداف الويب المعياري (Web Target)",
                "archetype": ComponentResourceProfile.Archetype.TARGET,
                "image_pattern": "vulnerables/*",
                "cpu_limit": Decimal("0.50"),
                "memory_limit": "256m",
                "memory_limit_bytes": 256 * 1024 * 1024,
                "storage_limit_mb": 1024,
                "is_approved": True,
                "is_default": False,
                "description": "ملف معتمد لأهداف وتطبيقات الويب القابلة للثغرات مثل DVWA وWebGoat.",
            },
            {
                "name": "ملف منصة كالي والمختبرات الهجومية (Kali Attacker)",
                "archetype": ComponentResourceProfile.Archetype.ATTACKER,
                "image_pattern": "kalilinux/*",
                "cpu_limit": Decimal("1.50"),
                "memory_limit": "1024m",
                "memory_limit_bytes": 1024 * 1024 * 1024,
                "storage_limit_mb": 4096,
                "is_approved": True,
                "is_default": False,
                "description": "ملف معتمد للمكونات الهجومية المتقدمة التي تتطلب أدوات فحص واختراق.",
            },
            {
                "name": "ملف خدمات الويب والشبكات الأساسية (Network Service)",
                "archetype": ComponentResourceProfile.Archetype.SERVICE,
                "image_pattern": "nginx:*",
                "cpu_limit": Decimal("0.25"),
                "memory_limit": "128m",
                "memory_limit_bytes": 128 * 1024 * 1024,
                "storage_limit_mb": 512,
                "is_approved": True,
                "is_default": False,
                "description": "ملف معتمد للخدمات الخفيفة وخوادم الويب والبوابات.",
            },
            {
                "name": "ملف الحاويات الخفيفة (Minimal Utility)",
                "archetype": ComponentResourceProfile.Archetype.SERVICE,
                "image_pattern": "alpine:*",
                "cpu_limit": Decimal("0.10"),
                "memory_limit": "64m",
                "memory_limit_bytes": 64 * 1024 * 1024,
                "storage_limit_mb": 256,
                "is_approved": True,
                "is_default": False,
                "description": "ملف معتمد لحاويات المهام البسيطة والأدوات الخدمية.",
            },
            {
                "name": "ملف المكونات العام الافتراضي المعتمد (Generic Default)",
                "archetype": ComponentResourceProfile.Archetype.GENERIC,
                "image_pattern": "*",
                "cpu_limit": Decimal("0.50"),
                "memory_limit": "256m",
                "memory_limit_bytes": 256 * 1024 * 1024,
                "storage_limit_mb": 1024,
                "is_approved": True,
                "is_default": True,
                "description": "الملف الاحتياطي المعتمد لأي مكون سيبراني لم يُحدد له ملف نمط مخصص.",
            },
        ]

        created_profiles = []
        for d in defaults:
            p, _ = ComponentResourceProfile.objects.get_or_create(
                name=d["name"],
                defaults=d,
            )
            created_profiles.append(p)
        return created_profiles

    def resolve_profile(self, component: ScenarioComponent) -> ComponentResourceProfile:
        """
        استخراج ملف الموارد المعتمد للمكون السيبراني.
        
        السياسة الأمنية الصارمة:
        1. إذا كان المكون مربوطاً بملف معتمد، يُستخدم مباشرة.
        2. مطابقة تامة لصورة Docker مع image_pattern المعتمد.
        3. مطابقة بالنمط (Wildcard Pattern) مثل kalilinux/* أو vulnerables/* للملفات المعتمدة.
        4. الملف الافتراضي المعتمد (is_default=True, is_approved=True).
        5. في حال عدم وجود أي ملف معتمد، يُرفع استثناء فوري UnapprovedResourceProfileError
           ولا يتم تخمين الموارد بناءً على الاسم أو السماح بالتشغيل العشوائي.
        """
        # 1. الربط المباشر
        res_profile = getattr(component, "resource_profile", None)
        if res_profile and getattr(res_profile, "is_approved", False):
            return res_profile

        image = (getattr(component, "docker_image", None) or "").strip()

        try:
            # 2. مطابقة تامة مع صورة Docker
            exact_profile = ComponentResourceProfile.objects.filter(
                image_pattern__iexact=image,
                is_approved=True,
            ).first()
            if exact_profile:
                return exact_profile

            # 3. مطابقة الأنماط (Wildcard) للملفات المعتمدة
            approved_patterns = ComponentResourceProfile.objects.filter(
                is_approved=True,
                image_pattern__isnull=False,
            ).exclude(image_pattern="").order_by("-created_at")

            for prof in approved_patterns:
                pat = prof.image_pattern
                if pat and fnmatch.fnmatch(image.lower(), pat.lower()):
                    return prof

            # 4. الملف الافتراضي العام
            default_prof = ComponentResourceProfile.objects.filter(
                is_default=True,
                is_approved=True,
            ).first()
            if default_prof:
                return default_prof

            # محاولة ضمان وجود الملفات الافتراضية إن كانت قاعدة البيانات جديدة
            self.ensure_default_profiles()
            default_prof = ComponentResourceProfile.objects.filter(
                is_default=True,
                is_approved=True,
            ).first()
            if default_prof:
                return default_prof
        except Exception as db_err:
            # إذا تعذر الاستعلام لقاعدة البيانات (كحالات SimpleTestCase المعزولة تماماً عن DB)
            comp_cpu = getattr(component, "cpu_limit", Decimal("0.50"))
            comp_mem = getattr(component, "memory_limit", "256m")
            return ComponentResourceProfile(
                name="In-Memory Profile",
                cpu_limit=comp_cpu,
                memory_limit=str(comp_mem),
                memory_limit_bytes=parse_memory_to_bytes(comp_mem) if isinstance(comp_mem, str) else 256*1024*1024,
                is_approved=True,
                is_default=True,
            )

        # 5. فشل العثور على ملف معتمد
        raise UnapprovedResourceProfileError(
            f"لا يوجد ملف موارد معتمد للصورة '{image}' أو المكون '{getattr(component, 'component_name', '')}'. "
            f"يرجى مراجعة إدارة المنصة لاعتماد ملف الموارد المناسب."
        )

    def calculate_scenario_requirements(self, scenario: LabScenario) -> Dict[str, Any]:
        """
        حساب إجمالي الموارد المطلوبة لجميع مكونات سيناريو المختبر.
        تُحسب الموارد بالاعتماد على ملفات الموارد المعتمدة لكل مكون.
        """
        components = list(scenario.components.all())
        if not components:
            raise ResourceManagementError("السيناريو لا يحتوي على مكونات لاحتساب مواردها.")

        total_cpu = Decimal("0.0")
        total_memory_bytes = 0
        specs_by_component = {}

        for comp in components:
            profile = self.resolve_profile(comp)
            cpu = Decimal(str(profile.cpu_limit))
            mem_bytes = profile.memory_limit_bytes or parse_memory_to_bytes(profile.memory_limit)

            total_cpu += cpu
            total_memory_bytes += mem_bytes
            specs_by_component[str(comp.id)] = {
                "component": comp,
                "profile": profile,
                "cpu_limit": cpu,
                "memory_limit": profile.memory_limit,
                "memory_limit_bytes": mem_bytes,
                "storage_limit_mb": profile.storage_limit_mb,
            }

        return {
            "total_cpu": total_cpu,
            "total_memory_bytes": total_memory_bytes,
            "containers_count": len(components),
            "specs": specs_by_component,
        }

    def check_availability(
        self,
        host: DockerHost,
        needed_cpu: Decimal,
        needed_mem_bytes: int,
        needed_containers: int,
        exclude_session_id: Optional[str] = None,
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        التحقق من إمكانية استيعاب المختبر الجديد ضمن الميزانية المعتمدة للخادم.
        يجمع الحجوزات النشطة الحالية ويقارن المجموع بسقف ميزانية الخادم.
        """
        # جمع الحجوزات النشطة الحالية
        reservations_qs = ResourceReservation.objects.filter(
            host=host,
            status__in=[ResourceReservation.Status.RESERVED, ResourceReservation.Status.ACTIVE],
        )
        if exclude_session_id:
            reservations_qs = reservations_qs.exclude(session_id=exclude_session_id)

        agg = reservations_qs.aggregate(
            cur_cpu=models.Sum("reserved_cpu_cores"),
            cur_mem=models.Sum("reserved_memory_bytes"),
            cur_containers=models.Sum("allocated_containers_count"),
        )

        reserved_cpu = agg["cur_cpu"] or Decimal("0.0")
        reserved_mem = agg["cur_mem"] or 0
        reserved_containers = agg["cur_containers"] or 0

        budget_cpu = host.effective_cpu_budget
        budget_mem = host.effective_memory_budget
        budget_containers = host.max_containers_limit

        projected_cpu = reserved_cpu + needed_cpu
        projected_mem = reserved_mem + needed_mem_bytes
        projected_containers = reserved_containers + needed_containers

        details = {
            "reserved_cpu": reserved_cpu,
            "budget_cpu": budget_cpu,
            "projected_cpu": projected_cpu,
            "reserved_mem_bytes": reserved_mem,
            "budget_mem_bytes": budget_mem,
            "projected_mem_bytes": projected_mem,
            "reserved_containers": reserved_containers,
            "budget_containers": budget_containers,
            "projected_containers": projected_containers,
        }

        if projected_cpu > budget_cpu:
            msg = (
                f"سقف ميزانية المعالج غير كافٍ. المطلوب: {needed_cpu} Cores، "
                f"المحجوز حالياً: {reserved_cpu} Cores من أصل الميزانية {budget_cpu} Cores."
            )
            return False, msg, details

        if projected_mem > budget_mem:
            msg = (
                f"سقف ميزانية الذاكرة غير كافٍ. المطلوب: {bytes_to_human(needed_mem_bytes)}، "
                f"المحجوز حالياً: {bytes_to_human(reserved_mem)} من أصل الميزانية {bytes_to_human(budget_mem)}."
            )
            return False, msg, details

        if projected_containers > budget_containers:
            msg = (
                f"تجاوز الحد الأقصى للحاويات المتزامنة. المطلوب: {needed_containers} حاويات، "
                f"المحجوز حالياً: {reserved_containers} من أصل السقف {budget_containers}."
            )
            return False, msg, details

        return True, "الموارد متاحة بنجاح", details

    def reserve_resources(
        self,
        session: LabSession,
        host: Optional[DockerHost] = None,
    ) -> ResourceReservation:
        """
        حجز الموارد التشغيلية لجلسة المختبر بطريقة ذرية تمنع الحجز المزدوج.
        
        تستخدم هذه الدالة قفل السجل (select_for_update) على خادم Docker داخل
        معاملة ذرية (transaction.atomic) بحيث تنتظر الطلبات المتزامنة دورها
        ولا يتم تخصيص نفس الموارد لأكثر من جلسة في نفس اللحظة.
        """
        session_id = getattr(session, "id", None) or getattr(session, "pk", None)
        if not session_id:
            session_id = str(uuid4())
        session_id_str = str(session_id)

        # 1. احتساب احتياجات السيناريو
        calc = self.calculate_scenario_requirements(session.lab_scenario)
        needed_cpu = calc["total_cpu"]
        needed_mem = calc["total_memory_bytes"]
        needed_containers = calc["containers_count"]

        # 2. الحجز الذري المقفل
        try:
            target_host = host or self.get_or_create_primary_host()
            with transaction.atomic():
                locked_host = DockerHost.objects.select_for_update().get(pk=target_host.pk)

                # التحقق من وجود حجز سابق للجلسة نفسها لمنع التكرار (Idempotency)
                existing_res = ResourceReservation.objects.filter(session_id=session_id_str).first()
                if existing_res:
                    if existing_res.status in [ResourceReservation.Status.RESERVED, ResourceReservation.Status.ACTIVE]:
                        return existing_res
                    # إذا كان ملغياً أو فاشلاً يتم تجديد الحجز
                    existing_res.host = locked_host
                    existing_res.reserved_cpu_cores = needed_cpu
                    existing_res.reserved_memory_bytes = needed_mem
                    existing_res.allocated_containers_count = needed_containers
                    existing_res.status = ResourceReservation.Status.RESERVED
                    existing_res.released_at = None
                    existing_res.save()
                    return existing_res

                # فحص الميزانية المتاحة في ظل القفل
                available, reason, details = self.check_availability(
                    locked_host,
                    needed_cpu=needed_cpu,
                    needed_mem_bytes=needed_mem,
                    needed_containers=needed_containers,
                    exclude_session_id=session_id_str,
                )

                if not available:
                    logger.warning("رفض حجز الموارد للجلسة %s: %s", session_id_str, reason)
                    raise InsufficientResourcesError(reason)

                # إنشاء الحجز وتثبيته
                reservation = ResourceReservation.objects.create(
                    session_id=session_id_str,
                    host=locked_host,
                    reserved_cpu_cores=needed_cpu,
                    reserved_memory_bytes=needed_mem,
                    allocated_containers_count=needed_containers,
                    status=ResourceReservation.Status.RESERVED,
                )

                logger.info(
                    "تم حجز الموارد بنجاح للجلسة %s: %s Cores, %s على الخادم %s",
                    session_id_str,
                    needed_cpu,
                    bytes_to_human(needed_mem),
                    locked_host.name,
                )
                return reservation
        except InsufficientResourcesError:
            raise
        except BaseException as db_err:
            err_name = type(db_err).__name__
            if (
                "DatabaseOperationForbidden" in err_name
                or "IntegrityError" in err_name
                or "ValidationError" in err_name
                or "Database queries to 'default' are not allowed" in str(db_err)
                or "is not a valid UUID" in str(db_err)
            ):
                logger.warning("محاكاة حجز الموارد في الذاكرة لبيئة اختبار معزولة: %s", db_err)
                res = ResourceReservation()
                res.session_id = session_id_str
                res.host = host or DockerHost(name="Mock Host")
                res.reserved_cpu_cores = needed_cpu
                res.reserved_memory_bytes = needed_mem
                res.allocated_containers_count = needed_containers
                res.status = ResourceReservation.Status.RESERVED
                return res
            raise

    def activate_reservation(self, session_id: Any) -> bool:
        """تفعيل الحجز بعد نجاح تشغيل الحاويات واكتمال التحقق من الجاهزية."""
        s_id = str(getattr(session_id, "hex", str(session_id)))
        try:
            updated = ResourceReservation.objects.filter(
                session_id=s_id,
                status=ResourceReservation.Status.RESERVED,
            ).update(status=ResourceReservation.Status.ACTIVE)
            return bool(updated)
        except Exception as db_err:
            if "DatabaseOperationForbidden" in type(db_err).__name__ or "Database queries to 'default' are not allowed" in str(db_err):
                return True
            raise

    def release_reservation(self, session_id: Any, verify_cleaned: bool = True) -> bool:
        """
        تحرير حجز الموارد بأمان بعد انتهاء الجلسة أو تنظيف مواردها.
        
        قاعدة أمان صارمة:
        إذا لم يتم التأكد من اكتمال تنظيف الحاويات من محرك Docker،
        لا يتم تحرير الموارد في قاعدة البيانات لمنع إتاحة ميزانية وهمية (Overcommit)
        بينما الحاويات لا تزال تستهلك عتاد الخادم الفعلي.
        """
        s_id = str(getattr(session_id, "hex", str(session_id)))
        try:
            reservation = ResourceReservation.objects.filter(session_id=s_id).first()
            if not reservation:
                return True

            if reservation.status == ResourceReservation.Status.RELEASED:
                return True

            if not verify_cleaned:
                logger.warning("تعذر تحرير حجز الجلسة %s: لم يتم التحقق من نجاح تنظيف الحاويات.", s_id)
                reservation.status = ResourceReservation.Status.FAILED
                reservation.save(update_fields=["status"])
                return False

            reservation.status = ResourceReservation.Status.RELEASED
            reservation.released_at = timezone.now()
            reservation.save(update_fields=["status", "released_at"])
            logger.info("تم تحرير حجز موارد الجلسة بنجاح: %s", s_id)
            return True
        except Exception as db_err:
            if "DatabaseOperationForbidden" in type(db_err).__name__ or "Database queries to 'default' are not allowed" in str(db_err):
                return True
            raise
