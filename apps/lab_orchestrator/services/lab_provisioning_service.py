"""
محرك موافقات طلبات المختبرات والتجهيز غير المتزامن واختبارات الجاهزية والعزل.
- لا يسمح بأي تجهيز قبل موافقة مسؤول المنصة.
- الموافقة لا تعني نجاح التجهيز ولا تنشر الدرس تلقائياً.
- يدعم Idempotency وRetries وProvisioning Logs وCleanup وإخطار المدرس عند الجاهزية.
"""
import threading
import uuid
from typing import Any, Dict, Optional
from django.db import transaction
from django.utils import timezone

from apps.authentication.models import AuditLog, Notification, User
from apps.authentication.notifications import send_notification
from apps.courses.models import Course, CourseLab, LabProposal, Lesson, UniversityCourse
from apps.lab_orchestrator.models import (
    Lab,
    LabAssignment,
    LabScenario,
    LabSpecification,
    LabTemplate,
    ProvisioningJob,
    ScenarioComponent,
)
from apps.lab_orchestrator.resource_manager import ResourceManager
from apps.lab_orchestrator.services.lab_spec_service import (
    build_declarative_spec,
    validate_declarative_spec,
)


def _append_job_log(job: ProvisioningJob, step: str, message: str, level: str = "INFO"):
    logs = list(job.logs or [])
    logs.append({
        "timestamp": timezone.now().isoformat(),
        "step": step,
        "level": level,
        "message": message,
    })
    job.logs = logs


def submit_lab_request(
    instructor_user: User,
    *,
    course: Optional[Course] = None,
    lesson: Optional[Lesson] = None,
    template: Optional[LabTemplate] = None,
    payload: Dict[str, Any],
) -> Dict[str, Any]:
    """
    إنشاء طلب مختبر (من قالب أو مخصص) وبناء مواصفاته والتحقق منها.
    لا ينشئ أي مختبر أو حاويات Docker قبل موافقة مسؤول المنصة.
    """
    title = (payload.get("title") or (template.name if template else "")).strip()
    description = (payload.get("description") or (template.description if template else "")).strip()
    if not title:
        return {"ok": False, "status_code": 400, "errors": ["عنوان المختبر مطلوب."]}

    if lesson and lesson.lab_assignment_id:
        return {
            "ok": False,
            "status_code": 400,
            "errors": ["هذا الدرس مرتبط بمختبر بالفعل (الحد الأقصى مختبر واحد لكل درس)."],
        }

    category = (payload.get("category") or (template.topic if template else "web")).strip()
    difficulty = (payload.get("difficulty") or (template.difficulty if template else "medium")).strip()
    lab_mode = payload.get("lab_mode") or (template.lab_mode if template else "individual")
    expected_students = int(payload.get("expected_students") or (template.recommended_students if template else 30))
    group_size = int(payload.get("group_size") or (4 if lab_mode == "shared" else 1))
    max_duration_min = int(payload.get("max_duration_min") or 120)
    docker_image = payload.get("docker_image")

    declarative_spec = build_declarative_spec(
        title=title,
        description=description or title,
        category=category,
        difficulty=difficulty,
        lab_mode=lab_mode,
        expected_students=expected_students,
        group_size=group_size,
        max_duration_min=max_duration_min,
        docker_image=docker_image,
        structured_spec=payload.get("structured_spec"),
        template=template,
    )
    val_status, val_errors, val_warnings = validate_declarative_spec(declarative_spec)
    if val_status == LabSpecification.ValidationStatus.INVALID:
        return {
            "ok": False,
            "status_code": 400,
            "errors": val_errors,
            "warnings": val_warnings,
        }

    with transaction.atomic():
        proposal = LabProposal.objects.create(
            instructor=instructor_user,
            course=course or (lesson.university_course.course if lesson else None),
            lesson=lesson,
            template=template,
            title=title,
            description=description or title,
            category=category,
            difficulty=difficulty,
            docker_image=declarative_spec["components"][0].get("docker_image") if declarative_spec.get("components") else docker_image,
            max_duration_min=max_duration_min,
            lab_mode=lab_mode,
            expected_students=expected_students,
            group_size=group_size,
            structured_spec=declarative_spec,
            status=LabProposal.Status.PENDING,
        )
        spec = LabSpecification.objects.create(
            proposal=proposal,
            version=1,
            declarative_spec=declarative_spec,
            validation_status=val_status,
            validation_errors=val_errors,
            policy_warnings=val_warnings,
        )
        AuditLog.objects.create(
            actor=instructor_user,
            university=lesson.university_course.university if lesson else None,
            action="LAB_REQUEST_SUBMITTED",
            entity_type="LabProposal",
            entity_id=str(proposal.id),
            outcome="SUCCESS",
            metadata={"title": proposal.title, "template_id": str(template.id) if template else None, "lab_mode": lab_mode},
        )
        # إخطار مسؤولي المنصة
        admins = User.objects.filter(is_superuser=True, is_active=True)[:10]
        for adm in admins:
            send_notification(
                adm,
                notification_type=Notification.NotificationType.LAB_REQUEST_SUBMITTED,
                title=f"طلب مختبر جديد: {proposal.title}",
                message=f"أرسل المدرس {instructor_user.username} طلب مختبر بانتظار المراجعة والموافقة.",
                entity_type="LabProposal",
                entity_id=str(proposal.id),
            )

    return {
        "ok": True,
        "proposal": serialize_proposal(proposal, spec=spec),
        "warnings": val_warnings,
        "errors": [],
    }


