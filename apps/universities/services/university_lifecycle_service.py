"""
University Lifecycle & Management Service — VCTPL-IMP-PA-002
============================================================
تنفيذ العمليات المعتمدة لإدارة الجامعات:
- P-02: تعديل بيانات الجامعة (الاسم الرسمي والمدينة لمدير المنصة)
- P-03: تجميد الجامعة وإعادة تفعيلها (مع سياسة الجلسات الإلزامية)
- P-04: أرشفة الجامعة واستعادتها (مع الشروط الأربعة وتسلسل الحالات)
- P-05: استعراض تفاصيل الجامعة والإحصاءات المجمعة بدون بيانات فردية
- P-06: إعادة ضبط كلمة مرور مسؤول الجامعة
"""
import logging
import secrets
from decimal import Decimal
from typing import Any, Dict, List, Optional

from django.conf import settings as django_settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone

from apps.authentication.models import AuditLog, UniversityMembership
from apps.courses.models import Course, UniversityCourse
from apps.lab_orchestrator.models import (
    DockerHost,
    LabContainerNode,
    LabSession,
    ResourceReservation,
)
from apps.universities.models import University

User = get_user_model()
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Helpers: Terminate University Lab Sessions
# ---------------------------------------------------------------------------

def _terminate_university_sessions(university: University, *, include_running: bool = True) -> List[str]:
    """
    إنهاء جلسات المختبرات المرتبطة بالجامعة.
    يُرجع قائمة معرفات الجلسات التي تعذر إنهاؤها (فارغة عند النجاح التام).
    """
    failed_sessions: List[str] = []

    # 1. إلغاء الجلسات التي لم تبدأ بعد (REQUESTED / QUEUED)
    LabSession.objects.filter(
        enrollment__university_course__university=university,
        status__in=[
            LabSession.LifecycleStatus.REQUESTED,
            LabSession.LifecycleStatus.QUEUED,
        ],
    ).update(status=LabSession.LifecycleStatus.STOPPED, cleanup_status="SUCCESS")

    if not include_running:
        return failed_sessions

    # 2. إنهاء الجلسات النشطة أو قيد التجهيز
    active_sessions = LabSession.objects.filter(
        enrollment__university_course__university=university,
        status__in=[
            LabSession.LifecycleStatus.RUNNING,
            LabSession.LifecycleStatus.PROVISIONING,
        ],
    )

    if not active_sessions.exists():
        return failed_sessions

    from apps.lab_orchestrator.service import LabOrchestrationService
    orchestrator = LabOrchestrationService()

    for session in active_sessions:
        if session.status == LabSession.LifecycleStatus.PROVISIONING:
            failed_sessions.append(str(session.id))
            continue
        try:
            ok = orchestrator.purge_session(session.id)
            if not ok:
                failed_sessions.append(str(session.id))
        except Exception as exc:
            logger.exception("فشل إنهاء جلسة المختبر %s للجامعة %s: %s", session.id, university.code, exc)
            failed_sessions.append(str(session.id))

    return failed_sessions


# ---------------------------------------------------------------------------
# P-05 / VCTPL-UX-PA-002: University Detail Data
# ---------------------------------------------------------------------------

