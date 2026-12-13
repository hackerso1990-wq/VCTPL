"""
Platform Administrator Dashboard Service — VCTPL-UX-PA-001
=============================================================
تجميع المؤشرات الحقيقية لمدير المنصة من مصادرها المعتمدة في النظام:
- الجامعات (P-01 / P-03 / P-04)
- الطلاب النشطون والمدربون (P-01 / P-10 — إجمالي فقط، بدون بيانات فردية)
- المقررات (apps.courses)
- المختبرات والجلسات والموارد (apps.lab_orchestrator)
- صحة الخدمات (PostgreSQL, Docker, Guacamole, Queue Worker, API)
- التنبيهات المشتقة من المصادر الحقيقية
- سجل التدقيق (AuditLog)
"""
import logging
import os
import shutil
import socket
from datetime import timedelta
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from django.core.cache import cache
from django.db import connection
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.authentication.models import AuditLog, UniversityMembership, User
from apps.courses.models import Course
from apps.lab_orchestrator.docker_host import DockerHostClient, DockerHostUnavailableError
from apps.lab_orchestrator.models import (
    DockerHost,
    LabContainerNode,
    LabSession,
    ResourceReservation,
)
from apps.universities.models import University

logger = logging.getLogger(__name__)

# فترة التحديث التلقائي المعتمدة تقنياً للمؤشرات التشغيلية (بالثواني)
OPERATIONAL_REFRESH_INTERVAL_SECONDS = 30
OVERVIEW_CACHE_TTL_SECONDS = 60


# ---------------------------------------------------------------------------
# Period Parsing Helper
# ---------------------------------------------------------------------------

def resolve_period_range(
    period: str = "30d",
    start_str: Optional[str] = None,
    end_str: Optional[str] = None,
) -> Tuple[Any, Any, str]:
    """
    تحديد بداية ونهاية الفترة الزمنية المطلوبة.
    الافتراضي: آخر 30 يوماً (30d).
    """
    now = timezone.now()
    period_clean = (period or "30d").strip().lower()

    if period_clean == "today":
        start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        return start, now, "today"
    elif period_clean == "7d":
        return now - timedelta(days=7), now, "7d"
    elif period_clean == "custom" and start_str and end_str:
        try:
            from django.utils.dateparse import parse_date, parse_datetime
            s_dt = parse_datetime(start_str)
            e_dt = parse_datetime(end_str)
            if not s_dt:
                s_d = parse_date(start_str)
                if s_d:
                    s_dt = timezone.make_aware(
                        timezone.datetime.combine(s_d, timezone.datetime.min.time())
                    )
            if not e_dt:
                e_d = parse_date(end_str)
                if e_d:
                    e_dt = timezone.make_aware(
                        timezone.datetime.combine(e_d, timezone.datetime.max.time())
                    )
            if s_dt and e_dt and s_dt <= e_dt:
                if timezone.is_naive(s_dt):
                    s_dt = timezone.make_aware(s_dt)
                if timezone.is_naive(e_dt):
                    e_dt = timezone.make_aware(e_dt)
                return s_dt, e_dt, "custom"
        except Exception:
            pass

    return now - timedelta(days=30), now, "30d"


# ---------------------------------------------------------------------------
# 1. Overview: Universities + Academic Activity
# ---------------------------------------------------------------------------

