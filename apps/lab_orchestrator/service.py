import logging
import os
import re
import socket
import time
from datetime import timedelta
from decimal import Decimal, InvalidOperation

import docker
from asgiref.sync import sync_to_async
from django.db import transaction
from django.utils import timezone

from .models import LabSession, LabContainerNode
from .docker_host import DockerHostClient
from .resource_manager import ResourceManager, InsufficientResourcesError, UnapprovedResourceProfileError


logger = logging.getLogger(__name__)

# ────────────────────────────────────────────────────────────────────────────
# ملاحظة حول القفل والاستعادة:
# cleanup_status="IN_PROGRESS" يمنع التداخل المعتاد بين الطلبات المتزامنة،
# لكنه لا يُعدّ ضمانًا مطلقًا: إذا انهار العامل أثناء تنفيذ Docker، تبقى
# الجلسة عالقة في IN_PROGRESS دون أن يُكمل أحد التنظيف.
# لمعالجة هذه الحالة يجب تطبيق آلية استعادة خارجية (مثل مهمة دورية أو
# سجل مراقبة) تميّز بين عملية لا تزال نشطة وأخرى انهارت في منتصف طريقها.
# لا تُضاف هذه الآلية هنا؛ إذ يتطلب التمييز بين الحالتين معلومات خارج
# نطاق هذه الخدمة (مثل: معرف العملية أو وقت بدء القفل أو نبضات قلب خارجية).
# ────────────────────────────────────────────────────────────────────────────


class LabOrchestrationError(RuntimeError):
    """خطأ تشغيلي صادر عن محرك المختبرات."""