def get_university_detail_data(university: University) -> Dict[str, Any]:
    """
    جلب تفاصيل الجامعة لمدير المنصة:
    - المعلومات المؤسسية
    - بيانات مسؤول الجامعة الإداري
    - الإحصاءات الأكاديمية المجمعة (بدون بيانات فردية)
    - مؤشرات المختبرات والموارد الفعلية (بدون حصص ثابتة)
    - تصنيف الإعدادات وفق VCTPL-UX-PA-002
    """
    # 1. مسؤول الجامعة الإداري
    admin_info = None
    admin_mem = (
        UniversityMembership.objects.filter(
            university=university,
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        )
        .select_related("user")
        .first()
    )
    if admin_mem:
        u = admin_mem.user
        admin_info = {
            "user_id": str(u.id),
            "username": u.username,
            "email": u.email,
            "full_name": f"{u.first_name} {u.last_name}".strip() or u.username,
            "is_active": u.is_active,
            "date_joined": u.date_joined.isoformat() if u.date_joined else None,
            "last_login": u.last_login.isoformat() if u.last_login else None,
            "membership_status": admin_mem.status,
        }

    # 2. الإحصاءات الأكاديمية المجمعة (P-01 / P-10)
    active_students = (
        UniversityMembership.objects.filter(
            university=university,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
            user__is_active=True,
        )
        .values("user_id")
        .distinct()
        .count()
    )
    active_instructors = (
        UniversityMembership.objects.filter(
            university=university,
            membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
            status=UniversityMembership.Status.ACTIVE,
            user__is_active=True,
        )
        .values("user_id")
        .distinct()
        .count()
    )
    courses_qs = Course.objects.filter(university=university)
    courses_total = courses_qs.count()
    courses_active = courses_qs.filter(is_active=True).count()
    courses_inactive = courses_qs.filter(is_active=False).count()

    # 3. المختبرات والجلسات والموارد الفعلية للجامعة
    sessions_qs = LabSession.objects.filter(
        enrollment__university_course__university=university
    )
    active_sessions = sessions_qs.filter(status=LabSession.LifecycleStatus.RUNNING).count()
    running_environments = LabContainerNode.objects.filter(
        lab_session__enrollment__university_course__university=university,
        lab_session__status=LabSession.LifecycleStatus.RUNNING,
    ).count()
    successful_executions = sessions_qs.filter(
        status__in=[
            LabSession.LifecycleStatus.RUNNING,
            LabSession.LifecycleStatus.STOPPED,
            LabSession.LifecycleStatus.EXPIRED,
        ]
    ).count()
    failed_executions = sessions_qs.filter(status=LabSession.LifecycleStatus.FAILED).count()

    # الموارد المحجوزة حالياً للجامعة
    res_agg = ResourceReservation.objects.filter(
        session__enrollment__university_course__university=university,
        status__in=[ResourceReservation.Status.RESERVED, ResourceReservation.Status.ACTIVE],
    ).aggregate(
        cpu=Sum("reserved_cpu_cores"),
        mem=Sum("reserved_memory_bytes"),
    )
    uni_cpu = float(res_agg["cpu"] or Decimal("0.0"))
    uni_mem_bytes = int(res_agg["mem"] or 0)

    primary_host = DockerHost.objects.filter(is_active=True).first()
    platform_cpu_budget = float(primary_host.effective_cpu_budget) if primary_host and float(primary_host.total_cpu_cores) > 0 else None
    platform_ram_budget_gb = round(int(primary_host.effective_memory_budget) / (1024 ** 3), 2) if primary_host and int(primary_host.total_memory_bytes) > 0 else None

    # 4. أحدث الأحداث من AuditLog
    recent_logs = []
    for log in AuditLog.objects.filter(university=university).select_related("actor").order_by("-created_at")[:5]:
        recent_logs.append({
            "id": str(log.id),
            "action": log.action,
            "outcome": log.outcome,
            "actor": log.actor.username if log.actor else "النظام",
            "created_at": log.created_at.isoformat(),
        })

    # 5. التنبيهات المرتبطة بالجامعة
    uni_alerts = []
    if university.status == University.Status.SUSPENDED:
        uni_alerts.append({
            "severity": "warning",
            "title": "الجامعة مجمدة حالياً",
            "description": university.suspended_reason or "تم تجميد العمليات التشغيلية للجامعة.",
        })
    elif university.status == University.Status.ARCHIVED:
        uni_alerts.append({
            "severity": "info",
            "title": "الجامعة مؤرشفة",
            "description": university.archived_reason or "الجامعة خارج التشغيل النشط وحسابات منسوبيها معطلة.",
        })
    if university.student_quota > 0 and active_students >= university.student_quota:
        uni_alerts.append({
            "severity": "warning",
            "title": "استنفاد الحد الأقصى للطلاب",
            "description": f"الطلاب النشطون ({active_students}) بلغوا السعة المعتمدة ({university.student_quota}).",
        })

    # 6. الإعدادات المصنّفة وفق VCTPL-UX-PA-002 القسم 6.3.B
    classified_settings = [
        {
            "key": "official_name",
            "label": "الاسم الرسمي للجامعة",
            "value": university.name,
            "classification": "editable_by_platform_admin",
            "classification_label": "معتمد وقابل للتعديل (P-02)",
        },
        {
            "key": "city",
            "label": "المدينة",
            "value": university.city or "—",
            "classification": "editable_by_platform_admin",
            "classification_label": "معتمد وقابل للتعديل (P-02)",
        },
        {
            "key": "student_quota",
            "label": "الحد الأقصى للطلاب",
            "value": f"{university.student_quota} طالباً",
            "classification": "read_only",
            "classification_label": "للعرض فقط في هذا القسم (P-01)",
        },
        {
            "key": "resource_allocation_mode",
            "label": "سياسة تخصيص الموارد",
            "value": "ديناميكية على مستوى المنصة (بدون حصص ثابتة)",
            "classification": "central_policy",
            "classification_label": "إعداد مركزي لا يخص جامعة واحدة",
        },
        {
            "key": "extended_university_settings",
            "label": "إعدادات التسجيل والأكاديمية والأمن الإضافية",
            "value": "غير مفعّلة",
            "classification": "pending_analysis",
            "classification_label": "يحتاج تحليلاً واعتماداً مستقلاً",
        },
    ]

    # 7. سجل تغييرات الإعدادات العامة (AuditLog)
    general_settings_history = []
    quota_last_changed_at = None
    settings_logs = (
        AuditLog.objects.filter(
            university=university,
            action__in=[
                "UNIVERSITY_UPDATED",
                "UNIVERSITY_QUOTA_UPDATED",
                "UNIVERSITY_QUOTA_RESTORED",
            ],
        )
        .select_related("actor")
        .order_by("-created_at")[:15]
    )
    for slog in settings_logs:
        meta = slog.metadata or {}
        if slog.action in ("UNIVERSITY_QUOTA_UPDATED", "UNIVERSITY_QUOTA_RESTORED") and not quota_last_changed_at:
            quota_last_changed_at = slog.created_at.isoformat()

        if slog.action == "UNIVERSITY_UPDATED":
            changes = meta.get("changes", {})
            for field_key, vals in changes.items():
                general_settings_history.append({
                    "id": f"{slog.id}-{field_key}",
                    "change_type": "تعديل",
                    "action": slog.action,
                    "setting_name": "الاسم الرسمي" if field_key == "name" else "المدينة" if field_key == "city" else field_key,
                    "old_value": str(vals.get("old", "—")),
                    "new_value": str(vals.get("new", "—")),
                    "actor": slog.actor.username if slog.actor else "النظام",
                    "reason": meta.get("reason", "تحديث بيانات مؤسسية (P-02)"),
                    "outcome": slog.outcome,
                    "created_at": slog.created_at.isoformat(),
                })
        else:
            general_settings_history.append({
                "id": str(slog.id),
                "change_type": "استعادة الافتراضي" if slog.action == "UNIVERSITY_QUOTA_RESTORED" else "تعديل",
                "action": slog.action,
                "setting_name": "الحد الأقصى للطلاب",
                "old_value": str(meta.get("old_quota", "—")),
                "new_value": str(meta.get("new_quota", "—")),
                "actor": slog.actor.username if slog.actor else "النظام",
                "reason": meta.get("reason", "—"),
                "outcome": slog.outcome,
                "created_at": slog.created_at.isoformat(),
            })

    central_max_quota = getattr(django_settings, "VCTP_MAX_UNIVERSITY_STUDENT_QUOTA", None)
    quota_usage_pct = (
        round((active_students / university.student_quota) * 100, 1)
        if university.student_quota > 0
        else None
    )

    return {
        "ok": True,
        "university": {
            "id": str(university.id),
            "name": university.name,
            "code": university.code,
            "country": university.country,
            "city": university.city,
            "official_domain": university.official_domain or "",
            "contact_email": university.contact_email or "",
            "contact_phone": university.contact_phone or "",
            "website": university.website or "",
            "logo_url": university.logo.url if university.logo else None,
            "student_quota": university.student_quota,
            "default_student_quota": 150,
            "quota_source": "default" if university.student_quota == 150 else "customized",
            "central_max_quota": central_max_quota,
            "quota_usage_percent": quota_usage_pct,
            "quota_last_changed_at": quota_last_changed_at,
            "current_students_count": active_students,
            "remaining_quota": max(0, university.student_quota - active_students),
            "status": university.status,
            "is_active": university.is_active,
            "suspended_reason": university.suspended_reason or "",
            "suspended_at": university.suspended_at.isoformat() if university.suspended_at else None,
            "session_policy": university.session_policy or "",
            "archived_reason": university.archived_reason or "",
            "archived_at": university.archived_at.isoformat() if university.archived_at else None,
            "created_at": university.created_at.isoformat(),
            "updated_at": university.updated_at.isoformat(),
        },
        "administrator": admin_info,
        "academic": {
            "active_students": active_students,
            "active_instructors": active_instructors,
            "courses_total": courses_total,
            "courses_active": courses_active,
            "courses_inactive": courses_inactive,
            "extended_course_statuses_supported": False,
        },
        "labs_resources": {
            "active_sessions": active_sessions,
            "running_environments": running_environments,
            "successful_executions": successful_executions,
            "failed_executions": failed_executions,
            "reserved_cpu_cores": round(uni_cpu, 2),
            "reserved_memory_gb": round(uni_mem_bytes / (1024 ** 3), 2),
            "platform_cpu_budget": platform_cpu_budget,
            "platform_ram_budget_gb": platform_ram_budget_gb,
            "historical_metrics_available": False,
        },
        "recent_events": recent_logs,
        "alerts": uni_alerts,
        "settings": classified_settings,
        "general_settings_history": general_settings_history,
        "branding": _get_branding_payload_safe(university),
    }


