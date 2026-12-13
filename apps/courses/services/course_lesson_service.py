"""
خدمات إدارة المقررات والدروس والمحتوى المنظم (Block-Based) — VCTPL.
تضمن:
- إسناد المدرس المشرف الواحد النشط لكل مقرر مع حفظ السجل التاريخي ومنع الإسناد عبر الجامعات.
- إنشاء الدروس النظرية والعملية (0..1 مختبر).
- منع نشر الدرس العملي قبل جاهزية المختبر، مع السماح بنشر الدرس النظري دون مختبر.
- عدم إعادة بناء المختبر عند تعديل المحتوى النظري.
"""
import os
from typing import Any, Dict, List, Optional
from django.db import transaction
from django.utils import timezone

from apps.authentication.models import AuditLog, InstructorProfile, User
from apps.authentication.notifications import send_notification
from apps.courses.models import (
    Enrollment,
    InstructorCourse,
    InteractiveContentItem,
    Lesson,
    LessonContentBlock,
    LessonProgress,
    LessonSection,
    UniversityCourse,
)

ALLOWED_LESSON_MEDIA_EXTS = {
    ".png", ".jpg", ".jpeg", ".webp", ".pdf", ".pcap", ".pcapng", ".zip", ".mp4", ".mp3", ".txt", ".md"
}
FORBIDDEN_MEDIA_EXTS = {".js", ".mjs", ".html", ".htm", ".svg", ".exe", ".sh", ".bat", ".php", ".py"}
MAX_LESSON_MEDIA_BYTES = 15 * 1024 * 1024


def validate_lesson_media_file(uploaded_file) -> Optional[str]:
    if not uploaded_file:
        return "لم يتم إرفاق أي ملف."
    size = getattr(uploaded_file, "size", 0) or 0
    if size <= 0:
        return "الملف المرفق فارغ."
    if size > MAX_LESSON_MEDIA_BYTES:
        return "حجم الملف يتجاوز الحد الأقصى المسموح (15 MB)."
    name = (getattr(uploaded_file, "name", "") or "").lower()
    _, ext = os.path.splitext(name)
    if ext in FORBIDDEN_MEDIA_EXTS or ext not in ALLOWED_LESSON_MEDIA_EXTS:
        return f"صيغة الملف ({ext or 'غير معروفة'}) غير مسموحة لأسباب أمنية."
    return None


def assign_instructor_to_course(
    university_course: UniversityCourse,
    instructor_profile: InstructorProfile,
    *,
    assignment_type: str = "LEAD",
    actor: User,
) -> Dict[str, Any]:
    """
    إسناد مدرس إلى مقرر جامعي مع فرض:
    1) انتماء المدرس إلى نفس جامعة المقرر.
    2) مدرس مشرف (LEAD) واحد فقط نشط في الوقت نفسه مع حفظ السجل التاريخي.
    """
    inst_uni_id = instructor_profile.membership.university_id
    if inst_uni_id != university_course.university_id:
        return {
            "ok": False,
            "status_code": 400,
            "errors": ["لا يمكن إسناد مقرر إلى مدرس من جامعة أخرى."],
        }

    if instructor_profile.membership.status != "active":
        return {
            "ok": False,
            "status_code": 400,
            "errors": ["حساب المدرس غير نشط."],
        }

    with transaction.atomic():
        if assignment_type == "LEAD":
            InstructorCourse.objects.filter(
                university_course=university_course,
                assignment_type="LEAD",
                is_active=True,
            ).exclude(instructor_profile=instructor_profile).update(
                is_active=False, ended_at=timezone.now()
            )

        ic, created = InstructorCourse.objects.get_or_create(
            instructor_profile=instructor_profile,
            university_course=university_course,
            defaults={
                "assignment_type": assignment_type,
                "is_active": True,
                "assigned_by": actor,
            },
        )
        if not created:
            ic.assignment_type = assignment_type
            ic.is_active = True
            ic.ended_at = None
            ic.assigned_by = actor
            ic.save()

        AuditLog.objects.create(
            actor=actor,
            university=university_course.university,
            action="COURSE_INSTRUCTOR_ASSIGNED",
            entity_type="InstructorCourse",
            entity_id=str(ic.id),
            outcome="SUCCESS",
            metadata={
                "university_course_id": str(university_course.id),
                "instructor_username": instructor_profile.membership.user.username,
                "assignment_type": assignment_type,
            },
        )

    return {"ok": True, "assignment_id": str(ic.id), "errors": []}