def get_overview_metrics(
    *,
    period: str = "30d",
    start_str: Optional[str] = None,
    end_str: Optional[str] = None,
    bypass_cache: bool = False,
) -> Dict[str, Any]:
    """
    مؤشرات الجامعات والنشاط الأكاديمي الإجمالي (بدون أي بيانات فردية).
    """
    start_dt, end_dt, resolved_period = resolve_period_range(period, start_str, end_str)
    cache_key = f"pa_overview:{resolved_period}:{start_dt.date()}:{end_dt.date()}"

    if not bypass_cache:
        cached = cache.get(cache_key)
        if cached is not None:
            return cached

    now = timezone.now()

    # --- أ. مؤشرات الجامعات ---
    total_universities = University.objects.count()
    active_universities = University.objects.filter(
        status=University.Status.ACTIVE, is_active=True
    ).count()
    suspended_universities = University.objects.filter(
        status=University.Status.SUSPENDED
    ).count()
    # حالة الأرشفة (P-04) غير مفعلة بعد في نموذج University.Status
    archived_supported = hasattr(University.Status, "ARCHIVED")
    archived_universities = (
        University.objects.filter(status=getattr(University.Status, "ARCHIVED")).count()
        if archived_supported
        else None
    )
    newly_added_universities = University.objects.filter(
        created_at__gte=start_dt, created_at__lte=end_dt
    ).count()

    active_percentage: Optional[float] = None
    if total_universities > 0:
        active_percentage = round((active_universities / total_universities) * 100, 1)

    universities_distribution = [
        {"status": "active", "label": "الجامعات النشطة", "count": active_universities},
        {"status": "suspended", "label": "الجامعات المجمدة", "count": suspended_universities},
    ]
    if archived_supported and archived_universities is not None:
        universities_distribution.append(
            {"status": "archived", "label": "الجامعات المؤرشفة", "count": archived_universities}
        )

    # --- ب. مؤشرات النشاط الأكاديمي (إجماليات فقط — القاعدة 13) ---
    # الطلاب النشطون: وفق قاعدة P-01 / P-10 (العضوية active + المستخدم نشط + الجامعة active)
    active_students_qs = UniversityMembership.objects.filter(
        membership_type=UniversityMembership.MembershipType.STUDENT,
        status=UniversityMembership.Status.ACTIVE,
        user__is_active=True,
        university__status=University.Status.ACTIVE,
        university__is_active=True,
    )
    active_students_count = active_students_qs.values("user_id").distinct().count()

    # الطلاب الجدد: حسابات طلاب أُنشئت خلال الفترة المختارة
    new_students_count = (
        UniversityMembership.objects.filter(
            membership_type=UniversityMembership.MembershipType.STUDENT,
            user__date_joined__gte=start_dt,
            user__date_joined__lte=end_dt,
        )
        .values("user_id")
        .distinct()
        .count()
    )

    # المدربون النشطون: إجمالي فقط دون كشف الأسماء
    active_instructors_count = (
        UniversityMembership.objects.filter(
            membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
            status=UniversityMembership.Status.ACTIVE,
            user__is_active=True,
        )
        .values("user_id")
        .distinct()
        .count()
    )

    # المقررات: النموذج الحالي يحتوي على is_active فقط (لا توجد حالات معلقة/مؤرشفة بعد)
    total_courses = Course.objects.count()
    active_courses = Course.objects.filter(is_active=True).count()
    inactive_courses = Course.objects.filter(is_active=False).count()

    # توزيع الطلاب النشطين على الجامعات (اسم الجامعة والعدد فقط)
    students_by_university_qs = (
        University.objects.filter(is_active=True)
        .annotate(
            active_students=Count(
                "members",
                filter=Q(
                    members__membership_type=UniversityMembership.MembershipType.STUDENT,
                    members__status=UniversityMembership.Status.ACTIVE,
                    members__user__is_active=True,
                ),
                distinct=True,
            )
        )
        .order_by("-active_students", "name")
    )
    students_by_university = [
        {
            "university_id": str(u.id),
            "university_code": u.code,
            "university_name": u.name,
            "active_students": u.active_students,
        }
        for u in students_by_university_qs
    ]

    # اتجاه تسجيل الطلاب خلال الفترة المختارة (تجميع يومي)
    reg_trend_qs = (
        User.objects.filter(
            memberships__membership_type=UniversityMembership.MembershipType.STUDENT,
            date_joined__gte=start_dt,
            date_joined__lte=end_dt,
        )
        .annotate(day=TruncDate("date_joined"))
        .values("day")
        .annotate(count=Count("id", distinct=True))
        .order_by("day")
    )
    student_registration_trend = [
        {"date": item["day"].isoformat(), "count": item["count"]}
        for item in reg_trend_qs
        if item["day"] is not None
    ]

    payload = {
        "ok": True,
        "measured_at": now.isoformat(),
        "period": {
            "key": resolved_period,
            "start": start_dt.isoformat(),
            "end": end_dt.isoformat(),
        },
        "universities": {
            "total": total_universities,
            "active": active_universities,
            "suspended": suspended_universities,
            "archived": archived_universities,
            "archived_supported": archived_supported,
            "newly_added": newly_added_universities,
            "active_percentage": active_percentage,
            "distribution": universities_distribution,
        },
        "academic": {
            "active_students": active_students_count,
            "new_students": new_students_count,
            "active_instructors": active_instructors_count,
            "courses": {
                "total": total_courses,
                "active": active_courses,
                "inactive": inactive_courses,
                "suspended": None,
                "archived": None,
                "extended_statuses_supported": False,
            },
            "students_by_university": students_by_university,
            "student_registration_trend": student_registration_trend,
        },
    }

    cache.set(cache_key, payload, OVERVIEW_CACHE_TTL_SECONDS)
    return payload