# ---------------------------------------------------------------------------
# History Tab: Logical Separation of Logs
# ---------------------------------------------------------------------------

def _get_branding_payload_safe(university: University) -> Dict[str, Any]:
    from .university_branding_service import get_branding_payload
    return get_branding_payload(university)


def get_university_history(
    university: University,
    *,
    action_filter: str = "",
    outcome_filter: str = "",
) -> Dict[str, Any]:
    """
    استعراض السجل التاريخي للجامعة مع الحفاظ على الفصل المنطقي بين:
    - Audit Logs (متصل)
    - Security Events (غير متصل بعد)
    - Operational Logs (غير متصل بعد)
    """
    qs = AuditLog.objects.filter(university=university).select_related("actor").order_by("-created_at")
    if action_filter:
        qs = qs.filter(action__icontains=action_filter)
    if outcome_filter:
        qs = qs.filter(outcome__iexact=outcome_filter)

    audit_logs = []
    for log in qs[:50]:
        audit_logs.append({
            "id": str(log.id),
            "source": "audit_log",
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "actor": log.actor.username if log.actor else "النظام",
            "outcome": log.outcome,
            "metadata": log.metadata or {},
            "created_at": log.created_at.isoformat(),
        })

    return {
        "ok": True,
        "audit_logs": audit_logs,
        "security_events": {
            "available": False,
            "items": [],
            "note": "سجل الأحداث الأمنية (Security Events) غير متصل كمصدر مستقل بعد.",
        },
        "operational_logs": {
            "available": False,
            "items": [],
            "note": "السجل التشغيلي التفصيلي (Operational Logs) غير متصل كمصدر مستقل بعد.",
        },
    }