def serialize_lesson(lesson: Lesson, include_content: bool = True) -> Dict[str, Any]:
    lab_info = None
    if lesson.lab_assignment_id:
        la = lesson.lab_assignment
        lab = la.lab_scenario.lab
        lab_info = {
            "assignment_id": str(la.id),
            "lab_id": str(lab.id),
            "lab_name": lab.name,
            "lab_status": lab.status,
            "lifecycle_state": lab.lifecycle_state,
            "lab_mode": lab.lab_mode,
            "scenario_id": str(la.lab_scenario_id),
            "scenario_title": la.lab_scenario.title,
            "assignment_status": la.status,
            "is_ready_for_publish": lab.status == "published" or lab.lifecycle_state in ("ready", "running", "stopped", "published"),
        }

    data: Dict[str, Any] = {
        "id": str(lesson.id),
        "university_course_id": str(lesson.university_course_id),
        "title": lesson.title,
        "description": lesson.description,
        "topic": lesson.topic,
        "objectives": lesson.objectives or [],
        "level": lesson.level,
        "target_skills": lesson.target_skills or [],
        "prerequisites": lesson.prerequisites or [],
        "keywords": lesson.keywords or [],
        "estimated_minutes": lesson.estimated_minutes,
        "references": lesson.references or [],
        "status": lesson.status,
        "order_index": lesson.order_index,
        "requires_lab": lesson.requires_lab,
        "lab": lab_info,
        "published_at": lesson.published_at.isoformat() if lesson.published_at else None,
        "created_at": lesson.created_at.isoformat(),
        "updated_at": lesson.updated_at.isoformat(),
    }

    if include_content:
        sections_data = []
        for sec in lesson.sections.prefetch_related("blocks__interactive_item").all().order_by("order_index", "created_at"):
            blocks_data = []
            for blk in sec.blocks.all().order_by("order_index", "created_at"):
                item_data = None
                if blk.interactive_item_id:
                    it = blk.interactive_item
                    item_data = {
                        "id": str(it.id),
                        "slug": it.slug,
                        "title": it.title,
                        "content_type": it.content_type,
                        "render_mode": it.render_mode,
                        "component_key": it.component_key,
                        "media_url": it.media_url,
                        "payload": it.payload,
                        "approval_status": it.approval_status,
                    }
                blocks_data.append({
                    "id": str(blk.id),
                    "block_type": blk.block_type,
                    "title": blk.title,
                    "content": blk.content or {},
                    "interactive_item_id": str(blk.interactive_item_id) if blk.interactive_item_id else None,
                    "interactive_item": item_data,
                    "order_index": blk.order_index,
                })
            sections_data.append({
                "id": str(sec.id),
                "title": sec.title,
                "order_index": sec.order_index,
                "blocks": blocks_data,
            })
        data["sections"] = sections_data
    return data