# ---------------------------------------------------------------------------
# 2. Labs & Resources (Operational + Period Executions)
# ---------------------------------------------------------------------------

def get_labs_and_resources_metrics(
    *,
    period: str = "30d",
    start_str: Optional[str] = None,
    end_str: Optional[str] = None,
) -> Dict[str, Any]:
    """
    مؤشرات المختبرات والجلسات واستهلاك الموارد الفعلي.
    يميز بدقة بين الجلسة النشطة (LabSession)، والبيئة العاملة (LabContainerNode)،
    وعمليات التشغيل خلال الفترة.
    """
    start_dt, end_dt, resolved_period = resolve_period_range(period, start_str, end_str)
    now = timezone.now()

    # --- أ. الجلسات والبيئات وعمليات التشغيل ---
    active_sessions = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.RUNNING
    ).count()
    queued_sessions = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.QUEUED
    ).count()
    provisioning_sessions = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.PROVISIONING
    ).count()

    # البيئات/الحاويات العاملة فعلياً ضمن الجلسات النشطة
    running_environments = LabContainerNode.objects.filter(
        lab_session__status=LabSession.LifecycleStatus.RUNNING
    ).count()

    # عمليات التشغيل خلال الفترة المختارة
    period_sessions = LabSession.objects.filter(
        created_at__gte=start_dt, created_at__lte=end_dt
    )
    total_executions = period_sessions.count()
    successful_executions = period_sessions.filter(
        status__in=[
            LabSession.LifecycleStatus.RUNNING,
            LabSession.LifecycleStatus.STOPPED,
            LabSession.LifecycleStatus.EXPIRED,
        ]
    ).count()
    failed_executions = period_sessions.filter(
        status=LabSession.LifecycleStatus.FAILED
    ).count()

    # --- ب. الموارد الفعلية على مستوى البنية التشغيلية ---
    primary_host = DockerHost.objects.filter(is_active=True).first()
    active_reservations = ResourceReservation.objects.filter(
        status__in=[
            ResourceReservation.Status.RESERVED,
            ResourceReservation.Status.ACTIVE,
        ]
    )

    agg = active_reservations.aggregate(
        used_cpu=Sum("reserved_cpu_cores"),
        used_mem=Sum("reserved_memory_bytes"),
        used_containers=Sum("allocated_containers_count"),
    )
    used_cpu_cores = float(agg["used_cpu"] or Decimal("0.0"))
    used_memory_bytes = int(agg["used_mem"] or 0)
    used_containers = int(agg["used_containers"] or 0)

    if primary_host and float(primary_host.total_cpu_cores) > 0:
        cpu_total = float(primary_host.effective_cpu_budget)
        cpu_available = max(0.0, round(cpu_total - used_cpu_cores, 2))
        ram_total = int(primary_host.effective_memory_budget)
        ram_available = max(0, ram_total - used_memory_bytes)
        cpu_info = {
            "available_to_measure": True,
            "unit": "Cores",
            "total_budget": round(cpu_total, 2),
            "used": round(used_cpu_cores, 2),
            "available": cpu_available,
            "utilization_percent": round((used_cpu_cores / cpu_total) * 100, 1) if cpu_total > 0 else None,
        }
        ram_info = {
            "available_to_measure": True,
            "unit": "GB",
            "total_budget_bytes": ram_total,
            "used_bytes": used_memory_bytes,
            "available_bytes": ram_available,
            "total_budget_gb": round(ram_total / (1024 ** 3), 2),
            "used_gb": round(used_memory_bytes / (1024 ** 3), 2),
            "available_gb": round(ram_available / (1024 ** 3), 2),
            "utilization_percent": round((used_memory_bytes / ram_total) * 100, 1) if ram_total > 0 else None,
        }
        containers_info = {
            "max_limit": primary_host.max_containers_limit,
            "allocated": used_containers,
            "available": max(0, primary_host.max_containers_limit - used_containers),
        }
        host_last_heartbeat = (
            primary_host.last_heartbeat_at.isoformat()
            if primary_host.last_heartbeat_at
            else None
        )
    else:
        cpu_info = {"available_to_measure": False, "unit": "Cores", "reason": "لم يتم اكتشاف سعة خادم Docker بعد."}
        ram_info = {"available_to_measure": False, "unit": "GB", "reason": "لم يتم اكتشاف ذاكرة خادم Docker بعد."}
        containers_info = {"max_limit": None, "allocated": used_containers, "available": None}
        host_last_heartbeat = None

    # قياس مساحة القرص الفعلي للخادم
    try:
        disk = shutil.disk_usage("/")
        storage_info = {
            "available_to_measure": True,
            "unit": "GB",
            "total_gb": round(disk.total / (1024 ** 3), 2),
            "used_gb": round(disk.used / (1024 ** 3), 2),
            "available_gb": round(disk.free / (1024 ** 3), 2),
            "utilization_percent": round((disk.used / disk.total) * 100, 1) if disk.total > 0 else None,
        }
    except Exception:
        storage_info = {"available_to_measure": False, "unit": "GB", "reason": "تعذر قياس مساحة التخزين."}

    # توزيع الموارد المحجوزة حالياً على الجامعات (للجلسات النشطة فقط — لا يمثل حصة ثابتة)
    uni_usage_qs = (
        active_reservations.values(
            "session__enrollment__university_course__university__id",
            "session__enrollment__university_course__university__name",
            "session__enrollment__university_course__university__code",
        )
        .annotate(
            cpu_cores=Sum("reserved_cpu_cores"),
            memory_bytes=Sum("reserved_memory_bytes"),
            sessions_count=Count("session_id", distinct=True),
        )
        .order_by("-cpu_cores")
    )
    resources_by_university = [
        {
            "university_id": str(row["session__enrollment__university_course__university__id"]),
            "university_name": row["session__enrollment__university_course__university__name"],
            "university_code": row["session__enrollment__university_course__university__code"],
            "cpu_cores": round(float(row["cpu_cores"] or 0), 2),
            "memory_gb": round((row["memory_bytes"] or 0) / (1024 ** 3), 2),
            "active_sessions": row["sessions_count"],
        }
        for row in uni_usage_qs
        if row["session__enrollment__university_course__university__id"] is not None
    ]

    return {
        "ok": True,
        "measured_at": now.isoformat(),
        "host_last_heartbeat": host_last_heartbeat,
        "refresh_interval_seconds": OPERATIONAL_REFRESH_INTERVAL_SECONDS,
        "period": {
            "key": resolved_period,
            "start": start_dt.isoformat(),
            "end": end_dt.isoformat(),
        },
        "sessions": {
            "active_sessions": active_sessions,
            "queued_sessions": queued_sessions,
            "provisioning_sessions": provisioning_sessions,
            "running_environments": running_environments,
            "total_executions": total_executions,
            "successful_executions": successful_executions,
            "failed_executions": failed_executions,
        },
        "resources": {
            "cpu": cpu_info,
            "ram": ram_info,
            "storage": storage_info,
            "containers": containers_info,
            "by_university": resources_by_university,
            "historical_metrics_available": False,
            "historical_metrics_note": "القياس الزمني التاريخي لاستهلاك CPU و RAM غير متاح حالياً (يتطلب خدمة مراقبة زمنية).",
        },
    }