# ---------------------------------------------------------------------------
# P-02: Update University Information (Platform Admin: name + city)
# ---------------------------------------------------------------------------

def update_university_info(
    university: University,
    *,
    name: Optional[str] = None,
    city: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """
    P-02: تعديل الاسم الرسمي والمدينة بواسطة مدير المنصة فقط.
    """
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "errors": ["لا يمكن تعديل بيانات جامعة مؤرشفة قبل استعادتها."]}

    changes: Dict[str, Dict[str, str]] = {}
    new_name = (name or "").strip() if name is not None else university.name
    new_city = (city or "").strip() if city is not None else university.city

    if not new_name:
        return {"ok": False, "errors": ["الاسم الرسمي للجامعة لا يمكن أن يكون فارغاً."]}
    if not new_city:
        return {"ok": False, "errors": ["المدينة لا يمكن أن تكون فارغة."]}

    if new_name != university.name:
        if University.objects.filter(name=new_name).exclude(id=university.id).exists():
            return {"ok": False, "errors": [f"الاسم «{new_name}» مسجل لجامعة أخرى."]}
        changes["name"] = {"old": university.name, "new": new_name}

    if new_city != university.city:
        changes["city"] = {"old": university.city, "new": new_city}

    if not changes:
        return {"ok": True, "message": "لم تطرأ أي تغييرات.", "errors": []}

    with transaction.atomic():
        university.name = new_name
        university.city = new_city
        university.save(update_fields=["name", "city", "updated_at"])

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_UPDATED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={"changes": changes},
        )

    return {"ok": True, "message": "تم تحديث بيانات الجامعة بنجاح.", "errors": []}