class LabOrchestrationService:
    """
    إدارة دورة حياة موارد Docker الخاصة بجلسات VCTP.

    هذه الطبقة مسؤولة عن التشغيل والتنظيف فقط.
    يجب أن تتولى طبقة الواجهة التحقق من هوية الطالب وصلاحيته
    للوصول إلى التكليف قبل طلب تشغيل الجلسة.
    """

    MANAGED_LABEL = "vctp_managed"
    SESSION_LABEL = "session_id"
    COMPONENT_LABEL = "component_id"

    # سياسة أولية متحفظة للقدرات الإضافية.
    # أي قدرة أخرى تتطلب مراجعة أمنية قبل السماح بها.
    ALLOWED_CAPABILITIES = {
        "NET_RAW",
        "NET_ADMIN",
        "CHOWN",
        "DAC_OVERRIDE",
        "SETUID",
        "SETGID",
        "FOWNER",
    }

    # محددات الموارد وسقوف الأمان
    MAX_CPU_LIMIT = Decimal("4.0")
    MIN_MEMORY_BYTES = 16 * 1024 * 1024        # 16 MB
    MAX_MEMORY_BYTES = 2048 * 1024 * 1024      # 2 GB

    # سياسة الصور المعتمدة للمختبرات
    ALLOWED_IMAGE_PREFIXES = (
        "nginx:",
        "nginx/",
        "nginxinc/",
        "alpine:",
        "alpine/",
        "vulnerables/",
        "kalilinux/",
        "vctp/",
        "busybox:",
        "python:",
    )
    DOCKER_IMAGE_RE = re.compile(
        r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*(?:/[a-zA-Z0-9_.-]+)*(?::[a-zA-Z0-9_.-]+)?$"
    )

    COMPONENT_NAME_RE = re.compile(
        r"^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,62}$"
    )
    MEMORY_RE = re.compile(r"^([1-9][0-9]*)([bBkKmMgG])?$")

    def __init__(self, client=None):
        try:
            self.client = client or docker.from_env()
            self.client.ping()
        except Exception as exc:
            logger.exception("تعذر الاتصال بمحرك Docker")
            raise LabOrchestrationError(
                "محرك Docker غير متاح."
            ) from exc

    @property
    def docker_host_client(self):
        if not hasattr(self, "_docker_host_client") or self._docker_host_client is None:
            self._docker_host_client = DockerHostClient(client=getattr(self, "client", None))
        return self._docker_host_client

    @docker_host_client.setter
    def docker_host_client(self, value):
        self._docker_host_client = value

    @property
    def resource_manager(self):
        if not hasattr(self, "_resource_manager") or self._resource_manager is None:
            self._resource_manager = ResourceManager(docker_client=self.docker_host_client)
        return self._resource_manager

    @resource_manager.setter
    def resource_manager(self, value):
        self._resource_manager = value

    @staticmethod
    def _session_id(value):
        """التحقق من معرّف الجلسة وتوحيد تمثيله."""
        try:
            return str(value if hasattr(value, "hex") else str(value))
        except Exception as exc:
            raise ValueError("معرّف الجلسة غير صالح.") from exc

    def _validate_component(self, component):
        """التحقق من إعدادات المكون قبل إنشاء موارد Docker."""
        if not self.COMPONENT_NAME_RE.fullmatch(
            component.component_name or ""
        ):
            raise ValueError(
                f"اسم المكون غير صالح: {component.component_name!r}"
            )

        image_name = (component.docker_image or "").strip()
        if not image_name or not self.DOCKER_IMAGE_RE.fullmatch(image_name):
            raise ValueError(
                f"صيغة صورة Docker غير صالحة للمكون {component.component_name}: {image_name!r}"
            )

        if not any(image_name.startswith(prefix) for prefix in self.ALLOWED_IMAGE_PREFIXES):
            raise ValueError(
                f"صورة Docker غير مصرح بها للمكون {component.component_name}: {image_name}."
            )

        if not 1 <= component.internal_port <= 65535:
            raise ValueError(
                f"المنفذ غير صالح للمكون {component.component_name}."
            )

        mem_match = self.MEMORY_RE.fullmatch(component.memory_limit or "")
        if not mem_match:
            raise ValueError(
                f"حد الذاكرة غير صالح للمكون {component.component_name}."
            )

        val_str, unit = mem_match.groups()
        val = int(val_str)
        unit = (unit or "b").lower()
        multipliers = {"b": 1, "k": 1024, "m": 1024 * 1024, "g": 1024 * 1024 * 1024}
        mem_bytes = val * multipliers.get(unit, 1)

        if not (self.MIN_MEMORY_BYTES <= mem_bytes <= self.MAX_MEMORY_BYTES):
            raise ValueError(
                f"حد الذاكرة للمكون {component.component_name} يجب أن يكون بين 16MB و 2GB."
            )

        try:
            cpu_limit = Decimal(str(component.cpu_limit))
        except (InvalidOperation, ValueError) as exc:
            raise ValueError(
                f"حد المعالج غير صالح للمكون {component.component_name}."
            ) from exc

        if not cpu_limit.is_finite() or cpu_limit <= 0:
            raise ValueError(
                f"يجب أن يكون حد المعالج موجبًا للمكون "
                f"{component.component_name}."
            )

        if cpu_limit > self.MAX_CPU_LIMIT:
            raise ValueError(
                f"حد المعالج لا يمكن أن يتجاوز {self.MAX_CPU_LIMIT} للمكون "
                f"{component.component_name}."
            )

        capabilities = component.capabilities or []
        if not isinstance(capabilities, list):
            raise ValueError(
                f"قائمة الصلاحيات غير صالحة للمكون "
                f"{component.component_name}."
            )

        invalid_caps = set(capabilities) - self.ALLOWED_CAPABILITIES
        if invalid_caps:
            raise ValueError(
                f"صلاحيات غير مسموح بها للمكون "
                f"{component.component_name}: {sorted(invalid_caps)}"
            )

        return cpu_limit

    @staticmethod
    def _network_name(session_id):
        # UUID الكامل يمنع الاعتماد على بادئة قصيرة قد تتصادم.
        return f"vctp-net-{session_id.replace('-', '')}"

    @staticmethod
    def _container_name(session_id, component_id):
        session_part = session_id.replace("-", "")[:12]
        component_part = str(component_id).replace("-", "")[:8]
        return f"vctp-{session_part}-{component_part}"

    def _attach_guacd_to_network(self, network):
        """ربط حاوية guacd بشبكة الجلسة المعزولة للسماح بالاتصال الرسومي الآمن."""
        guacd_name = os.environ.get("VCTP_GUACD_CONTAINER", "vctp-guacd-poc")
        try:
            guacd = self.client.containers.get(guacd_name)
            network.connect(guacd)
            logger.info("تم ربط guacd (%s) بشبكة الجلسة %s", guacd_name, getattr(network, "name", network))
        except Exception as exc:
            logger.debug("تخطي ربط guacd بالشبكة: %s", exc)

    def _detach_guacd_from_network(self, network):
        """فصل حاوية guacd عن شبكة الجلسة قبل إزالتها."""
        guacd_name = os.environ.get("VCTP_GUACD_CONTAINER", "vctp-guacd-poc")
        try:
            guacd = self.client.containers.get(guacd_name)
            network.disconnect(guacd)
        except Exception:
            pass

    def _create_session_network(self, session_id):
        """إنشاء شبكة الجلسة والتحقق من ملكيتها إن كانت موجودة."""
        name = self._network_name(session_id)

        try:
            network = self.client.networks.get(name)
        except docker.errors.NotFound:
            network = None

        if network is not None:
            network.reload()
            labels = network.attrs.get("Labels") or {}

            if (
                labels.get(self.MANAGED_LABEL) != "true"
                or labels.get(self.SESSION_LABEL) != session_id
            ):
                raise LabOrchestrationError(
                    "توجد شبكة بالاسم المطلوب لكنها لا تحمل "
                    "وسوم ملكية الجلسة المتوقعة."
                )

            self._attach_guacd_to_network(network)
            return network

        session_part = session_id.replace("-", "")[:8]

        created_network = self.client.networks.create(
            name=name,
            driver="bridge",
            internal=True,
            options={
                "com.docker.network.bridge.enable_icc": "true",
                "com.docker.network.bridge.name": f"brvctp{session_part}",
            },
            labels={
                self.MANAGED_LABEL: "true",
                self.SESSION_LABEL: session_id,
            },
        )
        self._attach_guacd_to_network(created_network)
        return created_network

    def _create_container(
        self, session, component, network, cpu_limit, memory_limit=None
    ):
        """إنشاء مكون واحد وتشغيله داخل شبكة الجلسة وتطبيق حدود CPU وRAM المعتمدة."""
        session_id = str(session.id)

        image_name = component.docker_image
        try:
            self.client.images.get(image_name)
        except docker.errors.ImageNotFound as err:
            logger.error("صورة Docker غير موجودة محلياً على الخادم: %s", image_name)
            raise LabOrchestrationError(
                f"صورة Docker للمكون {component.component_name} غير موجودة محلياً على الخادم: {image_name}. "
                "لا يُسمح بالسحب التلقائي من الإنترنت."
            ) from err

        container_name = self._container_name(
            session_id, component.id
        )
        internal_port = f"{component.internal_port}/tcp"

        ports = {}
        if component.is_accessible_via_web:
            # المنفذ لا يُنشر على واجهات الشبكة الخارجية للمضيف.
            ports[internal_port] = ("127.0.0.1", None)

        labels = {
            self.MANAGED_LABEL: "true",
            self.SESSION_LABEL: session_id,
            self.COMPONENT_LABEL: str(component.id),
        }

        network_name = getattr(network, "name", getattr(network, "id", str(network)))

        # يضيف اسم المكون كاسم DNS داخل الشبكة المخصصة.
        endpoint = self.client.api.create_endpoint_config(
            aliases=[component.component_name]
        )
        networking = self.client.api.create_networking_config(
            {network_name: endpoint}
        )

        has_desktop = (
            component.internal_port in (5900, 3389)
            or "desktop" in (component.component_name or "").lower()
            or "vnc" in (component.component_name or "").lower()
        )
        should_run_entrypoint = component.is_accessible_via_web or has_desktop
        container_command = (
            None
            if should_run_entrypoint
            else ["/bin/sh", "-c", "while true; do sleep 3600; done"]
        )
        pids_limit = 250 if has_desktop else 50
        effective_mem = memory_limit or component.memory_limit

        container = self.client.containers.create(
            image=image_name,
            command=container_command,
            name=container_name,
            hostname=component.component_name,
            labels=labels,
            network=network_name,
            networking_config=networking,
            ports=ports or None,
            mem_limit=effective_mem,
            memswap_limit=effective_mem,
            nano_cpus=int(Decimal(str(cpu_limit)) * Decimal("1000000000")),
            pids_limit=pids_limit,
            cap_drop=["ALL"],
            cap_add=component.capabilities or [],
            security_opt=["no-new-privileges:true"],
            restart_policy={"Name": "no"},
            privileged=False,
        )

        # إذا فشل start، ستظل الحاوية موسومة ويمكن العثور عليها
        # وتنظيفها في مسار معالجة الفشل.
        container.start()
        container.reload()

        assigned_port = None
        if component.is_accessible_via_web:
            mappings = container.ports.get(internal_port) or []
            if mappings:
                assigned_port = mappings[0].get("HostPort")

        return container, assigned_port

    def _cleanup_docker_resources(self, lab_session_id):
        """
        إزالة موارد الجلسة بناءً على وسوم الملكية.

        تُسجّل الأخطاء التي تمنع الإزالة الفعلية، ولا يُعتبر
        التنظيف ناجحًا إذا بقيت موارد يتعذر حذفها.
        """
        session_id = self._session_id(lab_session_id)
        errors = []

        try:
            containers = self.client.containers.list(
                all=True,
                filters={
                    "label": [
                        f"{self.MANAGED_LABEL}=true",
                        f"{self.SESSION_LABEL}={session_id}",
                    ]
                },
            )
        except Exception:
            logger.exception(
                "تعذر جلب حاويات الجلسة %s", session_id
            )
            containers = None
            errors.append("تعذر تعداد الحاويات.")

        for container in containers or []:
            # فشل الإيقاف لا يمنع محاولة الحذف.
            try:
                container.stop(timeout=3)
            except docker.errors.NotFound:
                pass
            except Exception:
                logger.warning(
                    "تعذر إيقاف الحاوية %s؛ ستُجرّب إزالتها",
                    container.name,
                    exc_info=True,
                )

            try:
                container.remove(force=True)
            except docker.errors.NotFound:
                pass
            except Exception as exc:
                logger.error(
                    "تعذر حذف الحاوية %s: %s",
                    container.name,
                    exc,
                )
                errors.append(
                    f"تعذر حذف الحاوية {container.name}."
                )

        # حذف الشبكات المملوكة للجلسة فقط، بعد محاولة إزالة الحاويات.
        try:
            networks = self.client.networks.list(
                filters={
                    "label": [
                        f"{self.MANAGED_LABEL}=true",
                        f"{self.SESSION_LABEL}={session_id}",
                    ]
                }
            )
        except Exception:
            logger.exception(
                "تعذر جلب شبكات الجلسة %s", session_id
            )
            networks = None
            errors.append("تعذر تعداد الشبكات.")

        for network in networks or []:
            try:
                self._detach_guacd_from_network(network)
                network.remove()
            except docker.errors.NotFound:
                pass
            except Exception as exc:
                logger.error(
                    "تعذر حذف شبكة الجلسة %s: %s",
                    network.name,
                    exc,
                )
                errors.append(
                    f"تعذر حذف الشبكة {network.name}."
                )

        return not errors, errors

    @staticmethod
    def _wait_for_port_ready(port, timeout=12):
        """انتظار استجابة المنفذ المحلي قبل اعتماد جاهزية الحاوية للواجهة."""
        if not port:
            return True
        start_time = time.time()
        while time.time() - start_time < timeout:
            try:
                with socket.create_connection(("127.0.0.1", int(port)), timeout=1.0):
                    return True
            except (socket.timeout, ConnectionRefusedError, OSError):
                time.sleep(0.5)
        return False

    @staticmethod
    def _initialize_component_if_needed(component, assigned_port):
        """تهيئة المكون تلقائياً (مثل إعداد قاعدة بيانات DVWA عند الإقلاع)."""
        if not assigned_port:
            return
        image = (component.docker_image or "").lower()
        if "dvwa" in image:
            # مهلة قصيرة لإتمام إقلاع خدمات Apache وMariaDB داخل الحاوية
            time.sleep(1.5)
            try:
                import urllib.request
                import urllib.parse
                data = urllib.parse.urlencode({"create_db": "Create / Reset Database"}).encode("utf-8")
                req = urllib.request.Request(
                    f"http://127.0.0.1:{assigned_port}/setup.php",
                    data=data,
                    headers={
                        "Content-Type": "application/x-www-form-urlencoded",
                        "User-Agent": "VCTP-Orchestrator-Init",
                    },
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=6):
                    logger.info("تمت تهيئة قاعدة بيانات DVWA بنجاح على المنفذ %s", assigned_port)
            except Exception as e:
                logger.warning("تنبيه أثناء تهيئة قاعدة بيانات DVWA: %s", e)

    # ────────────────────────────────────────────────────────────────────────
    # provision_session
    # ────────────────────────────────────────────────────────────────────────

    def provision_session(self, lab_session_id):
        """
        إنشاء جميع مكونات السيناريو وتسجيل مواردها.

        لا تُعتبر الجلسة RUNNING إلا بعد إنشاء جميع المكونات
        وكتابة سجلاتها في قاعدة البيانات، وبعد التأكد من أن
        الجلسة لا تزال في حالة PROVISIONING وأن عملية تنظيف
        أخرى لم تستولِ عليها.
        """
        session_id = self._session_id(lab_session_id)

        # ── 1. جلب الجلسة ومكوناتها ──────────────────────────────────────
        try:
            session = (
                LabSession.objects.select_related(
                    "lab_scenario",
                    "lab_assignment",
                )
                .get(id=session_id)
            )
        except LabSession.DoesNotExist as exc:
            raise ValueError(
                f"جلسة المختبر غير موجودة: {session_id}"
            ) from exc

        # فحص مبدئي سريع قبل الدخول في المعاملات.
        if session.status == LabSession.LifecycleStatus.RUNNING:
            return {
                "session_id": session_id,
                "nodes_count": session.runtime_nodes.count(),
                "already_running": True,
            }

        # رفض البدء إذا كانت عملية تنظيف قد حجزت الجلسة.
        if session.cleanup_status == "IN_PROGRESS":
            raise LabOrchestrationError(
                "لا يمكن بدء التجهيز: عملية تنظيف نشطة تحتفظ بالجلسة."
            )

        if session.status == LabSession.LifecycleStatus.PROVISIONING:
            raise LabOrchestrationError(
                "الجلسة قيد التجهيز بالفعل."
            )

        allowed_statuses = {
            LabSession.LifecycleStatus.REQUESTED,
            LabSession.LifecycleStatus.QUEUED,
            LabSession.LifecycleStatus.FAILED,
        }

        if session.status not in allowed_statuses:
            raise LabOrchestrationError(
                f"لا يمكن تشغيل الجلسة من الحالة {session.status}."
            )

        # ── 2. جلب المكونات والتحقق منها خارج المعاملة ──────────────────
        components = list(session.lab_scenario.components.all())

        if not components:
            # فشل التحقق: حدّث FAILED في معاملة مستقلة ثم ارفع الاستثناء.
            # لا ترفع الاستثناء داخل المعاملة كي لا يتراجع عن تحديث الحالة.
            updated = LabSession.objects.filter(
                id=session_id,
                status__in=[
                    LabSession.LifecycleStatus.REQUESTED,
                    LabSession.LifecycleStatus.QUEUED,
                    LabSession.LifecycleStatus.FAILED,
                ],
            ).update(
                status=LabSession.LifecycleStatus.FAILED,
                cleanup_status="PENDING",
            )
            if not updated:
                logger.warning(
                    "تعذر تسجيل فشل غياب المكونات للجلسة %s "
                    "(الحالة تغيّرت قبل التحديث).",
                    session_id,
                )
            raise ValueError(
                "السيناريو لا يحتوي على مكونات قابلة للتشغيل."
            )

        # التحقق من كل المكونات والموارد قبل إنشاء أي مورد تشغيلي.
        # تنفّذ خارج المعاملة؛ فشل التحقق لا يُلغي أي تحديث سابق.
        validation_error = None
        cpu_limits = {}
        calc_result = None
        try:
            cpu_limits = {
                str(component.id): self._validate_component(component)
                for component in components
            }

            # 1. التحقق الصارم من وجود جميع صور Docker محلياً (لا سحب تلقائي)
            for component in components:
                if not self.docker_host_client.image_exists_locally(component.docker_image):
                    raise LabOrchestrationError(
                        f"صورة Docker للمكون {component.component_name} غير موجودة محلياً على الخادم: "
                        f"'{component.docker_image}'. لا يُسمح بالسحب التلقائي من الإنترنت."
                    )

            # 2. استخراج ملفات الموارد المعتمدة واحتساب احتياجات السيناريو وحجز الموارد ذرياً
            calc_result = self.resource_manager.calculate_scenario_requirements(session.lab_scenario)
            self.resource_manager.reserve_resources(session)

        except InsufficientResourcesError as exc:
            # عند امتلاء السعة مؤقتاً، نُبقي الجلسة في الطابور لإعادة المحاولة لاحقاً بدلاً من إفشالها
            LabSession.objects.filter(
                id=session_id,
                status=LabSession.LifecycleStatus.QUEUED,
            ).update(cleanup_status="PENDING")
            raise exc
        except (ValueError, LabOrchestrationError, UnapprovedResourceProfileError) as exc:
            validation_error = exc
        except Exception as exc:
            validation_error = exc

        if validation_error is not None:
            updated = LabSession.objects.filter(
                id=session_id,
                status__in=[
                    LabSession.LifecycleStatus.REQUESTED,
                    LabSession.LifecycleStatus.QUEUED,
                    LabSession.LifecycleStatus.FAILED,
                ],
            ).update(
                status=LabSession.LifecycleStatus.FAILED,
                cleanup_status="PENDING",
            )
            if not updated:
                logger.warning(
                    "تعذر تسجيل فشل التحقق للجلسة %s "
                    "(الحالة تغيّرت قبل التحديث).",
                    session_id,
                )
            if isinstance(validation_error, LabOrchestrationError):
                raise validation_error
            raise LabOrchestrationError(
                f"فشل التحقق من مكونات وموارد الجلسة {session_id}: {validation_error}"
            ) from validation_error

        # ── 3. حجز الجلسة إلى PROVISIONING ──────────────────────────────
        with transaction.atomic():
            session = (
                LabSession.objects.select_for_update()
                .get(id=session_id)
            )

            if session.status == LabSession.LifecycleStatus.RUNNING:
                return {
                    "session_id": session_id,
                    "nodes_count": session.runtime_nodes.count(),
                    "already_running": True,
                }

            # رفض البدء إذا كانت عملية تنظيف قد حجزت الجلسة.
            if session.cleanup_status == "IN_PROGRESS":
                raise LabOrchestrationError(
                    "لا يمكن بدء التجهيز: عملية تنظيف نشطة تحتفظ بالجلسة."
                )

            if session.status == LabSession.LifecycleStatus.PROVISIONING:
                raise LabOrchestrationError(
                    "الجلسة قيد التجهيز بالفعل."
                )

            allowed_statuses = {
                LabSession.LifecycleStatus.REQUESTED,
                LabSession.LifecycleStatus.QUEUED,
                LabSession.LifecycleStatus.FAILED,
            }

            if session.status not in allowed_statuses:
                raise LabOrchestrationError(
                    f"لا يمكن تشغيل الجلسة من الحالة {session.status}."
                )

            session.status = LabSession.LifecycleStatus.PROVISIONING
            session.cleanup_status = "PENDING"
            session.save(update_fields=["status", "cleanup_status"])

        # ── 4. تنفيذ Docker خارج المعاملة ────────────────────────────────
        try:
            # تنظيف أي موارد يتيمة من محاولة سابقة قبل إعادة التشغيل.
            cleaned, cleanup_errors = self._cleanup_docker_resources(
                session_id
            )
            if not cleaned:
                raise LabOrchestrationError(
                    "تعذر تنظيف الموارد السابقة: "
                    + " ".join(cleanup_errors)
                )

            # سجلات العقد تمثل الموارد الحالية، وليست سجل تدقيق دائمًا.
            LabContainerNode.objects.filter(
                lab_session_id=session_id
            ).delete()

            network = self._create_session_network(session_id)
            created_nodes = []

            for component in components:
                spec = (calc_result or {}).get("specs", {}).get(str(component.id))
                comp_cpu = spec["cpu_limit"] if spec else cpu_limits[str(component.id)]
                comp_mem = spec["memory_limit"] if spec else component.memory_limit

                container, assigned_port = self._create_container(
                    session,
                    component,
                    network,
                    comp_cpu,
                    memory_limit=comp_mem,
                )

                node = LabContainerNode.objects.create(
                    lab_session=session,
                    component=component,
                    docker_container_id=container.id,
                    assigned_host_port=(
                        str(assigned_port) if assigned_port else None
                    ),
                )
                created_nodes.append(node)

            # التحقق من الجاهزية التشغيلية للمنافذ المنشورة والتهيئة التلقائية للمكونات وحقن الأعلام
            from .flags import inject_session_flags
            for node in created_nodes:
                if node.assigned_host_port:
                    self._wait_for_port_ready(node.assigned_host_port, timeout=12)
                    self._initialize_component_if_needed(node.component, node.assigned_host_port)

                # حقن الأعلام الديناميكية الآمن في الحاويات المستهدفة
                comp_img = (node.component.docker_image or "").lower()
                comp_name = (node.component.component_name or "").lower()
                if "jwt" in comp_img or "jwt" in comp_name or "target" in comp_name:
                    try:
                        c_obj = self.client.containers.get(node.docker_container_id)
                        inject_session_flags(session, c_obj, node.component)
                    except Exception as flag_err:
                        logger.warning("تنبيه أثناء حقن أعلام الجلسة %s: %s", session_id, flag_err)

            # ── 5. اعتماد RUNNING بتحديث مشروط وتفعيل حجز الموارد ───────────
            # لا نستخدم select_for_update + save لأن ذلك قد يكتب فوق
            # جلسة استولى عليها تنظيف بعد انتهاء خطوة Docker.
            now = timezone.now()
            updated = LabSession.objects.filter(
                id=session_id,
                status=LabSession.LifecycleStatus.PROVISIONING,
                cleanup_status="PENDING",  # لا تنظيف نشط استولى على الجلسة
            ).update(
                status=LabSession.LifecycleStatus.RUNNING,
                started_at=now,
                expires_at=now + timedelta(
                    seconds=session.lab_scenario.time_limit_seconds
                ),
                queue_position=0,
                cleanup_status="PENDING",
            )

            if not updated:
                # جلسة أخرى (تنظيف أو انتهاء صلاحية) استولت على الجلسة.
                # لا نبدأ تنظيف Docker هنا؛ الجلسة تحت إدارة عملية أخرى.
                logger.error(
                    "تعذر اعتماد RUNNING للجلسة %s: "
                    "الجلسة لم تعد تحت سيطرة هذه العملية. "
                    "موارد Docker قد تكون نشطة دون تسجيل في قاعدة البيانات.",
                    session_id,
                )
                raise LabOrchestrationError(
                    f"تعذر اعتماد حالة RUNNING للجلسة {session_id}: "
                    "الحالة تغيّرت أثناء التجهيز."
                )

            # تفعيل الحجز التشغيلي رسمياً في سجلات الموارد
            self.resource_manager.activate_reservation(session_id)

            return {
                "session_id": session_id,
                "network_id": network.id,
                "nodes_count": len(created_nodes),
                "already_running": False,
            }

        except Exception as exc:
            logger.exception(
                "فشل تجهيز جلسة المختبر %s", session_id
            )

            # تنظيف Docker لموارد هذه المحاولة.
            cleaned, cleanup_errors = self._cleanup_docker_resources(
                session_id
            )

            if cleaned:
                # تحرير حجز الموارد بأمان بعد التحقق التام من تنظيف الحاويات
                self.resource_manager.release_reservation(session_id, verify_cleaned=True)
            else:
                # تعليق تحرير الحجز لمنع إتاحة ميزانية وهمية بينما الحاويات لا تزال عالقة
                self.resource_manager.release_reservation(session_id, verify_cleaned=False)
                logger.error(
                    "بقيت موارد بعد فشل الجلسة %s: %s",
                    session_id,
                    cleanup_errors,
                )

            # تحديث مشروط: لا نكتب FAILED فوق جلسة تغيّرت ملكيتها.
            LabSession.objects.filter(
                id=session_id,
                status=LabSession.LifecycleStatus.PROVISIONING,
            ).update(
                status=LabSession.LifecycleStatus.FAILED,
                cleanup_status="SUCCESS" if cleaned else "FAILED",
            )

            raise LabOrchestrationError(
                f"فشل تشغيل الجلسة {session_id}."
            ) from exc

    # ────────────────────────────────────────────────────────────────────────
    # purge_session
    # ────────────────────────────────────────────────────────────────────────

    def purge_session(self, lab_session_id):
        """
        تنظيف موارد الجلسة وتحديث الحالة وفق النتيجة الفعلية.

        الحالات المقبولة للتنظيف: RUNNING, FAILED, EXPIRED.
        الحالات المرفوضة: PROVISIONING, STOPPED (مع SUCCESS).
        """
        session_id = self._session_id(lab_session_id)

        # ── 1. حجز التنظيف داخل معاملة مع قفل صف ────────────────────────
        with transaction.atomic():
            session = (
                LabSession.objects.select_for_update()
                .filter(pk=session_id)
                .first()
            )

            if session is None:
                logger.warning(
                    "purge_session: الجلسة %s غير موجودة.", session_id
                )
                return False

            # جلسة منتهية بالفعل: لا حاجة لعمل إضافي.
            if (
                session.status == LabSession.LifecycleStatus.STOPPED
                and session.cleanup_status == "SUCCESS"
            ):
                return True

            # رفض التنظيف أثناء التجهيز.
            if session.status == LabSession.LifecycleStatus.PROVISIONING:
                logger.warning(
                    "purge_session: رُفض تنظيف الجلسة %s لأنها PROVISIONING.",
                    session_id,
                )
                return False

            # رفض التنظيف إذا كانت عملية تنظيف أخرى نشطة.
            if session.cleanup_status == "IN_PROGRESS":
                logger.warning(
                    "purge_session: رُفض تنظيف الجلسة %s لأن "
                    "cleanup_status=IN_PROGRESS (عملية أخرى نشطة).",
                    session_id,
                )
                return False

            # الحالات المسموح بتنظيفها.
            purgeable_statuses = {
                LabSession.LifecycleStatus.RUNNING,
                LabSession.LifecycleStatus.FAILED,
                LabSession.LifecycleStatus.EXPIRED,
                LabSession.LifecycleStatus.STOPPED,   # STOPPED مع FAILED cleanup
                LabSession.LifecycleStatus.REQUESTED,
                LabSession.LifecycleStatus.QUEUED,
            }

            if session.status not in purgeable_statuses:
                logger.warning(
                    "purge_session: حالة الجلسة %s (%s) لا تسمح بالتنظيف.",
                    session_id,
                    session.status,
                )
                return False

            # حجز التنظيف قبل مغادرة المعاملة.
            session.cleanup_status = "IN_PROGRESS"
            session.save(update_fields=["cleanup_status"])

        # ── 2. تنفيذ Docker خارج المعاملة ────────────────────────────────
        cleaned, errors = self._cleanup_docker_resources(session_id)

        if cleaned:
            # تحرير حجز الموارد بأمان بعد اكتمال التنظيف
            self.resource_manager.release_reservation(session_id, verify_cleaned=True)

            # ── 3. حذف سجلات العقد وتحديث الحالة بشرط ملكية العملية ──
            LabContainerNode.objects.filter(
                lab_session_id=session_id
            ).delete()

            updated = LabSession.objects.filter(
                pk=session_id,
                cleanup_status="IN_PROGRESS",
            ).update(
                status=LabSession.LifecycleStatus.STOPPED,
                cleanup_status="SUCCESS",
            )

            if not updated:
                # عملية أخرى غيّرت cleanup_status أثناء عمل Docker.
                # قاعدة البيانات لا تعكس حالة الموارد بصورة مؤكدة.
                logger.error(
                    "purge_session: نجح تنظيف Docker للجلسة %s "
                    "لكن تحديث قاعدة البيانات فشل (ملكية العملية تغيّرت). "
                    "حالة الموارد الفعلية قد تختلف عما تُظهره قاعدة البيانات.",
                    session_id,
                )
            return bool(updated)

        # ── 4. فشل التنظيف: ابقِ سجلات العقد وسجّل الفشل ───────────────
        updated = LabSession.objects.filter(
            pk=session_id,
            cleanup_status="IN_PROGRESS",
        ).update(
            status=LabSession.LifecycleStatus.FAILED,
            cleanup_status="FAILED",
        )

        if not updated:
            logger.error(
                "purge_session: فشل تنظيف Docker للجلسة %s "
                "وفشل أيضًا تحديث قاعدة البيانات (ملكية العملية تغيّرت). "
                "حالة الموارد الفعلية غير محددة.",
                session_id,
            )

        logger.error(
            "لم يكتمل تنظيف الجلسة %s: %s",
            session_id,
            errors,
        )
        return False

    # ────────────────────────────────────────────────────────────────────────
    # expire_session
    # ────────────────────────────────────────────────────────────────────────

    def expire_session(self, lab_session_id):
        """تنظيف جلسة انتهت صلاحيتها مع حفظ الحالة النهائية."""
        session_id = self._session_id(lab_session_id)

        # ── 1. التحقق والحجز داخل معاملة ─────────────────────────────────
        with transaction.atomic():
            session = (
                LabSession.objects.select_for_update()
                .filter(pk=session_id)
                .first()
            )

            if session is None:
                return False

            if (
                session.status != LabSession.LifecycleStatus.RUNNING
                or session.expires_at > timezone.now()
            ):
                return False

            # التأكد من أن لا تنظيف آخر نشط على هذه الجلسة.
            if session.cleanup_status == "IN_PROGRESS":
                logger.warning(
                    "expire_session: رُفض تنظيف الجلسة %s لأن "
                    "cleanup_status=IN_PROGRESS (عملية أخرى نشطة).",
                    session_id,
                )
                return False

            session.status = LabSession.LifecycleStatus.EXPIRED
            session.cleanup_status = "IN_PROGRESS"
            session.save(update_fields=["status", "cleanup_status"])

        # ── 2. تنفيذ Docker خارج المعاملة ────────────────────────────────
        cleaned, errors = self._cleanup_docker_resources(session_id)

        if cleaned:
            # تحرير حجز الموارد بأمان بعد انتهاء الجلسة واكتمال تنظيفها
            self.resource_manager.release_reservation(session_id, verify_cleaned=True)

            LabContainerNode.objects.filter(
                lab_session_id=session_id
            ).delete()

            updated = LabSession.objects.filter(
                pk=session_id,
                status=LabSession.LifecycleStatus.EXPIRED,
                cleanup_status="IN_PROGRESS",
            ).update(cleanup_status="SUCCESS")

            if not updated:
                logger.error(
                    "expire_session: نجح تنظيف Docker للجلسة %s "
                    "لكن تحديث قاعدة البيانات فشل (ملكية العملية تغيّرت).",
                    session_id,
                )

            logger.info("انتهت الجلسة ونُظفت مواردها: %s", session_id)
            return bool(updated)

        # ── 3. فشل التنظيف ────────────────────────────────────────────────
        updated = LabSession.objects.filter(
            pk=session_id,
            status=LabSession.LifecycleStatus.EXPIRED,
            cleanup_status="IN_PROGRESS",
        ).update(
            status=LabSession.LifecycleStatus.FAILED,
            cleanup_status="FAILED",
        )

        if not updated:
            logger.error(
                "expire_session: فشل تنظيف Docker للجلسة %s "
                "وفشل أيضًا تحديث قاعدة البيانات (ملكية العملية تغيّرت).",
                session_id,
            )

        logger.error(
            "فشل تنظيف الجلسة المنتهية %s: %s",
            session_id,
            errors,
        )
        return False

    # ────────────────────────────────────────────────────────────────────────
    # Async wrappers
    # ────────────────────────────────────────────────────────────────────────

    @sync_to_async
    def provision_session_async(self, lab_session_id):
        return self.provision_session(lab_session_id)

    @sync_to_async
    def purge_session_async(self, lab_session_id):
        return self.purge_session(lab_session_id)