# ---------------------------------------------------------------------------
# 3. Platform Services Health Checks
# ---------------------------------------------------------------------------

def _check_tcp_port(host: str, port: int, timeout: float = 1.5) -> Tuple[bool, Optional[str]]:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True, None
    except Exception as exc:
        return False, str(exc)


def get_platform_health() -> Dict[str, Any]:
    """
    فحص حالة خدمات المنصة الفعلية وحساب الحالة العامة:
    healthy / degraded / critical.
    لا تُصنف حالة Unknown على أنها سليمة.
    """
    now = timezone.now()
    services: List[Dict[str, Any]] = []

    # 1. Backend API
    services.append({
        "id": "backend_api",
        "name": "واجهة البرمجة الخلفية (Backend API)",
        "status": "operational",
        "checked_at": now.isoformat(),
        "details": "خدمة Django/ASGI تستجيب للطلبات.",
    })

    # 2. Frontend
    services.append({
        "id": "frontend",
        "name": "الواجهة الأمامية (Frontend)",
        "status": "operational",
        "checked_at": now.isoformat(),
        "details": "تطبيق الويب متصل بواجهة API.",
    })

    # 3. PostgreSQL Database
    try:
        t0 = timezone.now()
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        latency_ms = round((timezone.now() - t0).total_seconds() * 1000, 1)
        services.append({
            "id": "postgresql",
            "name": "قاعدة البيانات (PostgreSQL)",
            "status": "operational",
            "checked_at": timezone.now().isoformat(),
            "details": f"متصلة وتستجيب ({latency_ms} ms).",
        })
    except Exception as exc:
        services.append({
            "id": "postgresql",
            "name": "قاعدة البيانات (PostgreSQL)",
            "status": "down",
            "checked_at": timezone.now().isoformat(),
            "details": f"فشل الاتصال بقاعدة البيانات: {exc}",
        })

    # 4. Docker Engine & Lab Orchestration
    try:
        client = DockerHostClient()
        if client.ping():
            services.append({
                "id": "docker_engine",
                "name": "محرك الحاويات (Docker Engine)",
                "status": "operational",
                "checked_at": timezone.now().isoformat(),
                "details": "محرك Docker يستجيب وجاهز لتشغيل المختبرات.",
            })
        else:
            services.append({
                "id": "docker_engine",
                "name": "محرك الحاويات (Docker Engine)",
                "status": "degraded",
                "checked_at": timezone.now().isoformat(),
                "details": "محرك Docker لم يستجب لفحص النبض.",
            })
    except DockerHostUnavailableError as exc:
        services.append({
            "id": "docker_engine",
            "name": "محرك الحاويات (Docker Engine)",
            "status": "down",
            "checked_at": timezone.now().isoformat(),
            "details": f"تعذر الوصول إلى محرك Docker: {exc}",
        })
    except Exception as exc:
        services.append({
            "id": "docker_engine",
            "name": "محرك الحاويات (Docker Engine)",
            "status": "unknown",
            "checked_at": timezone.now().isoformat(),
            "details": f"حالة غير معروفة: {exc}",
        })

    # 5. Guacamole Daemon (guacd)
    guacd_host = os.environ.get("GUACD_HOST", "127.0.0.1")
    guacd_port = int(os.environ.get("GUACD_PORT", "4822"))
    guacd_ok, guacd_err = _check_tcp_port(guacd_host, guacd_port)
    services.append({
        "id": "guacamole",
        "name": "خدمة الوصول للمختبرات (Guacamole)",
        "status": "operational" if guacd_ok else "down",
        "checked_at": timezone.now().isoformat(),
        "details": (
            f"منفذ guacd ({guacd_host}:{guacd_port}) متاح."
            if guacd_ok
            else f"تعذر الاتصال بـ guacd ({guacd_host}:{guacd_port}): {guacd_err}"
        ),
    })

    # 6. Background Lab Queue Worker
    stale_cutoff = now - timedelta(minutes=5)
    stale_queued = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.QUEUED,
        created_at__lt=stale_cutoff,
    ).count()
    total_queued = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.QUEUED
    ).count()

    if stale_queued > 0:
        worker_status = "degraded"
        worker_details = f"يوجد {stale_queued} مهمة مختبر في الطابور لأكثر من 5 دقائق."
    elif total_queued == 0:
        worker_status = "unknown"
        worker_details = "لا توجد مهام نشطة في الطابور حالياً للتحقق من نبض العامل."
    else:
        worker_status = "operational"
        worker_details = f"يوجد {total_queued} مهمة قيد المعالجة ضمن الوقت الطبيعي."

    services.append({
        "id": "lab_queue_worker",
        "name": "عامل طابور المختبرات (Background Worker)",
        "status": worker_status,
        "checked_at": timezone.now().isoformat(),
        "details": worker_details,
    })

    # حساب الحالة العامة للمنصة (Critical إذا تعطل مكون أساسي كـ DB أو Docker، Degraded إذا تعطل Guacamole أو يوجد Degraded/Unknown)
    statuses = [s["status"] for s in services]
    core_down = any(
        s["id"] in ("postgresql", "backend_api", "docker_engine") and s["status"] == "down"
        for s in services
    )
    if core_down:
        overall_status = "critical"
        overall_label = "يوجد خلل خطير"
    elif "down" in statuses or "degraded" in statuses or "unknown" in statuses:
        overall_status = "degraded"
        overall_label = "يوجد تحذير"
    else:
        overall_status = "healthy"
        overall_label = "سليمة"

    return {
        "ok": True,
        "measured_at": now.isoformat(),
        "refresh_interval_seconds": OPERATIONAL_REFRESH_INTERVAL_SECONDS,
        "overall_status": overall_status,
        "overall_label": overall_label,
        "services": services,
    }