# ---------------------------------------------------------------------------
# P-03: Suspend & Activate University
# ---------------------------------------------------------------------------

def suspend_university(
    university: University,
    *,
    reason: str,
    session_policy: str,
    actor,
) -> Dict[str, Any]:
    """
    P-03: تجميد الجامعة.
    - يتطلب حالة Active.
    - يتطلب سبباً إلزامياً.
    - يتطلب اختيار سياسة الجلسات (immediate أو grace_period) دون افتراضي.
    """
    if university.status != University.Status.ACTIVE:
        return {"ok": False, "errors": ["يمكن تجميد الجامعة وهي في الحالة النشطة (Active) فقط."]}

    clean_reason = (reason or "").strip()
    if not clean_reason:
        return {"ok": False, "errors": ["سبب التجميد إلزامي."]}

    if session_policy not in (University.SessionPolicy.IMMEDIATE, University.SessionPolicy.GRACE_PERIOD):
        return {"ok": False, "errors": ["يجب اختيار سياسة التعامل مع جلسات المختبرات النشطة (immediate أو grace_period)."]}

    include_running = session_policy == University.SessionPolicy.IMMEDIATE
    failed_sessions = _terminate_university_sessions(university, include_running=include_running)
    if failed_sessions:
        return {
            "ok": False,
            "errors": [f"تعذر إنهاء {len(failed_sessions)} جلسة مختبر نشطة؛ لم يكتمل التجميد."],
        }

    now = timezone.now()
    with transaction.atomic():
        old_status = university.status
        university.status = University.Status.SUSPENDED
        university.suspended_reason = clean_reason
        university.suspended_at = now
        university.session_policy = session_policy
        university.save(update_fields=["status", "suspended_reason", "suspended_at", "session_policy", "updated_at"])

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_SUSPENDED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={
                "old_status": old_status,
                "new_status": University.Status.SUSPENDED,
                "reason": clean_reason,
                "session_policy": session_policy,
            },
        )

    return {"ok": True, "message": "تم تجميد الجامعة وتطبيق سياسة الجلسات بنجاح.", "errors": []}


def activate_university(university: University, *, actor) -> Dict[str, Any]:
    """
    P-03: إعادة تفعيل جامعة مجمدة (Suspended -> Active).
    لا يُفعّل جامعة مؤرشفة مباشرة (تتطلب استعادة P-04 أولاً).
    """
    if university.status != University.Status.SUSPENDED:
        return {"ok": False, "errors": ["إعادة التفعيل متاحة للجامعات المجمدة (Suspended) فقط."]}

    with transaction.atomic():
        old_status = university.status
        university.status = University.Status.ACTIVE
        university.is_active = True
        university.suspended_reason = None
        university.suspended_at = None
        university.session_policy = None
        university.save(update_fields=["status", "is_active", "suspended_reason", "suspended_at", "session_policy", "updated_at"])

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_ACTIVATED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={"old_status": old_status, "new_status": University.Status.ACTIVE},
        )

    return {"ok": True, "message": "تم إعادة تفعيل الجامعة بنجاح.", "errors": []}


# ---------------------------------------------------------------------------
# P-04: Archive & Restore University
# ---------------------------------------------------------------------------