def create_lesson(
    university_course: UniversityCourse,
    *,
    payload: Dict[str, Any],
    actor: User,
) -> Dict[str, Any]:
    title = (payload.get("title") or "").strip()
    if not title:
        return {"ok": False, "status_code": 400, "errors": ["عنوان الدرس مطلوب."]}

    next_order = (
        Lesson.objects.filter(university_course=university_course).count() + 1
    )
    with transaction.atomic():
        lesson = Lesson.objects.create(
            university_course=university_course,
            title=title,
            description=(payload.get("description") or "").strip(),
            topic=(payload.get("topic") or "").strip(),
            objectives=payload.get("objectives") or [],
            level=payload.get("level") or "intermediate",
            target_skills=payload.get("target_skills") or [],
            prerequisites=payload.get("prerequisites") or [],
            keywords=payload.get("keywords") or [],
            estimated_minutes=int(payload.get("estimated_minutes") or 30),
            references=payload.get("references") or [],
            requires_lab=bool(payload.get("requires_lab", False)),
            order_index=int(payload.get("order_index") or next_order),
            status=Lesson.Status.DRAFT,
            created_by=actor,
        )
        # إنشاء قسم تمهيدي افتراضي إذا لم تُمرّر أقسام
        initial_sections = payload.get("sections")
        if isinstance(initial_sections, list) and initial_sections:
            _replace_lesson_sections(lesson, initial_sections)
        else:
            LessonSection.objects.create(lesson=lesson, title="المحتوى الرئيسي", order_index=1)

        AuditLog.objects.create(
            actor=actor,
            university=university_course.university,
            action="LESSON_CREATED",
            entity_type="Lesson",
            entity_id=str(lesson.id),
            outcome="SUCCESS",
            metadata={"title": lesson.title, "requires_lab": lesson.requires_lab},
        )

    return {"ok": True, "lesson": serialize_lesson(lesson, include_content=True), "errors": []}


def _replace_lesson_sections(lesson: Lesson, sections_payload: List[Dict[str, Any]]):
    lesson.sections.all().delete()
    for s_idx, sec_data in enumerate(sections_payload, start=1):
        sec = LessonSection.objects.create(
            lesson=lesson,
            title=(sec_data.get("title") or f"القسم {s_idx}").strip(),
            order_index=int(sec_data.get("order_index") or s_idx),
        )
        for b_idx, blk_data in enumerate(sec_data.get("blocks") or [], start=1):
            item = None
            item_id = blk_data.get("interactive_item_id")
            if item_id:
                item = InteractiveContentItem.objects.filter(
                    id=item_id, approval_status=InteractiveContentItem.ApprovalStatus.APPROVED
                ).first()
            LessonContentBlock.objects.create(
                section=sec,
                block_type=blk_data.get("block_type") or LessonContentBlock.BlockType.PARAGRAPH,
                title=(blk_data.get("title") or "").strip(),
                content=blk_data.get("content") or {},
                interactive_item=item,
                order_index=int(blk_data.get("order_index") or b_idx),
            )


def update_lesson(
    lesson: Lesson,
    *,
    payload: Dict[str, Any],
    actor: User,
) -> Dict[str, Any]:
    """تحديث بيانات الدرس أو أقسامه/عناصره. تعديل المحتوى النظري لا يعيد بناء المختبر تلقائياً."""
    if lesson.status == Lesson.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل درس مؤرشف."]}

    with transaction.atomic():
        for field in ("title", "description", "topic", "level"):
            if field in payload and payload[field] is not None:
                setattr(lesson, field, str(payload[field]).strip())
        for list_field in ("objectives", "target_skills", "prerequisites", "keywords", "references"):
            if list_field in payload and isinstance(payload[list_field], list):
                setattr(lesson, list_field, payload[list_field])
        if "estimated_minutes" in payload and payload["estimated_minutes"] is not None:
            lesson.estimated_minutes = max(1, int(payload["estimated_minutes"]))
        if "order_index" in payload and payload["order_index"] is not None:
            lesson.order_index = max(1, int(payload["order_index"]))
        if "requires_lab" in payload:
            lesson.requires_lab = bool(payload["requires_lab"])

        if not lesson.title:
            return {"ok": False, "status_code": 400, "errors": ["عنوان الدرس لا يمكن أن يكون فارغاً."]}

        lesson.save()

        if "sections" in payload and isinstance(payload["sections"], list):
            _replace_lesson_sections(lesson, payload["sections"])

        AuditLog.objects.create(
            actor=actor,
            university=lesson.university_course.university,
            action="LESSON_UPDATED",
            entity_type="Lesson",
            entity_id=str(lesson.id),
            outcome="SUCCESS",
            metadata={"title": lesson.title, "status": lesson.status},
        )

    return {"ok": True, "lesson": serialize_lesson(lesson, include_content=True), "errors": []}