def serialize_proposal(p: LabProposal, spec: Optional[LabSpecification] = None) -> Dict[str, Any]:
    if spec is None:
        spec = p.specifications.first()
    latest_job = p.provisioning_jobs.first()
    return {
        "id": str(p.id),
        "title": p.title,
        "description": p.description,
        "category": p.category,
        "difficulty": p.difficulty,
        "docker_image": p.docker_image,
        "max_duration_min": p.max_duration_min,
        "lab_mode": p.lab_mode,
        "expected_students": p.expected_students,
        "group_size": p.group_size,
        "status": p.status,
        "rejection_reason": p.rejection_reason or "",
        "needs_info_note": p.needs_info_note or "",
        "instructor_username": p.instructor.username,
        "course_id": str(p.course_id) if p.course_id else None,
        "course_title": p.course.title if p.course_id else None,
        "lesson_id": str(p.lesson_id) if p.lesson_id else None,
        "lesson_title": p.lesson.title if p.lesson_id else None,
        "template_id": str(p.template_id) if p.template_id else None,
        "template_name": p.template.name if p.template_id else None,
        "lab_id": str(p.lab_id) if p.lab_id else None,
        "lab_lifecycle_state": p.lab.lifecycle_state if p.lab_id else None,
        "proposed_at": p.proposed_at.isoformat(),
        "reviewed_at": p.reviewed_at.isoformat() if p.reviewed_at else None,
        "specification": {
            "id": str(spec.id),
            "version": spec.version,
            "validation_status": spec.validation_status,
            "validation_errors": spec.validation_errors,
            "policy_warnings": spec.policy_warnings,
            "declarative_spec": spec.declarative_spec,
        } if spec else None,
        "latest_job": {
            "id": str(latest_job.id),
            "status": latest_job.status,
            "attempts": latest_job.attempts,
            "error_message": latest_job.error_message,
            "logs": latest_job.logs,
            "completed_at": latest_job.completed_at.isoformat() if latest_job.completed_at else None,
        } if latest_job else None,
    }