def archive_university(university: University, *, reason: str, actor) -> Dict[str, Any]:
    """
    P-04: أرشفة جامعة مجمدة.
    - يشترط حالة Suspended (BR-P04-02).
    - يشترط سبب الأرشفة (BR-P04-03).
    - يُنهي الجلسات النشطة المتبقية، ويرفض الأرشفة إذا تعذر إنهاء أي جلسة (EX-P04-05).
    - يعطل حسابات منسوبي الجامعة مع الاحتفاظ بها (BR-P04-12).
    """
    if university.status != University.Status.SUSPENDED:
        return {"ok": False, "errors": ["يجب تجميد الجامعة (Suspended) أولاً قبل أرشفتها (EX-P04-01)."]}

    clean_reason = (reason or "").strip()
    if not clean_reason:
        return {"ok": False, "errors": ["سبب الأرشفة إلزامي."]}

    # إنهاء أي جلسات نشطة متبقية أولاً؛ فشل الإنهاء يمنع إعلان الأرشفة (EX-P04-05)
    failed_sessions = _terminate_university_sessions(university, include_running=True)
    if failed_sessions:
        return {
            "ok": False,
            "status_code": 409,
            "errors": [
                f"تعذر إنهاء {len(failed_sessions)} جلسة مختبر نشطة. لا يمكن إتمام الأرشفة مع بقاء جلسات نشطة (EX-P04-05)."
            ],
        }

    now = timezone.now()
    with transaction.atomic():
        old_status = university.status
        university.status = University.Status.ARCHIVED
        university.is_active = False
        university.archived_reason = clean_reason
        university.archived_at = now
        university.save(update_fields=["status", "is_active", "archived_reason", "archived_at", "updated_at"])

        # تعطيل حسابات منسوبي الجامعة (مع الاحتفاظ بها وبعضوياتها)
        member_user_ids = list(
            UniversityMembership.objects.filter(university=university).values_list("user_id", flat=True)
        )
        if member_user_ids:
            # استثناء مديري المنصة إن وُجد ارتباط عرضي
            User.objects.filter(id__in=member_user_ids, is_superuser=False).update(is_active=False)

        # أرشفة المقررات المرتبطة بالجامعة
        Course.objects.filter(university=university).update(is_active=False)
        UniversityCourse.objects.filter(university=university).update(status="archived")

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_ARCHIVED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={
                "old_status": old_status,
                "new_status": University.Status.ARCHIVED,
                "reason": clean_reason,
                "disabled_accounts_count": len(member_user_ids),
            },
        )

    return {"ok": True, "message": "تمت أرشفة الجامعة بنجاح.", "errors": []}


def restore_university(
    university: University,
    *,
    approvals: Dict[str, Any],
    actor,
) -> Dict[str, Any]:
    """
    P-04: استعادة جامعة مؤرشفة.
    - يشترط حالة Archived.
    - يشترط تحقق الشروط الأربعة مجتمعة (BR-P04-16).
    - تسلسل الحالات: Archived -> Restoring -> Suspended (BR-P04-17).
    """
    if university.status != University.Status.ARCHIVED:
        return {"ok": False, "errors": ["الاستعادة متاحة للجامعات المؤرشفة (Archived) فقط."]}

    required_checks = [
        ("administrative_approval", "الموافقة الإدارية الموثقة"),
        ("relationship_verified", "التحقق من استمرار العلاقة مع الجامعة"),
        ("operational_readiness", "مراجعة جاهزية الجامعة التشغيلية"),
        ("admin_account_verified", "التحقق من حساب مسؤول الجامعة"),
    ]
    missing = [label for key, label in required_checks if not approvals.get(key)]
    approval_ref = (approvals.get("approval_reference") or "").strip()
    if not approval_ref:
        missing.append("مرجع الموافقة الإدارية")

    if missing:
        return {
            "ok": False,
            "errors": [f"يجب استيفاء جميع شروط الاستعادة: {', '.join(missing)}."],
        }

    with transaction.atomic():
        # المرحلة الانتقالية: Archived -> Restoring
        university.status = University.Status.RESTORING
        university.save(update_fields=["status", "updated_at"])

        # إعادة حسابات المنسوبين غير الملغاة
        active_mem_user_ids = list(
            UniversityMembership.objects.filter(
                university=university,
                status__in=[
                    UniversityMembership.Status.ACTIVE,
                    UniversityMembership.Status.SUSPENDED,
                ],
            ).values_list("user_id", flat=True)
        )
        if active_mem_user_ids:
            User.objects.filter(id__in=active_mem_user_ids).update(is_active=True)

        Course.objects.filter(university=university).update(is_active=True)
        UniversityCourse.objects.filter(university=university, status="archived").update(status="active")

        # اكتمال الاستعادة -> Suspended (لا تصبح Active تلقائياً — BR-P04-18)
        university.status = University.Status.SUSPENDED
        university.is_active = True
        university.archived_reason = None
        university.archived_at = None
        university.suspended_reason = f"مستعادة من الأرشفة (مرجع: {approval_ref}) — بانتظار التفعيل عبر P-03"
        university.suspended_at = timezone.now()
        university.save(
            update_fields=[
                "status",
                "is_active",
                "archived_reason",
                "archived_at",
                "suspended_reason",
                "suspended_at",
                "updated_at",
            ]
        )

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_RESTORED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={
                "transition": "archived -> restoring -> suspended",
                "approval_reference": approval_ref,
                "restored_accounts_count": len(active_mem_user_ids),
            },
        )

    return {
        "ok": True,
        "message": "تمت استعادة الجامعة إلى الحالة المجمدة (Suspended). يمكن تفعيلها لاحقاً عبر P-03.",
        "errors": [],
    }