def publish_lesson(lesson: Lesson, *, actor: User) -> Dict[str, Any]:
    """
    نشر الدرس يدوياً بواسطة المدرس:
    - الدرس النظري (requires_lab=False وبدون lab_assignment) ينشر فوراً.
    - الدرس العملي (requires_lab=True أو مرتبط بمختبر) يمنع نشره حتى يكون المختبر جاهزاً ومعتمداً.
    """
    if lesson.status == Lesson.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن نشر درس مؤرشف."]}

    if lesson.requires_lab or lesson.lab_assignment_id:
        if not lesson.lab_assignment_id:
            return {
                "ok": False,
                "status_code": 400,
                "errors": ["هذا الدرس محدد كدرس عملي ويتطلب ربطه بمختبر جاهز قبل النشر."],
            }
        la = lesson.lab_assignment
        lab = la.lab_scenario.lab
        lab_ready = (
            lab.status == "published"
            or lab.lifecycle_state in ("ready", "running", "stopped", "published")
        )
        if not lab_ready:
            return {
                "ok": False,
                "status_code": 400,
                "errors": ["لا يمكن نشر الدرس العملي قبل اكتمال تجهيز المختبر المرتبط وجاهزيته."],
            }
        if la.status != "published":
            la.status = "published"
            la.save(update_fields=["status"])

    with transaction.atomic():
        prev = lesson.status
        lesson.status = Lesson.Status.PUBLISHED
        lesson.published_at = timezone.now()
        lesson.save(update_fields=["status", "published_at", "updated_at"])

        AuditLog.objects.create(
            actor=actor,
            university=lesson.university_course.university,
            action="LESSON_PUBLISHED",
            entity_type="Lesson",
            entity_id=str(lesson.id),
            outcome="SUCCESS",
            metadata={"previous_status": prev, "new_status": lesson.status},
        )

        # إخطار الطلاب المسجلين
        enrollments = Enrollment.objects.filter(
            university_course=lesson.university_course, status="active"
        ).select_related("student_profile__membership__user")
        for enr in enrollments[:200]:
            send_notification(
                enr.student_profile.membership.user,
                notification_type="lesson_published",
                title=f"تم نشر درس جديد: {lesson.title}",
                message=f"أصبح الدرس «{lesson.title}» متاحاً الآن في مقرر {lesson.university_course.course.title}.",
                university=lesson.university_course.university,
                entity_type="Lesson",
                entity_id=str(lesson.id),
            )

    return {"ok": True, "lesson": serialize_lesson(lesson, include_content=True), "errors": []}


def archive_lesson(lesson: Lesson, *, actor: User) -> Dict[str, Any]:
    with transaction.atomic():
        prev = lesson.status
        lesson.status = Lesson.Status.ARCHIVED
        lesson.archived_at = timezone.now()
        lesson.save(update_fields=["status", "archived_at", "updated_at"])
        AuditLog.objects.create(
            actor=actor,
            university=lesson.university_course.university,
            action="LESSON_ARCHIVED",
            entity_type="Lesson",
            entity_id=str(lesson.id),
            outcome="SUCCESS",
            metadata={"previous_status": prev, "new_status": lesson.status},
        )
    return {"ok": True, "lesson": serialize_lesson(lesson, include_content=False), "errors": []}


def mark_lesson_completed(enrollment: Enrollment, lesson: Lesson, completed: bool = True) -> Dict[str, Any]:
    prog, _ = LessonProgress.objects.get_or_create(enrollment=enrollment, lesson=lesson)
    prog.completed = completed
    prog.completed_at = timezone.now() if completed else None
    prog.save(update_fields=["completed", "completed_at", "updated_at"])
    return {"ok": True, "lesson_id": str(lesson.id), "completed": prog.completed}