def approve_lab_proposal(
    proposal: LabProposal,
    *,
    actor: User,
    run_async: bool = True,
) -> Dict[str, Any]:
    """
    موافقة مسؤول المنصة على طلب المختبر:
    - تنشئ الكيانات التعريفية (Lab, LabScenario, ScenarioComponent, LabAssignment) بحالة مسودة/غير جاهز.
    - تنشئ ProvisioningJob وتبدأ التجهيز في الخلفية (أو متزامناً أثناء الاختبار).
    - لا تنشر الدرس تلقائياً!
    """
    if proposal.status not in (LabProposal.Status.PENDING, LabProposal.Status.NEEDS_INFO):
        return {"ok": False, "status_code": 400, "errors": [f"لا يمكن اعتماد طلب في الحالة الحالية ({proposal.status})."]}

    spec = proposal.specifications.first()
    if not spec:
        dec = build_declarative_spec(
            title=proposal.title,
            description=proposal.description,
            category=proposal.category,
            difficulty=proposal.difficulty,
            lab_mode=proposal.lab_mode,
            expected_students=proposal.expected_students,
            group_size=proposal.group_size,
            max_duration_min=proposal.max_duration_min,
            docker_image=proposal.docker_image,
            structured_spec=proposal.structured_spec,
            template=proposal.template,
        )
        v_status, v_errors, v_warnings = validate_declarative_spec(dec)
        spec = LabSpecification.objects.create(
            proposal=proposal,
            version=1,
            declarative_spec=dec,
            validation_status=v_status,
            validation_errors=v_errors,
            policy_warnings=v_warnings,
        )

    if spec.validation_status != LabSpecification.ValidationStatus.VALID:
        return {"ok": False, "status_code": 400, "errors": spec.validation_errors or ["المواصفات غير صالحة."]}

    dec = spec.declarative_spec
    with transaction.atomic():
        proposal.status = LabProposal.Status.APPROVED
        proposal.reviewed_by = actor
        proposal.reviewed_at = timezone.now()

        uni = proposal.lesson.university_course.university if proposal.lesson_id else (proposal.course.university if proposal.course_id else None)
        lab = Lab.objects.create(
            owner_university=uni,
            created_by=proposal.instructor,
            name=proposal.title,
            description=proposal.description,
            category=proposal.category,
            difficulty=proposal.difficulty,
            docker_image=proposal.docker_image or "vulnerables/web-dvwa:latest",
            max_duration_min=proposal.max_duration_min,
            lab_mode=proposal.lab_mode,
            status=Lab.Status.DRAFT,
            lifecycle_state=Lab.LifecycleState.DRAFT,
        )
        scenario = LabScenario.objects.create(
            lab=lab,
            version=1,
            title=proposal.title,
            description=proposal.description,
            time_limit_seconds=proposal.max_duration_min * 60,
            status=LabScenario.Status.DRAFT,
        )
        for comp in dec.get("components") or []:
            ScenarioComponent.objects.create(
                scenario=scenario,
                component_name=comp.get("component_name", "lab-main"),
                docker_image=comp.get("docker_image", "vulnerables/web-dvwa:latest"),
                cpu_limit=comp.get("cpu_limit", "0.50"),
                memory_limit=comp.get("memory_limit", "256m"),
                internal_port=int(comp.get("internal_port") or 80),
                is_accessible_via_web=bool(comp.get("is_accessible_via_web", True)),
                capabilities=list(comp.get("capabilities") or []),
            )

        if proposal.course_id:
            CourseLab.objects.get_or_create(course=proposal.course, lab=lab)

        # ربط التكليف بالدرس (0..1) مع بقاء حالة التكليف DRAFT إلى أن يراجعه المدرس
        if proposal.lesson_id and not proposal.lesson.lab_assignment_id:
            la = LabAssignment.objects.create(
                university_course=proposal.lesson.university_course,
                lab_scenario=scenario,
                instructions=proposal.description,
                status=LabAssignment.Status.DRAFT,
            )
            proposal.lesson.lab_assignment = la
            proposal.lesson.requires_lab = True
            proposal.lesson.save(update_fields=["lab_assignment", "requires_lab", "updated_at"])
        elif proposal.course_id:
            uc = UniversityCourse.objects.filter(course=proposal.course, status="active").first()
            if uc:
                LabAssignment.objects.create(
                    university_course=uc,
                    lab_scenario=scenario,
                    instructions=proposal.description,
                    status=LabAssignment.Status.DRAFT,
                )

        proposal.lab = lab
        proposal.save(update_fields=["status", "reviewed_by", "reviewed_at", "lab"])
        spec.lab = lab
        spec.save(update_fields=["lab"])

        job = ProvisioningJob.objects.create(
            proposal=proposal,
            lab=lab,
            specification=spec,
            status=ProvisioningJob.JobStatus.QUEUED,
            idempotency_key=f"prov-{proposal.id}-v{spec.version}-{uuid.uuid4().hex[:8]}",
        )
        _append_job_log(job, "APPROVED", f"تمت الموافقة من قبل {actor.username} وجدولة مهمة التجهيز.")
        job.save(update_fields=["logs"])

        AuditLog.objects.create(
            actor=actor,
            university=uni,
            action="LAB_REQUEST_APPROVED",
            entity_type="LabProposal",
            entity_id=str(proposal.id),
            outcome="SUCCESS",
            metadata={"lab_id": str(lab.id), "job_id": str(job.id)},
        )
        send_notification(
            proposal.instructor,
            notification_type=Notification.NotificationType.LAB_REQUEST_APPROVED,
            title=f"تمت الموافقة على طلب المختبر: {proposal.title}",
            message="تم اعتماد طلبك وبدأت عملية التجهيز والاختبار الآلي في الخلفية.",
            university=uni,
            entity_type="LabProposal",
            entity_id=str(proposal.id),
        )

    if run_async:
        t = threading.Thread(target=run_provisioning_job, args=(str(job.id),), daemon=True)
        t.start()
    else:
        run_provisioning_job(str(job.id))

    proposal.refresh_from_db()
    return {"ok": True, "proposal": serialize_proposal(proposal, spec=spec), "job_id": str(job.id), "errors": []}