# ---------------------------------------------------------------------------
# P-06: Reset University Admin Password
# ---------------------------------------------------------------------------

def reset_university_admin_password(university: University, *, actor) -> Dict[str, Any]:
    """
    P-06: إعادة ضبط كلمة مرور مسؤول الجامعة الإداري.
    """
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "errors": ["لا يمكن إعادة ضبط كلمة مرور مسؤول جامعة مؤرشفة."]}

    admin_mem = (
        UniversityMembership.objects.filter(
            university=university,
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        )
        .select_related("user")
        .first()
    )
    if not admin_mem:
        return {"ok": False, "errors": ["لا يوجد حساب مسؤول مرتبط بهذه الجامعة."]}

    new_password = f"Vctp@{secrets.token_hex(4)}"
    with transaction.atomic():
        user = admin_mem.user
        user.set_password(new_password)
        user.save(update_fields=["password"])

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_ADMIN_PASSWORD_RESET",
            entity_type="User",
            entity_id=str(user.id),
            outcome="SUCCESS",
            metadata={"admin_username": user.username},
        )

    return {
        "ok": True,
        "username": user.username,
        "email": user.email,
        "new_password": new_password,
        "errors": [],
    }


# ---------------------------------------------------------------------------
# VCTPL-UX-PA-002-S01: General Settings & Student Quota Management
# ---------------------------------------------------------------------------

DEFAULT_STUDENT_QUOTA = 150