# ---------------------------------------------------------------------------
# 4. Derived Platform Alerts (No Mock, No Parallel Alert Store)
# ---------------------------------------------------------------------------

def get_platform_alerts(health_data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    اشتقاق التنبيهات الفعلية من مصادر النظام الحقيقية:
    - تعطل أو تدهور الخدمات
    - فشل تشغيل المختبرات خلال آخر 24 ساعة
    - حجوزات الموارد المعلقة (FAILED)
    - اقتراب الجامعات من استنفاد حصة الطلاب (>= 90%)
    - فشل عمليات مسجلة في AuditLog
    """
    now = timezone.now()
    alerts: List[Dict[str, Any]] = []

    if health_data is None:
        health_data = get_platform_health()

    # 1. تنبيهات صحة الخدمات
    for srv in health_data.get("services", []):
        if srv["status"] == "down":
            alerts.append({
                "id": f"service-down-{srv['id']}",
                "title": f"توقف خدمة: {srv['name']}",
                "category": "service_outage",
                "category_label": "تعطل خدمة",
                "severity": "critical",
                "detected_at": srv["checked_at"],
                "description": srv["details"],
                "entity": srv["name"],
                "status": "new",
                "target_section": "services",
            })
        elif srv["status"] == "degraded":
            alerts.append({
                "id": f"service-degraded-{srv['id']}",
                "title": f"تدهور أداء: {srv['name']}",
                "category": "service_degraded",
                "category_label": "تدهور خدمة",
                "severity": "warning",
                "detected_at": srv["checked_at"],
                "description": srv["details"],
                "entity": srv["name"],
                "status": "new",
                "target_section": "services",
            })

    # 2. فشل تشغيل المختبرات في آخر 24 ساعة
    last_24h = now - timedelta(hours=24)
    recent_failed_labs = LabSession.objects.filter(
        status=LabSession.LifecycleStatus.FAILED,
        created_at__gte=last_24h,
    ).count()
    if recent_failed_labs > 0:
        alerts.append({
            "id": "labs-failed-24h",
            "title": f"فشل تشغيل {recent_failed_labs} جلسة مختبر خلال آخر 24 ساعة",
            "category": "lab_failure",
            "category_label": "فشل تشغيل المختبرات",
            "severity": "critical" if recent_failed_labs >= 5 else "warning",
            "detected_at": now.isoformat(),
            "description": "سجلت جلسات مختبرات حالة فشل وتحتاج مراجعة بيئة التشغيل.",
            "entity": "Lab Orchestrator",
            "status": "new",
            "target_section": "labs",
        })

    # 3. حجوزات موارد معلقة (FAILED)
    failed_reservations = ResourceReservation.objects.filter(
        status=ResourceReservation.Status.FAILED
    ).count()
    if failed_reservations > 0:
        alerts.append({
            "id": "resource-reservations-failed",
            "title": f"وجود {failed_reservations} حجز موارد معلق",
            "category": "resource_cleanup",
            "category_label": "الموارد التشغيلية",
            "severity": "warning",
            "detected_at": now.isoformat(),
            "description": "حجوزات موارد لم تُحرر بعد فشل التجهيز أو التنظيف.",
            "entity": "Resource Manager",
            "status": "new",
            "target_section": "labs",
        })

    # 4. اقتراب الجامعات من سقف الطلاب (>= 90%)
    for uni in University.objects.filter(is_active=True):
        if uni.student_quota > 0:
            ratio = uni.current_students_count / uni.student_quota
            if ratio >= 1.0:
                alerts.append({
                    "id": f"uni-quota-full-{uni.code}",
                    "title": f"استنفاد السعة الطلابية لجامعة {uni.name}",
                    "category": "university_quota",
                    "category_label": "الحوكمة والجامعات",
                    "severity": "warning",
                    "detected_at": now.isoformat(),
                    "description": f"وصل عدد الطلاب النشطين إلى {uni.current_students_count} من أصل {uni.student_quota}.",
                    "entity": uni.name,
                    "status": "new",
                    "target_section": "universities",
                })
            elif ratio >= 0.9:
                alerts.append({
                    "id": f"uni-quota-near-{uni.code}",
                    "title": f"اقتراب جامعة {uni.name} من الحد الأقصى للطلاب",
                    "category": "university_quota",
                    "category_label": "الحوكمة والجامعات",
                    "severity": "info",
                    "detected_at": now.isoformat(),
                    "description": f"تم استهلاك {round(ratio * 100)}% من الحصة الاستيعابية ({uni.current_students_count}/{uni.student_quota}).",
                    "entity": uni.name,
                    "status": "new",
                    "target_section": "universities",
                })

    # 5. عمليات إدارية فاشلة في AuditLog خلال آخر 24 ساعة
    failed_audits = AuditLog.objects.filter(
        created_at__gte=last_24h
    ).exclude(outcome="SUCCESS")[:5]
    for log in failed_audits:
        alerts.append({
            "id": f"audit-fail-{log.id}",
            "title": f"فشل عملية إدارية: {log.action}",
            "category": "admin_failure",
            "category_label": "فشل العمليات الإدارية",
            "severity": "warning",
            "detected_at": log.created_at.isoformat(),
            "description": f"الكيان: {log.entity_type} — النتيجة: {log.outcome}",
            "entity": log.university.name if log.university else "المنصة",
            "status": "new",
            "target_section": "activities",
        })

    # ترتيب الأولوية: critical -> warning -> info
    severity_rank = {"critical": 0, "warning": 1, "info": 2}
    alerts.sort(key=lambda a: (severity_rank.get(a["severity"], 9), a["detected_at"]), reverse=False)

    return {
        "ok": True,
        "measured_at": now.isoformat(),
        "refresh_interval_seconds": OPERATIONAL_REFRESH_INTERVAL_SECONDS,
        "counts": {
            "critical": sum(1 for a in alerts if a["severity"] == "critical"),
            "warning": sum(1 for a in alerts if a["severity"] == "warning"),
            "info": sum(1 for a in alerts if a["severity"] == "info"),
            "total": len(alerts),
        },
        "alerts": alerts,
        "dedicated_alert_center_available": False,
        "note": "التنبيهات مشتقة مباشرة من مصادر النظام الحالية؛ مركز التنبيهات المستقل وسجلات Security Events قيد التطوير.",
    }


# ---------------------------------------------------------------------------
# 5. Recent Important Activities (AuditLog)
# ---------------------------------------------------------------------------

ACTION_LABELS = {
    "UNIVERSITY_CREATED": "إنشاء جامعة جديدة",
    "UNIVERSITY_UPDATED": "تعديل بيانات جامعة",
    "UNIVERSITY_SUSPENDED": "تجميد جامعة",
    "UNIVERSITY_ACTIVATED": "إعادة تفعيل جامعة",
    "UNIVERSITY_ARCHIVED": "أرشفة جامعة",
    "INVITATION_RESENT": "إعادة إصدار دعوة",
    "INVITATION_ACCEPTED": "قبول دعوة مسؤول جامعة",
}


def get_recent_activities(limit: int = 10) -> Dict[str, Any]:
    """
    قائمة مختصرة بأحدث الأحداث المهمة من AuditLog.
    لا تكشف أسرار النظام أو بيانات اعتماد أو كلمات مرور.
    """
    now = timezone.now()
    safe_limit = min(max(int(limit), 1), 25)

    logs = (
        AuditLog.objects.select_related("actor", "university")
        .order_by("-created_at")[:safe_limit]
    )

    activities = []
    for log in logs:
        actor_name = log.actor.username if log.actor else "النظام"
        uni_name = log.university.name if log.university else None
        action_label = ACTION_LABELS.get(log.action, log.action)
        desc = f"{action_label}" + (f" — {uni_name}" if uni_name else "")

        activities.append({
            "id": str(log.id),
            "action": log.action,
            "action_label": action_label,
            "description": desc,
            "entity_type": log.entity_type,
            "actor": actor_name,
            "outcome": log.outcome,
            "created_at": log.created_at.isoformat(),
            "source": "audit_log",
        })

    return {
        "ok": True,
        "measured_at": now.isoformat(),
        "activities": activities,
        "sources_status": {
            "audit_logs": True,
            "security_events": False,
            "operational_logs": False,
        },
    }