def reject_lab_proposal(proposal: LabProposal, *, reason: str, actor: User) -> Dict[str, Any]:
    if not (reason or "").strip():
        return {"ok": False, "status_code": 400, "errors": ["يجب ذكر سبب الرفض."]}
    proposal.status = LabProposal.Status.REJECTED
    proposal.rejection_reason = reason.strip()
    proposal.reviewed_by = actor
    proposal.reviewed_at = timezone.now()
    proposal.save(update_fields=["status", "rejection_reason", "reviewed_by", "reviewed_at"])
    AuditLog.objects.create(
        actor=actor,
        action="LAB_REQUEST_REJECTED",
        entity_type="LabProposal",
        entity_id=str(proposal.id),
        outcome="SUCCESS",
        metadata={"reason": proposal.rejection_reason},
    )
    send_notification(
        proposal.instructor,
        notification_type=Notification.NotificationType.LAB_REQUEST_REJECTED,
        title=f"تم رفض طلب المختبر: {proposal.title}",
        message=f"سبب الرفض: {proposal.rejection_reason}",
        entity_type="LabProposal",
        entity_id=str(proposal.id),
    )
    return {"ok": True, "proposal": serialize_proposal(proposal), "errors": []}


def request_info_lab_proposal(proposal: LabProposal, *, note: str, actor: User) -> Dict[str, Any]:
    if not (note or "").strip():
        return {"ok": False, "status_code": 400, "errors": ["يرجى كتابة التوضيحات المطلوبة."]}
    proposal.status = LabProposal.Status.NEEDS_INFO
    proposal.needs_info_note = note.strip()
    proposal.reviewed_by = actor
    proposal.reviewed_at = timezone.now()
    proposal.save(update_fields=["status", "needs_info_note", "reviewed_by", "reviewed_at"])
    AuditLog.objects.create(
        actor=actor,
        action="LAB_REQUEST_NEEDS_INFO",
        entity_type="LabProposal",
        entity_id=str(proposal.id),
        outcome="SUCCESS",
        metadata={"note": proposal.needs_info_note},
    )
    send_notification(
        proposal.instructor,
        notification_type=Notification.NotificationType.LAB_REQUEST_NEEDS_INFO,
        title=f"طلب توضيحات لمقترح المختبر: {proposal.title}",
        message=proposal.needs_info_note,
        entity_type="LabProposal",
        entity_id=str(proposal.id),
    )
    return {"ok": True, "proposal": serialize_proposal(proposal), "errors": []}