def update_general_settings(
    university: University,
    *,
    name: Optional[str] = None,
    city: Optional[str] = None,
    student_quota: Optional[int] = None,
    quota_reason: str = "",
    expected_updated_at: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """
    VCTPL-UX-PA-002-S01: تحديث الإعدادات العامة للجامعة (الاسم، المدينة، الحد الأقصى للطلاب).
    - يتحقق من Stale Data عبر expected_updated_at.
    - يتحقق من السقف المركزي الاختياري VCTP_MAX_UNIVERSITY_STUDENT_QUOTA.
    - يسمح بتخفيض الحد دون عدد الطلاب الحاليين مع إرجاع تحذير دون حذف أي طالب.
    """
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل إعدادات جامعة مؤرشفة."]}

    if expected_updated_at and university.updated_at.isoformat() != expected_updated_at:
        return {
            "ok": False,
            "status_code": 409,
            "stale_data": True,
            "errors": ["تغيرت بيانات الجامعة منذ تحميلها (Stale Data). يرجى تحديث الصفحة والمراجعة."],
        }

    errors: List[str] = []
    warnings: List[str] = []

    new_name = (name or "").strip() if name is not None else university.name
    new_city = (city or "").strip() if city is not None else university.city

    if not new_name:
        errors.append("الاسم الرسمي للجامعة إلزامي.")
    elif new_name != university.name and University.objects.filter(name=new_name).exclude(id=university.id).exists():
        errors.append(f"الاسم الرسمي «{new_name}» مسجل لجامعة أخرى.")

    if not new_city:
        errors.append("المدينة إلزامية.")

    new_quota = university.student_quota
    quota_changed = False
    if student_quota is not None:
        try:
            parsed_quota = int(student_quota)
        except (TypeError, ValueError):
            errors.append("قيمة الحد الأقصى للطلاب يجب أن تكون رقماً صحيحاً.")
            parsed_quota = university.student_quota

        if parsed_quota < 1:
            errors.append("الحد الأقصى للطلاب يجب أن يكون 1 على الأقل.")

        central_max = getattr(django_settings, "VCTP_MAX_UNIVERSITY_STUDENT_QUOTA", None)
        if central_max is not None and parsed_quota > int(central_max):
            errors.append(
                f"لا يمكن تجاوز الحد الأعلى المركزي المعتمد للطلاب ({central_max} طالباً)."
            )

        if parsed_quota != university.student_quota:
            new_quota = parsed_quota
            quota_changed = True
            if not (quota_reason or "").strip():
                errors.append("سبب تعديل الحد الأقصى للطلاب إلزامي.")

    if errors:
        return {"ok": False, "status_code": 400, "errors": errors}

    info_changes: Dict[str, Dict[str, str]] = {}
    if new_name != university.name:
        info_changes["name"] = {"old": university.name, "new": new_name}
    if new_city != university.city:
        info_changes["city"] = {"old": university.city, "new": new_city}

    if not info_changes and not quota_changed:
        return {"ok": True, "message": "لم تطرأ أي تغييرات على الإعدادات العامة.", "warnings": [], "errors": []}

    active_students = university.current_students_count
    if quota_changed and new_quota < active_students:
        warnings.append(
            f"تنبيه: الحد الجديد ({new_quota}) أقل من عدد الطلاب النشطين الحاليين ({active_students}). "
            "سيبقى الطلاب الحاليون كما هم دون حذف أو تعطيل، وسيُمنع تسجيل طلاب جدد حتى يعود العدد ضمن الحد."
        )

    with transaction.atomic():
        old_quota = university.student_quota
        university.name = new_name
        university.city = new_city
        university.student_quota = new_quota
        university.save(update_fields=["name", "city", "student_quota", "updated_at"])

        if info_changes:
            AuditLog.objects.create(
                actor=actor,
                university=university,
                action="UNIVERSITY_UPDATED",
                entity_type="University",
                entity_id=str(university.id),
                outcome="SUCCESS",
                metadata={"changes": info_changes},
            )

        if quota_changed:
            AuditLog.objects.create(
                actor=actor,
                university=university,
                action="UNIVERSITY_QUOTA_UPDATED",
                entity_type="University",
                entity_id=str(university.id),
                outcome="SUCCESS",
                metadata={
                    "old_quota": old_quota,
                    "new_quota": new_quota,
                    "reason": quota_reason.strip(),
                    "active_students_at_change": active_students,
                    "below_active_students": new_quota < active_students,
                },
            )

    return {
        "ok": True,
        "message": "تم حفظ الإعدادات العامة للجامعة بنجاح.",
        "warnings": warnings,
        "errors": [],
    }


def restore_default_student_quota(
    university: University,
    *,
    reason: str = "استعادة القيمة الافتراضية المعتمدة (P-01)",
    expected_updated_at: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """
    VCTPL-UX-PA-002-S01 (Section 7.7): استعادة الحد الأقصى الافتراضي للطلاب (150).
    """
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل إعدادات جامعة مؤرشفة."]}

    if expected_updated_at and university.updated_at.isoformat() != expected_updated_at:
        return {
            "ok": False,
            "status_code": 409,
            "stale_data": True,
            "errors": ["تغيرت بيانات الجامعة منذ تحميلها (Stale Data). يرجى تحديث الصفحة."],
        }

    central_max = getattr(django_settings, "VCTP_MAX_UNIVERSITY_STUDENT_QUOTA", None)
    if central_max is not None and DEFAULT_STUDENT_QUOTA > int(central_max):
        return {
            "ok": False,
            "status_code": 400,
            "errors": [f"القيمة الافتراضية ({DEFAULT_STUDENT_QUOTA}) تتجاوز السقف المركزي ({central_max})."],
        }

    if university.student_quota == DEFAULT_STUDENT_QUOTA:
        return {"ok": True, "message": "الحد الأقصى للطلاب مضبوط بالفعل على القيمة الافتراضية (150).", "warnings": [], "errors": []}

    active_students = university.current_students_count
    warnings: List[str] = []
    if DEFAULT_STUDENT_QUOTA < active_students:
        warnings.append(
            f"تنبيه: القيمة الافتراضية ({DEFAULT_STUDENT_QUOTA}) أقل من عدد الطلاب النشطين الحاليين ({active_students}). "
            "سيُمنع تسجيل طلاب جدد حتى يعود العدد ضمن الحد دون حذف أي طالب."
        )

    with transaction.atomic():
        old_quota = university.student_quota
        university.student_quota = DEFAULT_STUDENT_QUOTA
        university.save(update_fields=["student_quota", "updated_at"])

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_QUOTA_RESTORED",
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={
                "old_quota": old_quota,
                "new_quota": DEFAULT_STUDENT_QUOTA,
                "reason": (reason or "استعادة القيمة الافتراضية (150)").strip(),
                "active_students_at_change": active_students,
            },
        )

    return {
        "ok": True,
        "message": "تمت استعادة الحد الأقصى الافتراضي للطلاب (150) بنجاح.",
        "warnings": warnings,
        "errors": [],
    }