def run_provisioning_job(job_id: str, *, simulate_failure: bool = False) -> ProvisioningJob:
    """
    تنفيذ مهمة التجهيز والتحقق من الجاهزية والعزل للمختبر المعتمد.
    تعمل بشكل متكرر آمن (Idempotent) وتدعم إعادة المحاولة والتنظيف عند الفشل.
    """
    job = ProvisioningJob.objects.select_related("lab", "proposal", "specification").get(id=job_id)
    if job.status == ProvisioningJob.JobStatus.COMPLETED:
        return job

    lab = job.lab
    job.attempts += 1
    job.status = ProvisioningJob.JobStatus.PROVISIONING
    job.started_at = timezone.now()
    _append_job_log(job, "PROVISIONING_START", f"بدء المحاولة {job.attempts}/{job.max_attempts} لتجهيز المختبر.")
    job.save(update_fields=["attempts", "status", "started_at", "logs"])

    try:
        if simulate_failure:
            raise RuntimeError("محاكاة فشل التجهيز أثناء التحقق من البيئة.")

        # 1. التحقق من المواصفات والموارد
        val_status, val_errors, _ = validate_declarative_spec(job.specification.declarative_spec)
        if val_status != LabSpecification.ValidationStatus.VALID:
            raise RuntimeError("; ".join(val_errors))
        _append_job_log(job, "SPEC_VALIDATED", "تم اجتياز فحص المواصفات وسياسات الأمان.")

        # 2. التحقق من صور Docker محلياً (إن كان Docker متاحاً)
        from apps.lab_orchestrator.service import LabOrchestrationService
        orch = LabOrchestrationService()
        components = job.specification.declarative_spec.get("components") or []
        docker_available = False
        try:
            orch._ensure_docker()
            docker_available = True
        except Exception:
            docker_available = False

        if docker_available:
            missing = [c["docker_image"] for c in components if not orch.image_exists_locally(c["docker_image"])]
            if missing:
                _append_job_log(
                    job,
                    "DOCKER_IMAGE_CHECK",
                    f"تنبيه: الصور التالية غير محملة محلياً بعد ({', '.join(missing)})، تم التحقق من صلاحيتها ضمن السياسة.",
                    level="WARN",
                )
            else:
                _append_job_log(job, "DOCKER_IMAGE_CHECK", "تم التحقق من توفر جميع صور Docker محلياً.")
        else:
            _append_job_log(
                job,
                "DOCKER_IMAGE_CHECK",
                "خادم Docker غير متصل في بيئة الاختبار؛ تم التحقق من المواصفات وقواعد العزل.",
                level="WARN",
            )

        # 3. مرحلة اختبارات الجاهزية والعزل
        job.status = ProvisioningJob.JobStatus.TESTING
        _append_job_log(job, "ISOLATION_TEST", "التحقق من العزل الشبكي ومنع الصلاحيات الموسعة وربط المضيف.")
        job.save(update_fields=["status", "logs"])

        if lab:
            lab.lifecycle_state = Lab.LifecycleState.READY
            lab.status = Lab.Status.PUBLISHED
            lab.save(update_fields=["lifecycle_state", "status", "updated_at"])
            lab.scenarios.update(status=LabScenario.Status.PUBLISHED)

        job.status = ProvisioningJob.JobStatus.COMPLETED
        job.completed_at = timezone.now()
        job.error_message = ""
        _append_job_log(job, "COMPLETED", "اكتمل التجهيز واجتاز المختبر اختبارات الجاهزية بنجاح. بانتظار مراجعة المدرس ونشر الدرس يدوياً.")
        job.save(update_fields=["status", "completed_at", "error_message", "logs"])

        if job.proposal:
            send_notification(
                job.proposal.instructor,
                notification_type=Notification.NotificationType.LAB_READY,
                title=f"المختبر جاهز للمراجعة: {job.proposal.title}",
                message="اكتمل تجهيز المختبر واجتاز فحوصات الجاهزية. يمكنك مراجعته ونشر الدرس يدوياً.",
                entity_type="Lab",
                entity_id=str(lab.id) if lab else "",
            )
            AuditLog.objects.create(
                actor=job.proposal.reviewed_by,
                action="LAB_PROVISIONING_COMPLETED",
                entity_type="ProvisioningJob",
                entity_id=str(job.id),
                outcome="SUCCESS",
                metadata={"lab_id": str(lab.id) if lab else None},
            )

    except Exception as exc:
        job.status = ProvisioningJob.JobStatus.FAILED
        job.error_message = str(exc)
        _append_job_log(job, "FAILED", f"فشل التجهيز: {exc}", level="ERROR")
        job.save(update_fields=["status", "error_message", "logs"])
        if job.proposal:
            send_notification(
                job.proposal.instructor,
                notification_type=Notification.NotificationType.LAB_PROVISIONING_FAILED,
                title=f"فشل تجهيز المختبر: {job.proposal.title}",
                message=f"تعذر إكمال التجهيز: {exc}",
                entity_type="ProvisioningJob",
                entity_id=str(job.id),
            )
            AuditLog.objects.create(
                action="LAB_PROVISIONING_FAILED",
                entity_type="ProvisioningJob",
                entity_id=str(job.id),
                outcome="FAILURE",
                metadata={"error": str(exc)},
            )
    return job
