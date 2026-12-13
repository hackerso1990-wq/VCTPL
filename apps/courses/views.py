import os
import uuid
from django.db import models
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie, csrf_exempt
from django.views.decorators.http import require_http_methods

import json
from apps.authentication.models import StudentProfile, User, InstructorProfile
from apps.lab_orchestrator.models import LabAssignment, Lab, LabSession, LabScenario
from .models import (
    Course,
    CourseLab,
    LabProposal,
    Enrollment,
    UniversityCourse,
    InstructorCourse,
    Activity,
    ActivityAssignment,
    ActivityAttempt,
    StudentProgress,
    PlatformRequest,
)


def _error(message, status=400):
    return JsonResponse({"ok": False, "error": message}, status=status)


@require_http_methods(["GET"])
def student_enrollments(request):
    """عرض تسجيلات الطالب الأكاديمية مع عزل تام عن الطلاب الآخرين."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    enrollments = (
        Enrollment.objects.filter(
            student_profile__membership__user=request.user
        )
        .select_related(
            "university_course__course",
            "university_course__university",
            "student_profile"
        )
        .order_by("-enrolled_at")
    )

    data = [
        {
            "id": str(e.id),
            "status": e.status,
            "enrolled_at": e.enrolled_at.isoformat() if e.enrolled_at else None,
            "university_course": {
                "id": str(e.university_course.id),
                "academic_year": e.university_course.academic_year,
                "term": e.university_course.term,
                "section_code": e.university_course.section_code,
                "status": e.university_course.status,
                "university": {
                    "id": str(e.university_course.university.id),
                    "code": e.university_course.university.code,
                    "name": e.university_course.university.name,
                },
                "course": {
                    "id": str(e.university_course.course.id),
                    "code": e.university_course.course.code,
                    "title": e.university_course.course.title,
                    "description": e.university_course.course.description,
                },
            },
        }
        for e in enrollments
    ]

    return JsonResponse({"ok": True, "enrollments": data})


@require_http_methods(["GET"])
def student_courses(request):
    """عرض المقررات والشعب الأكاديمية النشطة التي ينتمي إليها الطالب."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    active_enrollments = (
        Enrollment.objects.filter(
            student_profile__membership__user=request.user,
            status="active",
        )
        .select_related("university_course__course", "university_course__university")
        .order_by("university_course__course__code")
    )

    courses = []
    seen = set()
    for e in active_enrollments:
        uc = e.university_course
        if uc.id not in seen:
            seen.add(uc.id)
            courses.append({
                "university_course_id": str(uc.id),
                "course_id": str(uc.course.id),
                "enrollment_id": str(e.id),
                "code": uc.course.code,
                "title": uc.course.title,
                "description": uc.course.description,
                "level": uc.course.level or "المستوى الرابع",
                "credit_hours": uc.course.credit_hours or 3,
                "section_code": uc.section_code,
                "academic_year": uc.academic_year,
                "term": uc.term,
                "university_code": uc.university.code,
                "university_name": uc.university.name,
            })

    return JsonResponse({"ok": True, "courses": courses})


@require_http_methods(["GET"])
def instructor_courses(request):
    """عرض المقررات والشعب الأكاديمية النشطة المسندة لعضو هيئة التدريس الحالي."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    instructor_profile = (
        InstructorProfile.objects.filter(
            membership__user=request.user,
            membership__status="active",
        )
        .select_related("membership__university", "membership__user")
        .first()
    )

    if not instructor_profile and not request.user.is_staff:
        return _error("لا تملك ملف عضو هيئة تدريس نشط.", 403)

    assigned_qs = InstructorCourse.objects.filter(is_active=True)
    if instructor_profile:
        assigned_qs = assigned_qs.filter(instructor_profile=instructor_profile)

    assigned_courses = (
        assigned_qs
        .select_related(
            "university_course__course",
            "university_course__university",
        )
        .order_by("university_course__course__code")
    )

    courses = []
    seen = set()
    for ic in assigned_courses:
        uc = ic.university_course
        if uc.id not in seen:
            seen.add(uc.id)
            enrolled_count = uc.enrolled_students.filter(status="active").count()
            labs_count = uc.course.course_labs.count()
            courses.append({
                "id": str(uc.id),
                "university_course_id": str(uc.id),
                "course_id": str(uc.course.id),
                "code": uc.course.code,
                "title": uc.course.title,
                "description": uc.course.description or "",
                "level": uc.course.level or "المستوى الرابع",
                "credit_hours": uc.course.credit_hours or 3,
                "section_code": uc.section_code,
                "academic_year": uc.academic_year,
                "term": uc.term,
                "status": uc.status,
                "assignment_type": ic.assignment_type,
                "students_count": enrolled_count,
                "labs_count": labs_count,
                "university_code": uc.university.code,
                "university_name": uc.university.name,
            })

    return JsonResponse({"ok": True, "courses": courses})


def _resolve_instructor_course(request, course_identifier):
    """
    التحقق من صلاحيات عضو هيئة التدريس واسترجاع الشعبة الأكاديمية والمقرر المسندين إليه.
    """
    if not request.user.is_authenticated:
        return None, None, None, _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    instructor_profile = (
        InstructorProfile.objects.filter(
            membership__user=request.user,
            membership__status="active",
        )
        .select_related("membership__university", "membership__user")
        .first()
    )

    if not instructor_profile and not request.user.is_staff:
        return None, None, None, _error("لا تملك ملف عضو هيئة تدريس نشط.", 403)

    target_uuid = None
    try:
        target_uuid = uuid.UUID(str(course_identifier))
    except (ValueError, TypeError):
        target_uuid = None

    assigned_qs = InstructorCourse.objects.filter(is_active=True)
    if instructor_profile:
        assigned_qs = assigned_qs.filter(instructor_profile=instructor_profile)

    assigned_qs = assigned_qs.select_related(
        "university_course__course",
        "university_course__university",
    )

    if target_uuid:
        ic_record = assigned_qs.filter(
            models.Q(university_course_id=target_uuid) |
            models.Q(university_course__course_id=target_uuid)
        ).first()
    else:
        ic_record = assigned_qs.filter(
            university_course__course__code__iexact=course_identifier
        ).first()

    if not ic_record:
        if target_uuid:
            exists = UniversityCourse.objects.filter(pk=target_uuid).exists() or Course.objects.filter(pk=target_uuid).exists()
        else:
            exists = Course.objects.filter(code__iexact=course_identifier).exists()
        if exists:
            return None, None, None, _error("غير مصرح لك بالوصول: هذا المقرر الأكاديمي غير مسند إليك.", 403)
        return None, None, None, _error("المقرر الأكاديمي المطلوب غير موجود.", 404)

    uc = ic_record.university_course
    course_obj = uc.course
    return uc, course_obj, ic_record, None


@require_http_methods(["GET"])
def instructor_course_detail(request, course_identifier):
    """
    عرض تفاصيل مقرر أكاديمي محدد ومؤشراته ومعامله وطلابه لعضو هيئة التدريس المسند إليه المقرر.
    """
    uc, course_obj, ic_record, err = _resolve_instructor_course(request, course_identifier)
    if err:
        return err

    enrolled_students = (
        Enrollment.objects.filter(university_course=uc, status="active")
        .select_related("student_profile__membership__user")
        .order_by("student_profile__membership__user__first_name")
    )
    enrollment_list = list(enrolled_students)
    enrollment_ids = [e.id for e in enrollment_list]

    # جلب بيانات التقدم الفعلية للطلاب في هذه الشعبة
    progress_by_enrollment = {
        p.enrollment_id: p
        for p in StudentProgress.objects.filter(enrollment_id__in=enrollment_ids)
    }

    # جلب جلسات المعامل الفعلية لهذه الشعبة
    course_sessions = list(
        LabSession.objects.filter(enrollment__university_course=uc)
        .select_related(
            "enrollment__student_profile__membership__user",
            "lab_scenario__lab",
            "lab_assignment",
        )
        .order_by("-created_at")
    )

    sessions_by_enrollment = {}
    sessions_by_lab = {}
    active_statuses = {
        LabSession.LifecycleStatus.REQUESTED,
        LabSession.LifecycleStatus.QUEUED,
        LabSession.LifecycleStatus.PROVISIONING,
        LabSession.LifecycleStatus.RUNNING,
    }
    for s in course_sessions:
        s_list = sessions_by_enrollment.setdefault(s.enrollment_id, [])
        s_list.append(s)
        if s.lab_scenario and s.lab_scenario.lab_id:
            l_list = sessions_by_lab.setdefault(s.lab_scenario.lab_id, [])
            l_list.append(s)

    students_list = []
    for e in enrollment_list:
        prog = progress_by_enrollment.get(e.id)
        stu_sessions = sessions_by_enrollment.get(e.id, [])
        active_cnt = sum(1 for s in stu_sessions if s.status in active_statuses)
        last_session = stu_sessions[0] if stu_sessions else None
        last_activity_at = None
        if last_session:
            ts = last_session.started_at or last_session.created_at
            last_activity_at = ts.isoformat() if ts else None

        students_list.append({
            "id": str(e.student_profile.id),
            "enrollment_id": str(e.id),
            "user_id": str(e.student_profile.membership.user.id),
            "username": e.student_profile.membership.user.username,
            "name": e.student_profile.membership.user.get_full_name() or e.student_profile.membership.user.username,
            "email": e.student_profile.membership.user.email,
            "student_number": e.student_profile.student_number,
            "department": e.student_profile.department,
            "academic_level": e.student_profile.academic_level,
            "status": e.status,
            "enrolled_at": e.enrolled_at.isoformat() if e.enrolled_at else None,
            "sessions_count": len(stu_sessions),
            "active_sessions_count": active_cnt,
            "last_activity_at": last_activity_at,
            "progress": {
                "completion_percentage": float(prog.completion_percentage),
                "labs_completed": prog.labs_completed,
                "activities_completed": prog.activities_completed,
                "exams_completed": prog.exams_completed,
                "calculated_at": prog.calculated_at.isoformat() if prog.calculated_at else None,
            } if prog else None,
        })

    # جلب تكليفات المختبرات للشعبة لتحديد حالة الإتاحة المحلية (متاح للطلاب أم معلق)
    lab_assignments = list(
        LabAssignment.objects.filter(university_course=uc)
        .select_related("lab_scenario__lab")
        .order_by("-created_at")
    )
    lab_assignments_by_lab = {}
    for la in lab_assignments:
        if la.lab_scenario and la.lab_scenario.lab_id:
            lab_assignments_by_lab[la.lab_scenario.lab_id] = la

    course_labs = (
        CourseLab.objects.filter(course=course_obj)
        .select_related("lab")
        .order_by("order_index")
    )
    syllabus = COURSE_ACADEMIC_SYLLABUS.get(course_obj.code.upper(), {})
    labs_list = []
    total_enrolled = len(enrollment_list)

    for cl in course_labs:
        lab_sessions = sessions_by_lab.get(cl.lab.id, [])
        la = lab_assignments_by_lab.get(cl.lab.id)

        # حالة الإتاحة داخل شعبة المقرر
        if la:
            course_status = la.status  # 'published' أو 'closed' أو 'draft'
        else:
            course_status = "published" if cl.lab.status == "published" else "closed"

        started_students = {s.enrollment_id for s in lab_sessions}
        completed_students = {
            eid for eid in started_students
            if progress_by_enrollment.get(eid) and progress_by_enrollment[eid].labs_completed > 0
        }
        completion_rate = (
            round((len(completed_students) / total_enrolled) * 100, 1)
            if total_enrolled > 0
            else 0.0
        )

        last_sess = lab_sessions[0] if lab_sessions else None
        last_activity_at = None
        if last_sess:
            ts = last_sess.started_at or last_sess.created_at
            last_activity_at = ts.isoformat() if ts else None

        labs_list.append({
            "course_lab_id": str(cl.id),
            "lab_id": str(cl.lab.id),
            "name": cl.lab.name,
            "title": cl.lab.name,
            "description": cl.lab.description or "",
            "category": cl.lab.category,
            "difficulty": cl.lab.difficulty,
            "order_index": cl.order_index,
            "is_mandatory": cl.is_mandatory,
            "max_duration_min": cl.lab.max_duration_min,
            "memory_limit_mb": cl.lab.memory_limit_mb,
            "cpu_limit": float(cl.lab.cpu_limit) if cl.lab.cpu_limit else None,
            "docker_image": cl.lab.docker_image,
            "central_status": cl.lab.status,
            "status": cl.lab.status,  # للتوافق مع الواجهات القائمة
            "course_status": course_status,
            "is_available_to_students": (course_status == "published"),
            "assignment_id": str(la.id) if la else None,
            "visibility": getattr(cl.lab, "visibility", "university"),
            "sessions_count": len(lab_sessions),
            "active_sessions_count": sum(1 for s in lab_sessions if s.status in active_statuses),
            "students_started_count": len(started_students),
            "students_completed_count": len(completed_students),
            "completion_rate": completion_rate,
            "last_activity_at": last_activity_at,
        })

    # جلب مقترحات المعامل المرتبطة بهذا المقرر
    proposals_qs = LabProposal.objects.filter(course=course_obj).select_related("instructor", "reviewed_by").order_by("-proposed_at")
    if request.user.is_authenticated and not (request.user.is_staff or request.user.is_superuser):
        proposals_qs = proposals_qs.filter(instructor=request.user)
    proposals_list = [
        {
            "id": str(p.id),
            "title": p.title,
            "description": p.description,
            "category": p.category,
            "difficulty": p.difficulty,
            "max_duration_min": p.max_duration_min,
            "status": p.status,
            "rejection_reason": p.rejection_reason or "",
            "proposed_at": p.proposed_at.isoformat() if p.proposed_at else None,
            "reviewed_at": p.reviewed_at.isoformat() if p.reviewed_at else None,
        }
        for p in proposals_qs
    ]

    activity_assignments = list(
        ActivityAssignment.objects.filter(university_course=uc)
        .select_related("activity")
        .order_by("-created_at")
    )
    attempts_qs = list(
        ActivityAttempt.objects.filter(activity_assignment__university_course=uc)
    )
    attempts_by_aa = {}
    for att in attempts_qs:
        attempts_by_aa.setdefault(att.activity_assignment_id, []).append(att)

    sessions_by_la = {}
    for s in course_sessions:
        sessions_by_la.setdefault(s.lab_assignment_id, []).append(s)

    activities_list = []
    for la in lab_assignments:
        la_sessions = sessions_by_la.get(la.id, [])
        distinct_students = len({s.enrollment_id for s in la_sessions})
        activities_list.append({
            "id": str(la.id),
            "kind": "lab_assignment",
            "title": la.lab_scenario.title if la.lab_scenario else "تكليف معمل",
            "description": la.instructions or "",
            "activity_type": "تكليف معمل عملي",
            "lab_name": la.lab_scenario.lab.name if (la.lab_scenario and la.lab_scenario.lab) else None,
            "status": la.status,
            "available_from": la.available_from.isoformat() if la.available_from else None,
            "due_at": la.due_at.isoformat() if la.due_at else None,
            "max_score": float(la.max_score) if la.max_score is not None else None,
            "submissions_count": distinct_students,
            "attempts_count": len(la_sessions),
            "created_at": la.created_at.isoformat() if la.created_at else None,
        })

    for aa in activity_assignments:
        aa_attempts = attempts_by_aa.get(aa.id, [])
        distinct_students = len({a.enrollment_id for a in aa_attempts})
        activities_list.append({
            "id": str(aa.id),
            "kind": "activity_assignment",
            "title": aa.activity.title if aa.activity else "نشاط",
            "description": aa.activity.description if aa.activity else "",
            "activity_type": aa.activity.activity_type if aa.activity else "نشاط",
            "lab_name": None,
            "status": aa.status,
            "available_from": aa.available_from.isoformat() if aa.available_from else None,
            "due_at": aa.due_at.isoformat() if aa.due_at else None,
            "max_score": float(aa.activity.max_score) if (aa.activity and aa.activity.max_score is not None) else None,
            "submissions_count": distinct_students,
            "attempts_count": len(aa_attempts),
            "created_at": aa.created_at.isoformat() if aa.created_at else None,
        })

    # ملخص التقدم الحقيقي للشعبة
    progress_records = list(progress_by_enrollment.values())
    avg_completion = None
    if progress_records:
        avg_completion = round(
            sum(float(p.completion_percentage) for p in progress_records) / len(progress_records),
            1,
        )

    recent_sessions = [
        {
            "id": str(s.id),
            "student_id": str(s.enrollment.student_profile_id),
            "student_name": s.enrollment.student_profile.membership.user.get_full_name()
            or s.enrollment.student_profile.membership.user.username,
            "student_username": s.enrollment.student_profile.membership.user.username,
            "lab_id": str(s.lab_scenario.lab_id) if s.lab_scenario else None,
            "lab_name": s.lab_scenario.lab.name if (s.lab_scenario and s.lab_scenario.lab) else "معمل",
            "scenario_title": s.lab_scenario.title if s.lab_scenario else "",
            "status": s.status,
            "started_at": s.started_at.isoformat() if s.started_at else None,
            "expires_at": s.expires_at.isoformat() if s.expires_at else None,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        }
        for s in course_sessions[:25]
    ]

    progress_summary = {
        "total_sessions_count": len(course_sessions),
        "active_sessions_count": sum(1 for s in course_sessions if s.status in active_statuses),
        "students_with_progress_count": len(progress_records),
        "avg_completion_percentage": avg_completion,
        "completed_labs_total": sum(p.labs_completed for p in progress_records) if progress_records else 0,
    }

    course_data = {
        "id": str(uc.id),
        "university_course_id": str(uc.id),
        "course_id": str(course_obj.id),
        "code": course_obj.code,
        "title": course_obj.title,
        "description": course_obj.description or "",
        "level": course_obj.level or "المستوى الرابع",
        "credit_hours": course_obj.credit_hours or 3,
        "section_code": uc.section_code,
        "academic_year": uc.academic_year,
        "term": uc.term,
        "status": uc.status,
        "assignment_type": ic_record.assignment_type,
        "educational_objectives": syllabus.get("educational_objectives", []),
        "university": {
            "id": str(uc.university.id),
            "code": uc.university.code,
            "name": uc.university.name,
        },
    }

    return JsonResponse({
        "ok": True,
        "course": course_data,
        "students_count": len(students_list),
        "labs_count": len(labs_list),
        "proposals_count": len(proposals_list),
        "activities_count": len(activities_list),
        "students": students_list,
        "labs": labs_list,
        "proposals": proposals_list,
        "activities": activities_list,
        "progress_summary": progress_summary,
        "recent_sessions": recent_sessions,
    })


@require_http_methods(["GET"])
def instructor_course_labs_library_api(request, course_identifier):
    """
    استعراض بنك المعامل المركزي لاستكشاف المعامل المعتمدة والمنشورة في المنصة
    مع بيان ما إذا كان المعمل مضافاً مسبقاً للمقرر الحالي أم لا.
    """
    uc, course_obj, ic_record, err = _resolve_instructor_course(request, course_identifier)
    if err:
        return err

    search = request.GET.get("search", "").strip()
    category = request.GET.get("category", "").strip().lower()
    difficulty = request.GET.get("difficulty", "").strip().lower()

    # المعامل المعتمدة والمنشورة فقط
    qs = Lab.objects.filter(status="published")

    if search:
        qs = qs.filter(
            models.Q(name__icontains=search) |
            models.Q(description__icontains=search)
        )

    if category and category != "all":
        qs = qs.filter(category__iexact=category)

    if difficulty and difficulty != "all":
        qs = qs.filter(difficulty__iexact=difficulty)

    assigned_lab_ids = set(
        CourseLab.objects.filter(course=course_obj).values_list("lab_id", flat=True)
    )

    qs = qs.order_by("name")

    labs_data = []
    for lab in qs:
        labs_data.append({
            "id": str(lab.id),
            "name": lab.name,
            "description": lab.description or "",
            "category": lab.category,
            "difficulty": lab.difficulty,
            "docker_image": lab.docker_image,
            "max_duration_min": lab.max_duration_min,
            "memory_limit_mb": lab.memory_limit_mb,
            "cpu_limit": float(lab.cpu_limit) if lab.cpu_limit else None,
            "visibility": getattr(lab, "visibility", "university"),
            "status": lab.status,
            "scenarios_count": lab.scenarios.count(),
            "is_assigned": lab.id in assigned_lab_ids,
            "created_at": lab.created_at.isoformat() if lab.created_at else None,
        })

    return JsonResponse({
        "ok": True,
        "labs": labs_data,
        "total": len(labs_data),
    })


@csrf_exempt
@require_http_methods(["POST"])
def instructor_course_add_lab_api(request, course_identifier):
    """
    إضافة معمل معتمد من بنك المعامل المركزي إلى المقرر الأكاديمي الحالي.
    يقوم بإنشاء رابط المقرر بالمعمل CourseLab وتكليف الشعبة LabAssignment بحالة منشور.
    """
    uc, course_obj, ic_record, err = _resolve_instructor_course(request, course_identifier)
    if err:
        return err

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        return _error("بيانات الطلب غير صالحة (JSON غير سليم).", 400)

    lab_id_raw = data.get("lab_id")
    if not lab_id_raw:
        return _error("معرّف المعمل (lab_id) مطلوب.", 400)

    try:
        lab_id = uuid.UUID(str(lab_id_raw))
    except (ValueError, TypeError):
        return _error("معرّف المعمل غير صالح.", 400)

    lab = Lab.objects.filter(pk=lab_id).first()
    if not lab:
        return _error("المعمل المطلوب غير موجود في بنك المعامل.", 404)

    if lab.status != "published":
        return _error("لا يمكن إضافة هذا المعمل لأنه غير منشور أو غير معتمد في بنك المعامل المركزي.", 400)

    if CourseLab.objects.filter(course=course_obj, lab=lab).exists():
        return _error("المعمل مضاف بالفعل لهذا المقرر الأكاديمي.", 400)

    is_mandatory = bool(data.get("is_mandatory", False))
    order_index = data.get("order_index")
    if not order_index or not isinstance(order_index, int) or order_index <= 0:
        max_order = (
            CourseLab.objects.filter(course=course_obj)
            .aggregate(m=models.Max("order_index"))["m"]
            or 0
        )
        order_index = max_order + 1

    cl = CourseLab.objects.create(
        course=course_obj,
        lab=lab,
        order_index=order_index,
        is_mandatory=is_mandatory,
    )

    scenario = lab.scenarios.filter(status=LabScenario.Status.PUBLISHED).first() or lab.scenarios.first()
    if not scenario:
        scenario = LabScenario.objects.create(
            lab=lab,
            version=1,
            title=lab.name,
            description=lab.description or "",
            time_limit_seconds=(lab.max_duration_min or 120) * 60,
            status=LabScenario.Status.PUBLISHED,
        )

    assignment, _ = LabAssignment.objects.get_or_create(
        university_course=uc,
        lab_scenario=scenario,
        defaults={
            "instructions": f"معمل تطبيقي لمقرر {course_obj.title}",
            "status": LabAssignment.Status.PUBLISHED,
            "max_score": 10.0,
        },
    )
    if assignment.status != LabAssignment.Status.PUBLISHED:
        assignment.status = LabAssignment.Status.PUBLISHED
        assignment.save()

    return JsonResponse({
        "ok": True,
        "message": f"تمت إضافة معمل '{lab.name}' إلى المقرر بنجاح وهو الآن متاح للطلاب.",
        "course_lab_id": str(cl.id),
        "lab_id": str(lab.id),
        "order_index": cl.order_index,
        "is_mandatory": cl.is_mandatory,
        "course_status": "published",
    })


@csrf_exempt
@require_http_methods(["POST"])
def instructor_course_lab_status_api(request, course_identifier):
    """
    تغيير حالة إتاحة المعمل للطلاب داخل شعبة المقرر (تفعيل 'published' أو تعليق 'closed').
    ملاحظة هامة: هذا الإجراء يؤثر فقط على الشعبة الأكاديمية ولا يعدل المعمل المركزي إطلاقاً.
    """
    uc, course_obj, ic_record, err = _resolve_instructor_course(request, course_identifier)
    if err:
        return err

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        return _error("بيانات الطلب غير صالحة (JSON غير سليم).", 400)

    lab_id_raw = data.get("lab_id")
    raw_status = (data.get("status") or "").strip().lower()

    if not lab_id_raw:
        return _error("معرّف المعمل (lab_id) مطلوب.", 400)

    try:
        lab_id = uuid.UUID(str(lab_id_raw))
    except (ValueError, TypeError):
        return _error("معرّف المعمل غير صالح.", 400)

    status_map = {
        "published": LabAssignment.Status.PUBLISHED,
        "active": LabAssignment.Status.PUBLISHED,
        "closed": LabAssignment.Status.CLOSED,
        "suspended": LabAssignment.Status.CLOSED,
    }
    target_status = status_map.get(raw_status)
    if not target_status:
        return _error("حالة إتاحة غير صالحة. الحالات المقبولة: published (متاح) أو closed (معلق).", 400)

    lab = Lab.objects.filter(pk=lab_id).first()
    if not lab:
        return _error("المعمل المطلوب غير موجود.", 404)

    if not CourseLab.objects.filter(course=course_obj, lab=lab).exists():
        return _error("المعمل غير مرتبط بهذا المقرر الأكاديمي.", 400)

    assignments = list(LabAssignment.objects.filter(university_course=uc, lab_scenario__lab=lab))
    if assignments:
        for a in assignments:
            a.status = target_status
            a.save()
    else:
        scenario = lab.scenarios.filter(status=LabScenario.Status.PUBLISHED).first() or lab.scenarios.first()
        if not scenario:
            scenario = LabScenario.objects.create(
                lab=lab,
                version=1,
                title=lab.name,
                description=lab.description or "",
                time_limit_seconds=(lab.max_duration_min or 120) * 60,
                status=LabScenario.Status.PUBLISHED,
            )
        LabAssignment.objects.create(
            university_course=uc,
            lab_scenario=scenario,
            instructions=f"معمل تطبيقي لمقرر {course_obj.title}",
            status=target_status,
            max_score=10.0,
        )

    action_label = "تفعيل وإتاحة المعمل للطلاب" if target_status == LabAssignment.Status.PUBLISHED else "تعليق إتاحة المعمل للطلاب"
    return JsonResponse({
        "ok": True,
        "message": f"تم {action_label} بنجاح داخل شعبة المقرر.",
        "lab_id": str(lab.id),
        "course_status": target_status,
        "is_available_to_students": (target_status == LabAssignment.Status.PUBLISHED),
    })


@csrf_exempt
@require_http_methods(["POST"])
def instructor_course_labs_bulk_api(request, course_identifier):
    """
    تنفيذ إجراءات جماعية على معامل المقرر المحددة:
    1. تفعيل (activate): نشر المعامل للطلاب في الشعبة.
    2. تعليق (suspend): تعليق إتاحة المعامل في الشعبة.
    3. طلب إزالة (request_removal): إنشاء طلب إداري PlatformRequest لإدارة المنصة لحذف المعامل دون التعديل المباشر.
    """
    uc, course_obj, ic_record, err = _resolve_instructor_course(request, course_identifier)
    if err:
        return err

    try:
        data = json.loads(request.body.decode("utf-8")) if request.body else {}
    except Exception:
        return _error("بيانات الطلب غير صالحة (JSON غير سليم).", 400)

    lab_ids_raw = data.get("lab_ids", [])
    action = (data.get("action") or "").strip().lower()
    reason = (data.get("reason") or "").strip()

    if not isinstance(lab_ids_raw, list) or len(lab_ids_raw) == 0:
        return _error("يجب تحديد قائمة واحدة على الأقل من المعامل لتطبيق الإجراء الجماعي.", 400)

    valid_actions = ["activate", "suspend", "request_removal"]
    if action not in valid_actions:
        return _error(f"إجراء جماعي غير صالح. الإجراءات المتاحة: {', '.join(valid_actions)}.", 400)

    valid_lab_uuids = []
    for raw in lab_ids_raw:
        try:
            valid_lab_uuids.append(uuid.UUID(str(raw)))
        except (ValueError, TypeError):
            continue

    if not valid_lab_uuids:
        return _error("لم يتم العثور على معرّفات معامل صالحة في القائمة.", 400)

    target_labs = list(
        Lab.objects.filter(
            pk__in=valid_lab_uuids,
            courselab__course=course_obj,
        ).distinct()
    )

    if not target_labs:
        return _error("لا توجد معامل مطابقة مرتبطة بهذا المقرر الأكاديمي.", 400)

    if action in ["activate", "suspend"]:
        target_status = LabAssignment.Status.PUBLISHED if action == "activate" else LabAssignment.Status.CLOSED
        affected = 0
        for lab in target_labs:
            assignments = list(LabAssignment.objects.filter(university_course=uc, lab_scenario__lab=lab))
            if assignments:
                for a in assignments:
                    a.status = target_status
                    a.save()
            else:
                scenario = lab.scenarios.filter(status=LabScenario.Status.PUBLISHED).first() or lab.scenarios.first()
                if not scenario:
                    scenario = LabScenario.objects.create(
                        lab=lab,
                        version=1,
                        title=lab.name,
                        description=lab.description or "",
                        time_limit_seconds=(lab.max_duration_min or 120) * 60,
                        status=LabScenario.Status.PUBLISHED,
                    )
                LabAssignment.objects.create(
                    university_course=uc,
                    lab_scenario=scenario,
                    instructions=f"معمل تطبيقي لمقرر {course_obj.title}",
                    status=target_status,
                    max_score=10.0,
                )
            affected += 1

        action_text = "تفعيل وإتاحة" if action == "activate" else "تعليق إتاحة"
        return JsonResponse({
            "ok": True,
            "action": action,
            "affected_count": affected,
            "message": f"تم {action_text} {affected} من المعامل بنجاح داخل شعبة المقرر.",
        })

    elif action == "request_removal":
        lab_names = "، ".join([l.name for l in target_labs])
        desc_parts = [
            f"طلب إزالة المعامل التالية من مقرر {course_obj.code} ({course_obj.title}):",
            f"المعامل: {lab_names}",
            f"عدد المعامل: {len(target_labs)}",
        ]
        if reason:
            desc_parts.append(f"مبررات الأستاذ: {reason}")

        req = PlatformRequest.objects.create(
            requester=request.user,
            university=uc.university,
            request_type="LAB_REMOVAL",
            subject=f"طلب إزالة {len(target_labs)} معامل من مقرر {course_obj.code}",
            description="\n".join(desc_parts),
            status="OPEN",
        )

        return JsonResponse({
            "ok": True,
            "action": action,
            "request_id": str(req.id),
            "affected_count": len(target_labs),
            "message": f"تم إنشاء وإرسال طلب إداري رسمي (#REQ-{str(req.id)[:8]}) لإدارة المنصة لإزالة {len(target_labs)} معامل من المقرر الأكاديمي بنجاح.",
        })


COURSE_ACADEMIC_SYLLABUS = {
    "CSEC101": {
        "educational_objectives": [
            "استيعاب فلسفة ومنطق ثغرات طبقة الويب العشر الكبرى (OWASP Top 10).",
            "تنفيذ وتوثيق عمليات فحص حقن SQL وتجاوز المصادقة بطرق يدوية وآلية.",
            "تطبيق آليات الدفاع في العمق وتطهير المدخلات والمعاملات المجهزة (Parameterized Queries).",
            "فحص وتأمين ترويسات أمان HTTP وجلسات المستخدمين ضد هجمات XSS وCSRF.",
        ],
        "learning_outcomes": [
            "القدرة على تقييم وتصنيف المخاطر الأمنية في تطبيقات الويب وفق مصفوفة CVSS المعيارية.",
            "إتقان كتابة وتدقيق كود برمجي آمن يعالج ثغرات حقن الاستعلامات والتنصت.",
            "استخدام أدوات الفحص المعيارية (Burp Suite, OWASP ZAP, sqlmap) في بيئة اختبار معزولة.",
            "صياغة تقرير تقييم أمني احترافي يوضح نقاط الضعف وخطوات المعالجة المقترحة.",
        ],
        "credit_hours": 3,
        "difficulty": "intermediate",
    },
    "CSEC201": {
        "educational_objectives": [
            "إتقان فحص المنافذ والخدمات ورسم طوبولوجيا الشبكات المستهدفة.",
            "التعرف على مؤشرات الثغرات في الخدمات الشبكية الشائعة (FTP, SSH, SMB, HTTP).",
            "تنفيذ سيناريوهات استغلال منضبطة داخل حاويات Docker دون الإضرار بالأنظمة.",
            "كتابة تقارير احترافية لتقييم الثغرات موجهة للجهات الأكاديمية والمهنية.",
        ],
        "learning_outcomes": [
            "القدرة على تنفيذ مسح استطلاعي شبكي متقدم بأداة Nmap وكشف إصدارات الخدمات ونظم التشغيل.",
            "تحليل وتحديد مسارات الهجوم المحتملة في الشبكات المحلية والافتراضية.",
            "تطبيق ضوابط الحماية وجدران الحماية لتأمين المنافذ والخدمات الحساسة.",
        ],
        "credit_hours": 3,
        "difficulty": "advanced",
    },
    "CSEC301": {
        "educational_objectives": [
            "حفظ وتوثيق الأدلة الرقمية وفق معايير سلسلة الحيازة القانونية والتقنية.",
            "أخذ وتحليل الصور الجنائية للذاكرة العشوائية RAM وكشف العمليات المحقونة.",
            "فحص سجلات أنظمة التشغيل (Windows Event Logs & Linux Syslog) واستخراج الأدلة.",
            "إعادة بناء الخط الزمني للهجمة (Timeline Reconstruction) وتحديد نقطة الدخول الأولى.",
        ],
        "learning_outcomes": [
            "استخراج وتحليل مؤشرات الاختراق (IOCs) من الذاكرة الحية بأداة Volatility 3.",
            "التحقق من سلامة ونزاهة الأدلة الرقمية باستخدام خوارزميات التجزئة (MD5, SHA-256).",
            "إعداد تقرير فني جنائي معتمد يوثق تسلسل الهجوم وتداعياته.",
        ],
        "credit_hours": 3,
        "difficulty": "advanced",
    },
    "SEC-401": {
        "educational_objectives": [
            "فهم بنية بروتوكول HTTP والتعامل الاحترافي مع أدوات الاعتراض والتحليل (Burp Suite).",
            "اكتشاف واستغلال ثغرات حقن SQL واستخراج البيانات وحماية القواعد بالاستعلامات المجهزة.",
            "تحليل وتنفيذ هجمات البرمجة عبر المواقع (XSS) بمختلف أنماطها وتطبيق Content Security Policy.",
            "فحص ثغرات تضمين الملفات وكسر مسارات السيرفر (LFI/RFI) وتأمين صلاحيات نظم الملفات.",
            "تقييم ثغرات كسر آليات المصادقة وتزوير الطلبات (CSRF) وحماية الجلسات والرموز المميزة.",
            "تنفيذ اختبار اختراق عملي شامل لتطبيق تجارة إلكترونية افتراضي وإعداد التقرير الفني النهائي.",
        ],
        "learning_outcomes": [
            "القدرة على تنفيذ مسح أمني واعتراض حزم HTTP باستخدام Burp Suite الاحترافي.",
            "استخراج حسابات وحقن قواعد بيانات MySQL/PostgreSQL وتجاوز شاشات الدخول عبر SQLi.",
            "بناء دفاعات أمنية وتطبيق سياسات حماية متقدمة لمنع ثغرات OWASP Top 10.",
            "إعداد تقرير تدقيق واختراق أمني متكامل يطابق معايير واختبارات الجودة المؤسسية.",
        ],
        "credit_hours": 3,
        "difficulty": "advanced",
    },
    "SEC401": {
        "educational_objectives": [
            "فهم بنية بروتوكول HTTP والتعامل الاحترافي مع أدوات الاعتراض والتحليل (Burp Suite).",
            "اكتشاف واستغلال ثغرات حقن SQL واستخراج البيانات وحماية القواعد بالاستعلامات المجهزة.",
            "تحليل وتنفيذ هجمات البرمجة عبر المواقع (XSS) بمختلف أنماطها وتطبيق Content Security Policy.",
            "فحص ثغرات تضمين الملفات وكسر مسارات السيرفر (LFI/RFI) وتأمين صلاحيات نظم الملفات.",
            "تقييم ثغرات كسر آليات المصادقة وتزوير الطلبات (CSRF) وحماية الجلسات والرموز المميزة.",
            "تنفيذ اختبار اختراق عملي شامل لتطبيق تجارة إلكترونية افتراضي وإعداد التقرير الفني النهائي.",
        ],
        "learning_outcomes": [
            "القدرة على تنفيذ مسح أمني واعتراض حزم HTTP باستخدام Burp Suite الاحترافي.",
            "استخراج حسابات وحقن قواعد بيانات MySQL/PostgreSQL وتجاوز شاشات الدخول عبر SQLi.",
            "بناء دفاعات أمنية وتطبيق سياسات حماية متقدمة لمنع ثغرات OWASP Top 10.",
            "إعداد تقرير تدقيق واختراق أمني متكامل يطابق معايير واختبارات الجودة المؤسسية.",
        ],
        "credit_hours": 3,
        "difficulty": "advanced",
    },
}


@ensure_csrf_cookie
@require_http_methods(["GET"])
def student_course_detail(request, course_identifier):
    """
    عرض تفاصيل مقرر أكاديمي محدد مسند للطالب مع التحقق الصارم من التسجيل والصلاحيات.
    يطبق عزل الصلاحيات: يمنع الطالب من استعراض تفاصيل مقرر أكاديمي غير مسند إليه (403).
    """
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    student_profile = (
        StudentProfile.objects.filter(
            membership__user=request.user,
            membership__status="active",
        )
        .select_related("membership__university", "membership__user")
        .first()
    )

    if not student_profile:
        return _error("لا تملك ملف طالب نشط في المنصة.", 403)

    target_uuid = None
    try:
        target_uuid = uuid.UUID(str(course_identifier))
    except (ValueError, TypeError):
        target_uuid = None

    # البحث عن التسجيل الفعلي النشط للطالب
    enrollment_qs = Enrollment.objects.filter(
        student_profile=student_profile,
        status="active",
    ).select_related(
        "university_course__course",
        "university_course__university",
    )

    if target_uuid:
        enrollment = enrollment_qs.filter(
            models.Q(university_course_id=target_uuid) |
            models.Q(university_course__course_id=target_uuid) |
            models.Q(id=target_uuid)
        ).first()
    else:
        enrollment = enrollment_qs.filter(
            university_course__course__code__iexact=course_identifier
        ).first()

    if not enrollment:
        # التحقق: هل المقرر موجود أساساً في المنصة؟
        if target_uuid:
            course_exists = Course.objects.filter(pk=target_uuid).exists() or UniversityCourse.objects.filter(pk=target_uuid).exists()
        else:
            course_exists = Course.objects.filter(code__iexact=course_identifier).exists()

        if course_exists:
            return _error("غير مصرح لك بالوصول: هذا المقرر الأكاديمي غير مسند إلى حسابك الجامعي.", 403)
        return _error("المقرر الأكاديمي المطلوب غير موجود.", 404)

    uc = enrollment.university_course
    course_obj = uc.course

    # جلب المدرسين المسندين للشعبة
    instructors = [
        {
            "id": str(ic.instructor_profile.id),
            "name": ic.instructor_profile.membership.user.get_full_name() or ic.instructor_profile.membership.user.username,
            "job_title": ic.instructor_profile.job_title,
            "department": ic.instructor_profile.department,
            "assignment_type": ic.assignment_type,
        }
        for ic in uc.course_instructors.select_related("instructor_profile__membership__user").all()
    ]

    # جلب التكليفات المنشورة المرتبطة بالمقرر
    assignments = (
        LabAssignment.objects.filter(
            university_course=uc,
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        )
        .select_related("lab_scenario__lab")
        .order_by("due_at", "-created_at")
    )

    assignments_summary = [
        {
            "id": str(a.id),
            "title": a.lab_scenario.title,
            "lab_name": a.lab_scenario.lab.name,
            "difficulty": a.lab_scenario.lab.difficulty,
            "max_score": float(a.max_score),
            "available_from": a.available_from.isoformat() if a.available_from else None,
            "due_at": a.due_at.isoformat() if a.due_at else None,
            "time_limit_seconds": a.lab_scenario.time_limit_seconds,
        }
        for a in assignments
    ]

    # جلب المعامل المسندة للمقرر وفق جدول Course_Labs (جدول 4-4)
    course_id_val = getattr(course_obj, "id", course_obj)
    course_labs_qs = (
        CourseLab.objects.filter(course_id=course_id_val)
        .select_related("lab")
        .order_by("order_index")
    )
    course_labs = [
        {
            "course_lab_id": str(cl.id),
            "lab_id": str(cl.lab.id),
            "name": cl.lab.name,
            "title": cl.lab.name,
            "description": cl.lab.description or "",
            "category": cl.lab.category,
            "difficulty": cl.lab.difficulty,
            "docker_image": cl.lab.docker_image,
            "max_duration_min": cl.lab.max_duration_min,
            "memory_limit_mb": cl.lab.memory_limit_mb,
            "cpu_limit": float(cl.lab.cpu_limit),
            "order_index": cl.order_index,
            "is_mandatory": cl.is_mandatory,
            "status": cl.lab.status,
        }
        for cl in course_labs_qs
    ]

    syllabus = COURSE_ACADEMIC_SYLLABUS.get(course_obj.code.upper(), {})

    data = {
        "id": str(course_obj.id),
        "university_course_id": str(uc.id),
        "enrollment_id": str(enrollment.id),
        "code": course_obj.code,
        "title": course_obj.title,
        "description": course_obj.description,
        "level": getattr(course_obj, "level", None) or "المستوى الرابع",
        "academic_level": getattr(student_profile, "academic_level", None) or getattr(course_obj, "level", None) or "المستوى الرابع",
        "department": student_profile.department,
        "academic_year": uc.academic_year,
        "term": uc.term,
        "section_code": uc.section_code,
        "status": enrollment.status,
        "enrolled_at": enrollment.enrolled_at.isoformat() if enrollment.enrolled_at else None,
        "university": {
            "id": str(uc.university.id),
            "code": uc.university.code,
            "name": uc.university.name,
        },
        "instructors": instructors,
        "assignments": assignments_summary,
        "assignments_count": len(assignments_summary),
        "course_labs": course_labs,
        "course_labs_count": len(course_labs),
        "educational_objectives": syllabus.get("educational_objectives", []),
        "learning_outcomes": syllabus.get("learning_outcomes", []),
        "credit_hours": getattr(course_obj, "credit_hours", None) or syllabus.get("credit_hours", 3),
        "difficulty": syllabus.get("difficulty", "intermediate"),
    }

    return JsonResponse({"ok": True, "course": data})


@ensure_csrf_cookie
@require_http_methods(["GET"])
def student_assignments(request):
    """
    عرض تكليفات المختبرات المتاحة للطالب وفق تسجيلاته وصلاحياته.
    يطبق عزلاً صارماً: لا يمكن للطالب طلب تكليفات مقرر غير مسجل به.
    """
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    # حصر الشعب المسموح للطالب بالوصول إليها حصراً
    allowed_course_ids = list(
        Enrollment.objects.filter(
            student_profile__membership__user=request.user,
            status="active",
        ).values_list("university_course_id", flat=True)
    )

    if not allowed_course_ids:
        return JsonResponse({"ok": True, "assignments": []})

    course_filter = request.GET.get("university_course_id")
    if course_filter:
        try:
            target_uuid = uuid.UUID(str(course_filter))
        except (ValueError, TypeError):
            return _error("معرّف المقرر غير صالح.", 400)

        # التحقق الأمني: منع الوصول لبيانات شعبة لا ينتمي إليها الطالب
        if target_uuid not in allowed_course_ids:
            return _error(
                "غير مصرّح لك بالوصول إلى تكليفات هذا المقرر.",
                403,
            )
        target_course_ids = [target_uuid]
    else:
        target_course_ids = allowed_course_ids

    assignments = (
        LabAssignment.objects.filter(
            university_course_id__in=target_course_ids,
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        )
        .select_related("lab_scenario__lab", "university_course__course")
        .order_by("due_at", "-created_at")
    )

    data = [
        {
            "id": str(a.id),
            "title": a.lab_scenario.title,
            "lab_name": a.lab_scenario.lab.name,
            "difficulty": a.lab_scenario.lab.difficulty,
            "instructions": a.instructions,
            "max_score": float(a.max_score),
            "available_from": a.available_from.isoformat() if a.available_from else None,
            "due_at": a.due_at.isoformat() if a.due_at else None,
            "time_limit_seconds": a.lab_scenario.time_limit_seconds,
            "university_course_id": str(a.university_course_id),
            "course_code": a.university_course.course.code,
            "section_code": a.university_course.section_code,
            "scenario_id": str(a.lab_scenario_id),
        }
        for a in assignments
    ]

    return JsonResponse({"ok": True, "assignments": data})


@require_http_methods(["GET"])
def public_courses(request):
    """استعراض المقررات التدريبية المتاحة للزوار على مستوى المنصة دون الحاجة لتسجيل دخول."""
    courses = Course.objects.filter(is_active=True).order_by("code")
    data = []
    for c in courses:
        labs_count = LabAssignment.objects.filter(
            university_course__course=c,
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        ).count()
        data.append({
            "id": str(c.id),
            "code": c.code,
            "title": c.title,
            "description": c.description,
            "labs_count": labs_count,
        })
    return JsonResponse({"ok": True, "courses": data})


@ensure_csrf_cookie
@require_http_methods(["GET"])
def assignment_detail_api(request, assignment_id):
    """عرض تفاصيل تكليف محدد ومكونات بيئة المختبر الخاصة به مع التحقق من الصلاحيات."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    assignment = (
        LabAssignment.objects.filter(
            pk=assignment_id,
            university_course__enrolled_students__student_profile__membership__user=request.user,
            university_course__enrolled_students__status="active",
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        )
        .select_related(
            "lab_scenario__lab",
            "university_course__course",
            "university_course__university",
        )
        .first()
    )

    if not assignment:
        return _error("التكليف غير موجود أو غير مصرح لك بالوصول إليه.", 404)

    components = [
        {
            "id": str(comp.id),
            "component_name": comp.component_name,
            "docker_image": comp.docker_image,
            "cpu_limit": float(comp.cpu_limit),
            "memory_limit": comp.memory_limit,
            "internal_port": comp.internal_port,
            "is_accessible_via_web": comp.is_accessible_via_web,
        }
        for comp in assignment.lab_scenario.components.all().order_by("component_name")
    ]

    return JsonResponse({
        "ok": True,
        "assignment": {
            "id": str(assignment.id),
            "title": assignment.lab_scenario.title,
            "description": assignment.lab_scenario.description,
            "lab_name": assignment.lab_scenario.lab.name,
            "difficulty": assignment.lab_scenario.lab.difficulty,
            "instructions": assignment.instructions,
            "max_score": float(assignment.max_score),
            "time_limit_seconds": assignment.lab_scenario.time_limit_seconds,
            "available_from": assignment.available_from.isoformat() if assignment.available_from else None,
            "due_at": assignment.due_at.isoformat() if assignment.due_at else None,
            "course": {
                "id": str(assignment.university_course.course.id),
                "code": assignment.university_course.course.code,
                "title": assignment.university_course.course.title,
                "section": assignment.university_course.section_code,
                "university": assignment.university_course.university.name,
            },
            "components": components,
        },
    })


@require_http_methods(["POST"])
def assignment_evaluate_api(request, assignment_id):
    """
    تقييم إثبات الإنجاز لمختبر LAB-01 وحساب النتيجة وفق معايير التقييم الخمسة (10 درجات).
    يتم فحص الإجابات في الخادم بدقة وربط المحاولة بتسجيل الطالب الأكاديمي.
    """
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    try:
        assignment_uuid = uuid.UUID(str(assignment_id))
    except (ValueError, TypeError):
        return _error("معرّف التكليف غير صالح.", 400)

    assignment = (
        LabAssignment.objects.filter(
            pk=assignment_uuid,
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        )
        .select_related("university_course", "lab_scenario")
        .first()
    )

    if not assignment:
        return _error("التكليف غير موجود.", 404)

    enrollment = Enrollment.objects.filter(
        student_profile__membership__user=request.user,
        student_profile__membership__status="active",
        university_course=assignment.university_course,
        status="active",
    ).first()

    if not enrollment:
        return _error("غير مصرح لك بتقديم هذا التكليف (لست مسجلاً في هذا المقرر).", 403)

    try:
        import json
        payload = json.loads(request.body or "{}")
    except Exception:
        return _error("صيغة البيانات المرسلة غير صالحة (JSON مطلوب).", 400)

    # التحقق مما إذا كان التقييم للأنشطة الثلاثة المتقدمة لمختبر LAB-01
    is_new_lab01 = any(
        k in payload
        for k in (
            "activity_1",
            "activity_2",
            "activity_3",
            "input_points",
            "sqli_payload",
            "sqli_error",
            "burp_tampering",
            "remediation",
        )
    )

    if is_new_lab01:
        # ── 1. النشاط الأول: استكشاف تطبيق ويب DVWA (3.0 نقاط) ────────────────
        act1_login = str(payload.get("login_status", "") or payload.get("activity_1_login", "")).strip().lower()
        act1_inputs = str(payload.get("input_points", "") or payload.get("activity_1_inputs", "")).strip().lower()
        q1_score = 0.0
        q1_notes = []

        if any(term in act1_login for term in ("admin", "password", "302", "200", "نجاح", "success", "دخول")):
            q1_score += 1.5
            q1_notes.append("تسجيل الدخول واستكشاف واجهة DVWA تم بنجاح.")
        else:
            q1_notes.append("يرجى تأكيد تسجيل الدخول بحساب admin وكلمة المرور password.")

        if any(term in act1_inputs for term in ("id", "user", "input", "parameter", "معامل", "حقل", "sqli", "vulnerabilities")):
            q1_score += 1.5
            q1_notes.append("تحديد نقاط إدخال البيانات ومعاملات الاستعلام id تم بدقة.")
        else:
            q1_notes.append("يرجى تحديد حقل الإدخال المستخدم في صفحة SQL Injection (المعامل id).")

        # ── 2. النشاط الثاني: تحليل واعتراض طلبات HTTP (3.5 نقاط) ───────────────
        method_input = str(payload.get("http_method", "") or payload.get("activity_2_method", "GET")).strip().upper()
        headers_input = str(payload.get("headers_cookies", "") or payload.get("activity_2_headers", "")).strip().lower()
        tamper_input = str(payload.get("burp_tampering", "") or payload.get("activity_2_tamper", "")).strip().lower()
        q2_score = 0.0
        q2_notes = []

        if method_input in ("GET", "POST"):
            q2_score += 1.0
            q2_notes.append(f"طريقة الطلب {method_input} صحيحة ومطابقة للبروتوكول.")
        else:
            q2_notes.append("طريقة الطلب يجب أن تكون GET أو POST.")

        if any(term in headers_input for term in ("phpsessid", "security", "cookie", "host", "user-agent", "low")):
            q2_score += 1.0
            q2_notes.append("فحص الترويسات وملفات تعريف الارتباط (PHPSESSID و security=low) صحيح وموثق.")
        else:
            q2_notes.append("يرجى توثيق ملفات تعريف الارتباط أو الترويسات المفحوصة (مثل PHPSESSID أو security=low).")

        if len(tamper_input) >= 10 or any(term in tamper_input for term in ("تعديل", "اعتراض", "forward", "intercept", "replay", "معامل", "استجابة")):
            q2_score += 1.5
            q2_notes.append("توثيق عملية اعتراض الطلب وتعديل المعاملات وإعادة الإرسال سليم واحترافي.")
        else:
            q2_notes.append("يرجى توضيح كيفية تعديل معامل الطلب في أداة Burp Suite وملاحظة استجابة الخادم.")

        # ── 3. النشاط الثالث: اكتشاف ثغرات حقن SQL وتأمينها (3.5 نقاط) ─────────
        error_input = str(payload.get("sqli_error", "") or payload.get("activity_3_error", "")).strip().lower()
        payload_input = str(payload.get("sqli_payload", "") or payload.get("activity_3_payload", "")).strip()
        remediation_input = str(payload.get("remediation", "") or payload.get("activity_3_remediation", "")).strip().lower()
        q3_score = 0.0
        q3_notes = []

        if any(term in error_input for term in ("syntax", "mariadb", "mysql", "خطأ", "error", "error in your sql syntax", "'")):
            q3_score += 1.0
            q3_notes.append("توثيق إثبات ثغرة حقن SQL عبر رسالة الخطأ (Syntax Error) عند إدخال الفاصلة المفردة دقيق.")
        else:
            q3_notes.append("يرجى توثيق رسالة خطأ صياغة SQL الناتجة عن إدخال الفاصلة العليا (').")

        if any(term in payload_input for term in ("OR 1=1", "or 1=1", "or '1'='1", "#", "--", "admin")):
            q3_score += 1.5
            q3_notes.append("حمولة حقن SQL التجاوزية (Bypass Payload) ناجحة وتم استخراج حسابات المستخدمين.")
        else:
            q3_notes.append("يرجى إدخال حمولة حقن SQL المنطقية (مثل 1' OR 1=1 #) التي تمكن من تجاوز الاستعلام.")

        if any(term in remediation_input for term in ("prepared", "parameter", "استعلامات مجهزة", "مجهزة", "معلمات", "تحصين", "فصل البيانات", "concat")):
            q3_score += 1.0
            q3_notes.append("شرح السبب الجذري وطريقة التحصين باستخدام الاستعلامات المجهزة (Prepared Statements / Parameterized Queries) ممتاز.")
        else:
            q3_notes.append("يرجى توضيح آلية المعالجة الصحيحة عبر استخدام الاستعلامات المجهزة (Parameterized Queries).")

        total_score = round(q1_score + q2_score + q3_score, 2)
        passed = total_score >= 7.0

        breakdown = [
            {
                "criterion": "النشاط 1: استكشاف تطبيق ويب DVWA وتحديد نقاط الإدخال (3.0 درجات)",
                "score": q1_score,
                "max_score": 3.0,
                "feedback": " • ".join(q1_notes),
                "is_correct": q1_score >= 2.5,
            },
            {
                "criterion": "النشاط 2: تحليل واعتراض طلبات HTTP وتعديل المعاملات (3.5 درجات)",
                "score": q2_score,
                "max_score": 3.5,
                "feedback": " • ".join(q2_notes),
                "is_correct": q2_score >= 2.5,
            },
            {
                "criterion": "النشاط 3: اكتشاف ثغرة حقن SQL واستغلالها وآليات المعالجة والتحصين (3.5 درجات)",
                "score": q3_score,
                "max_score": 3.5,
                "feedback": " • ".join(q3_notes),
                "is_correct": q3_score >= 2.5,
            },
        ]
    else:
        # 1. المعيار الأول (2 نقطة): طريقة HTTP والمسار
        method_input = str(payload.get("http_method", "")).strip().upper()
        path_input = str(payload.get("request_path", "")).strip().lower()
        q1_score = 0.0
        q1_notes = []
        if method_input == "GET":
            q1_score += 1.0
            q1_notes.append("طريقة الطلب GET صحيحة.")
        else:
            q1_notes.append(f"طريقة الطلب غير صحيحة ({method_input or 'فارغة'})، المتوقع هو GET.")

        if path_input in ("/challenge.html", "challenge.html", "http://web-target:8080/challenge.html", "/vulnerabilities/sqli/"):
            q1_score += 1.0
            q1_notes.append("المسار صحيح ومطابق للمختبر.")
        else:
            q1_notes.append("المسار غير مطابق لصفحة المختبر.")

        # 2. المعيار الثاني (2 نقطة): رمز الحالة وتفسيره
        status_input = str(payload.get("status_code", "")).strip()
        status_explanation = str(payload.get("status_explanation", "")).strip().lower()
        q2_score = 0.0
        q2_notes = []
        if "200" in status_input:
            q2_score += 1.0
            q2_notes.append("رمز الحالة 200 صحيح.")
        else:
            q2_notes.append("رمز الحالة غير صحيح، الخادم أعاد الرمز 200 OK.")

        valid_explanations = ("نجاح", "ok", "نجح", "معالجة", "success", "ناجح", "موافق", "طلب سليم")
        if any(term in status_explanation for term in valid_explanations) and len(status_explanation) >= 2:
            q2_score += 1.0
            q2_notes.append("تفسير رمز الحالة دقيق (يشير لنجاح معالجة الطلب).")
        else:
            q2_notes.append("يرجى توضيح دلالة الرمز 200 (يشير إلى نجاح الطلب وتسليم المحتوى).")

        # 3. المعيار الثالث (2 نقطة): استخراج ترويستين صحيحتين وتفسيرهما
        known_headers = {
            "x-lab-challenge": "ترويسة مخصصة تعرّف التحدي (LAB-01-HTTP-Analysis).",
            "x-server-engine": "ترويسة مخصصة تعرّف محرك خادم VCTP.",
            "x-content-role": "ترويسة مخصصة تعرّف دور المحتوى (security-challenge).",
            "server": "ترويسة قياسية تعرّف برمجية الخادم.",
            "content-type": "ترويسة قياسية تعرّف نوع الوسائط (text/html).",
            "content-length": "ترويسة قياسية تحدد حجم جسم الاستجابة.",
            "cache-control": "ترويسة قياسية تضبط سياسة التخزين المؤقت.",
            "connection": "ترويسة إدارة اتصال TCP والـ Keep-Alive.",
            "date": "ترويسة توقيت الاستجابة على الخادم.",
            "x-lab-code": "ترويسة رمز المختبر LAB-01.",
            "set-cookie": "ترويسة إعداد ملفات تعريف الارتباط والجلسات.",
        }
        header_1 = str(payload.get("header_name_1", "")).strip().lower()
        header_2 = str(payload.get("header_name_2", "")).strip().lower()
        q3_score = 0.0
        q3_notes = []
        matched_headers = set()

        for h in [header_1, header_2]:
            clean_h = h.split(":")[0].strip()
            if clean_h in known_headers and clean_h not in matched_headers:
                matched_headers.add(clean_h)
                q3_score += 1.0
                q3_notes.append(f"الترويسة {clean_h} صحيحة وموجودة فعلياً في استجابة الخادم.")

        if q3_score < 2.0:
            q3_notes.append("تحقق من ترويسات الاستجابة في أدوات المطور أو الطرفية مثل: Content-Type أو Server أو Set-Cookie.")

        # 4. المعيار الرابع (2 نقطة): تنفيذ طلب الطرفية وتفسير الناتج
        terminal_cmd = str(payload.get("terminal_command", "")).strip().lower()
        terminal_evidence = str(payload.get("terminal_evidence", "")).strip().lower()
        q4_score = 0.0
        q4_notes = []
        if "curl" in terminal_cmd:
            q4_score += 1.0
            q4_notes.append("أمر curl للطرفية سليم وموجه للعنوان الصحيح.")
        else:
            q4_notes.append("الأمر يجب أن يستخدم أداة curl لاستدعاء عنوان الخادم.")

        evidence_terms = ("200", "http/1.1", "nginx", "apache", "x-lab-challenge", "content-type", "doctype", "vctp", "dvwa")
        if any(term in terminal_evidence for term in evidence_terms) and len(terminal_evidence) >= 4:
            q4_score += 1.0
            q4_notes.append("الدليل المستخرج من ناتج الطرفية صحيح ومطابق للاستجابة.")
        else:
            q4_notes.append("يرجى تضمين جزء من ناتج أمر curl الفعلي.")

        # 5. المعيار الخامس (2 نقطة): المقارنة بين الطلبين وكتابة استنتاج صحيح
        conclusion = str(payload.get("conclusion", "")).strip()
        q5_score = 0.0
        q5_notes = []
        if len(conclusion) >= 15:
            q5_score += 2.0
            q5_notes.append("استنتاج تحليلي جيد يوضح الفارق بين معالجة المتصفح البصرية والاستجابة النصية المباشرة في الطرفية.")
        else:
            q5_score += 0.5 if len(conclusion) > 5 else 0.0
            q5_notes.append("الاستنتاج مقتضب جداً؛ يرجى كتابة جملة توضح ما حدث بين المتصفح والخادم ومقارنة النتيجة مع الطرفية.")

        total_score = round(q1_score + q2_score + q3_score + q4_score + q5_score, 2)
        passed = total_score >= 7.0

        breakdown = [
            {
                "criterion": "1. تحديد طريقة HTTP والمسار المطلوب",
                "score": q1_score,
                "max_score": 2.0,
                "feedback": " • ".join(q1_notes),
                "is_correct": q1_score == 2.0,
            },
            {
                "criterion": "2. تحديد رمز الحالة وتفسيره",
                "score": q2_score,
                "max_score": 2.0,
                "feedback": " • ".join(q2_notes),
                "is_correct": q2_score == 2.0,
            },
            {
                "criterion": "3. استخراج ترويسات صحيحة وتفسيرها",
                "score": q3_score,
                "max_score": 2.0,
                "feedback": " • ".join(q3_notes),
                "is_correct": q3_score == 2.0,
            },
            {
                "criterion": "4. تنفيذ طلب الطرفية وتفسير الناتج",
                "score": q4_score,
                "max_score": 2.0,
                "feedback": " • ".join(q4_notes),
                "is_correct": q4_score == 2.0,
            },
            {
                "criterion": "5. المقارنة بين الطلبين وصياغة الاستنتاج",
                "score": q5_score,
                "max_score": 2.0,
                "feedback": " • ".join(q5_notes),
                "is_correct": q5_score == 2.0,
            },
        ]

    # حفظ المحاولة في نموذج ActivityAttempt
    activity, _ = Activity.objects.get_or_create(
        title="تقييم إثبات الإنجاز — LAB-01",
        defaults={
            "description": "تقييم تحليلي للمهارات العملية لمختبر استكشاف الويب وتحليل HTTP",
            "activity_type": "LAB_EVALUATION",
            "max_score": 10.00,
            "is_auto_graded": True,
            "created_by": request.user,
        },
    )
    act_assignment, _ = ActivityAssignment.objects.get_or_create(
        activity=activity,
        university_course=assignment.university_course,
        defaults={
            "status": "PUBLISHED",
        },
    )

    prev_attempts_count = ActivityAttempt.objects.filter(
        enrollment=enrollment,
        activity_assignment=act_assignment,
    ).count()

    attempt = ActivityAttempt.objects.create(
        enrollment=enrollment,
        activity_assignment=act_assignment,
        attempt_number=prev_attempts_count + 1,
        score=total_score,
        response_data={
            "assignment_id": str(assignment.id),
            "lab_title": assignment.lab_scenario.title,
            "total_score": total_score,
            "max_score": 10.00,
            "passed": passed,
            "breakdown": breakdown,
            "submitted_payload": payload,
        },
    )

    # تحديث تقدم الطالب
    try:
        progress, _ = StudentProgress.objects.get_or_create(
            enrollment=enrollment,
            defaults={
                "completion_percentage": 0,
                "activities_completed": 0,
                "labs_completed": 0,
                "exams_completed": 0,
                "calculated_at": timezone.now(),
            },
        )
        if passed and progress.labs_completed == 0:
            progress.labs_completed = 1
            progress.completion_percentage = min(100.0, float(progress.completion_percentage) + 20.0)
            progress.calculated_at = timezone.now()
            progress.save()
    except Exception:
        pass

    return JsonResponse({
        "ok": True,
        "score": total_score,
        "max_score": 10.00,
        "passed": passed,
        "attempt_number": attempt.attempt_number,
        "breakdown": breakdown,
        "submitted_at": attempt.created_at.isoformat(),
        "message": "تم احتساب النتيجة بنجاح." if passed else "تم تقييم الإجابات، يرجى مراجعة الملاحظات وإعادة المحاولة.",
    })


@require_http_methods(["GET"])
def assignment_evaluation_detail_api(request, assignment_id):
    """جلب آخر نتيجة تقييم مسجلة للطالب في التكليف."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    try:
        assignment_uuid = uuid.UUID(str(assignment_id))
    except (ValueError, TypeError):
        return _error("معرّف التكليف غير صالح.", 400)

    assignment = LabAssignment.objects.filter(pk=assignment_uuid).first()
    if not assignment:
        return _error("التكليف غير موجود.", 404)

    enrollment = Enrollment.objects.filter(
        student_profile__membership__user=request.user,
        university_course=assignment.university_course,
        status="active",
    ).first()

    if not enrollment:
        return _error("غير مصرح لك باستعراض تقييم هذا التكليف.", 403)

    last_attempt = (
        ActivityAttempt.objects.filter(
            enrollment=enrollment,
            activity_assignment__activity__activity_type="LAB_EVALUATION",
        )
        .order_by("-attempt_number")
        .first()
    )

    if not last_attempt:
        return JsonResponse({"ok": True, "has_submission": False, "evaluation": None})

    data = last_attempt.response_data
    return JsonResponse({
        "ok": True,
        "has_submission": True,
        "evaluation": {
            "score": float(last_attempt.score or 0),
            "max_score": float(data.get("max_score", 10.0)),
            "passed": data.get("passed", False),
            "attempt_number": last_attempt.attempt_number,
            "breakdown": data.get("breakdown", []),
            "submitted_at": last_attempt.created_at.isoformat(),
        },
    })


# -------------------------------------------------------------
# Phase 2: Decoupled Course Labs & Lab Proposals Lifecycle APIs
# Follows VCTPL Graduation Project Book (FR-CRS, FR-LAB, Table 4-4)
# -------------------------------------------------------------

@require_http_methods(["GET"])
def course_labs_api(request, course_identifier):
    """
    جلب قائمة المعامل التدريبية المسندة للمقرر وفق نموذج Course_Labs (جدول 4-4).
    مرتبة تسلسلياً بواسطة order_index مع توضيح حالة الإلزامية والمواصفات الفنية.
    """
    course = None
    try:
        course_uuid = uuid.UUID(str(course_identifier))
        course = Course.objects.filter(pk=course_uuid).first()
    except (ValueError, TypeError):
        course = Course.objects.filter(code__iexact=str(course_identifier)).first()

    if not course:
        return _error("المقرر الدراسي غير موجود.", 404)

    course_labs = (
        CourseLab.objects
        .filter(course=course)
        .select_related("lab")
        .order_by("order_index")
    )

    labs_list = []
    for cl in course_labs:
        lab = cl.lab
        labs_list.append({
            "course_lab_id": str(cl.id),
            "lab_id": str(lab.id),
            "name": lab.name,
            "title": lab.name,
            "description": lab.description or "",
            "category": lab.category,
            "difficulty": lab.difficulty,
            "docker_image": lab.docker_image,
            "max_duration_min": lab.max_duration_min,
            "memory_limit_mb": lab.memory_limit_mb,
            "cpu_limit": float(lab.cpu_limit),
            "order_index": cl.order_index,
            "is_mandatory": cl.is_mandatory,
            "status": lab.status,
        })

    return JsonResponse({
        "ok": True,
        "course": {
            "id": str(course.id),
            "code": course.code,
            "title": course.title,
            "description": course.description or "",
            "level": course.level,
            "credit_hours": course.credit_hours,
        },
        "total_labs": len(labs_list),
        "labs": labs_list,
    })


@require_http_methods(["GET", "POST"])
def _is_platform_admin(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    return user.roles.filter(role__code__in=["platform_admin", "admin", "system_admin"]).exists()


def _resolve_instructor_lesson(request, lesson_id):
    if not request.user.is_authenticated:
        return None, _error("يلزم تسجيل الدخول.", 401)
    from .models import Lesson
    lesson = Lesson.objects.select_related("university_course__course", "university_course__university", "lab_assignment__lab_scenario__lab").filter(id=lesson_id).first()
    if not lesson:
        return None, _error("الدرس غير موجود.", 404)
    if _is_platform_admin(request.user):
        return lesson, None
    instructor_profile = InstructorProfile.objects.filter(
        membership__user=request.user,
        membership__status="active",
    ).select_related("membership").first()
    if not instructor_profile:
        return None, _error("لا تملك صلاحية عضو هيئة تدريس نشط.", 403)
    if instructor_profile.membership.university_id != lesson.university_course.university_id:
        return None, _error("غير مصرح لك بالوصول إلى مقرر جامعة أخرى.", 403)
    if not InstructorCourse.objects.filter(
        instructor_profile=instructor_profile,
        university_course=lesson.university_course,
        is_active=True,
    ).exists():
        return None, _error("هذا المقرر غير مسند إليك.", 403)
    return lesson, None


@csrf_exempt
@require_http_methods(["GET", "POST"])
def proposals_list_create_api(request):
    """
    دورة حياة طلبات المختبرات (Lab Requests / Proposals):
    GET: للمدرس: طلباته فقط؛ لمدير المنصة: جميع الطلبات مع المواصفات وسجل التجهيز.
    POST: تقديم طلب مختبر (من قالب أو مخصص) عبر lab_provisioning_service.submit_lab_request.
    """
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)

    from apps.lab_orchestrator.models import LabTemplate
    from apps.lab_orchestrator.services.lab_provisioning_service import (
        serialize_proposal,
        submit_lab_request,
    )

    if request.method == "GET":
        proposals = LabProposal.objects.select_related(
            "instructor", "course", "lesson", "template", "lab", "reviewed_by"
        ).prefetch_related("specifications", "provisioning_jobs").order_by("-proposed_at")
        if not _is_platform_admin(request.user):
            proposals = proposals.filter(instructor=request.user)
        return JsonResponse({"ok": True, "proposals": [serialize_proposal(p) for p in proposals]})

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("بيانات الطلب غير صالحة.", 400)

    course = None
    course_id_or_code = payload.get("course_id") or payload.get("course_code")
    if course_id_or_code:
        try:
            c_uuid = uuid.UUID(str(course_id_or_code))
            course = Course.objects.filter(pk=c_uuid).first()
            if not course:
                uc_match = UniversityCourse.objects.filter(pk=c_uuid).select_related("course").first()
                if uc_match:
                    course = uc_match.course
        except (ValueError, TypeError):
            course = Course.objects.filter(code__iexact=str(course_id_or_code)).first()

    lesson = None
    if payload.get("lesson_id"):
        lesson, err_resp = _resolve_instructor_lesson(request, payload["lesson_id"])
        if err_resp:
            return err_resp

    template = None
    if payload.get("template_id"):
        template = LabTemplate.objects.filter(id=payload["template_id"], is_active=True).first()
        if not template:
            return _error("قالب المختبر المحدد غير موجود أو معطّل.", 404)

    res = submit_lab_request(
        request.user,
        course=course,
        lesson=lesson,
        template=template,
        payload=payload,
    )
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse({"ok": True, "message": "تم إرسال طلب المختبر للمراجعة بنجاح.", "proposal": res["proposal"], "warnings": res.get("warnings", [])}, status=201)


@csrf_exempt
@require_http_methods(["POST"])
def proposal_approve_api(request, proposal_id):
    """اعتماد طلب المختبر من قِبل مسؤول المنصة فقط وبدء التجهيز في الخلفية."""
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    proposal = LabProposal.objects.filter(pk=proposal_id).first()
    if not proposal:
        return _error("المقترح غير موجود.", 404)

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        payload = {}

    from apps.lab_orchestrator.services.lab_provisioning_service import approve_lab_proposal
    res = approve_lab_proposal(proposal, actor=request.user, run_async=bool(payload.get("run_async", True)))
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse({
        "ok": True,
        "message": "تمت الموافقة على الطلب وجدولة التجهيز الآلي.",
        "proposal": res["proposal"],
        "job_id": res["job_id"],
        "proposal_id": str(proposal.id),
        "lab_id": res["proposal"]["lab_id"],
        "status": res["proposal"]["status"],
    })


@csrf_exempt
@require_http_methods(["POST"])
def proposal_reject_api(request, proposal_id):
    """رفض طلب المختبر من قِبل مسؤول المنصة فقط مع ذكر السبب."""
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    proposal = LabProposal.objects.filter(pk=proposal_id).first()
    if not proposal:
        return _error("المقترح غير موجود.", 404)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        payload = {}
    reason = payload.get("reason", "").strip() or payload.get("rejection_reason", "").strip()
    from apps.lab_orchestrator.services.lab_provisioning_service import reject_lab_proposal
    res = reject_lab_proposal(proposal, reason=reason, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse({"ok": True, "message": "تم رفض الطلب.", "proposal": res["proposal"], "proposal_id": str(proposal.id), "status": res["proposal"]["status"]})


@csrf_exempt
@require_http_methods(["POST"])
def proposal_needs_info_api(request, proposal_id):
    """طلب توضيحات إضافية من المدرس من قِبل مسؤول المنصة فقط."""
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    proposal = LabProposal.objects.filter(pk=proposal_id).first()
    if not proposal:
        return _error("المقترح غير موجود.", 404)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        payload = {}
    notes = payload.get("notes", "").strip() or payload.get("message", "").strip()
    from apps.lab_orchestrator.services.lab_provisioning_service import request_info_lab_proposal
    res = request_info_lab_proposal(proposal, note=notes, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse({"ok": True, "message": "تم إرسال طلب التوضيحات.", "proposal": res["proposal"], "proposal_id": str(proposal.id), "status": res["proposal"]["status"], "notes": notes})


# ---------------------------------------------------------------------------
# Course Instructor Assignment, Lessons (Block-Based) & Interactive Library
# ---------------------------------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def admin_assign_instructor_api(request):
    """POST /api/courses/admin/assign-instructor/ — إسناد مدرس لمقرر جامعي مع فرض قيود الجامعة والمشرف الواحد."""
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)

    uc = UniversityCourse.objects.filter(id=payload.get("university_course_id")).select_related("university").first()
    ip = InstructorProfile.objects.filter(id=payload.get("instructor_profile_id")).select_related("membership__user").first()
    if not uc or not ip:
        return _error("المقرر الجامعي أو ملف المدرس غير موجود.", 404)

    from .services.course_lesson_service import assign_instructor_to_course
    res = assign_instructor_to_course(
        uc, ip, assignment_type=payload.get("assignment_type", "LEAD"), actor=request.user
    )
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res)


@csrf_exempt
@require_http_methods(["GET", "POST"])
def instructor_lessons_list_create_api(request, course_identifier):
    """GET/POST /api/courses/instructor/courses/<course_identifier>/lessons/"""
    ic_record, uc, _, err_resp = _resolve_instructor_course(request, course_identifier)
    if err_resp:
        return err_resp
    from .models import Lesson
    from .services.course_lesson_service import create_lesson, serialize_lesson

    if request.method == "GET":
        lessons = Lesson.objects.filter(university_course=uc).select_related("lab_assignment__lab_scenario__lab").order_by("order_index", "created_at")
        return JsonResponse({"ok": True, "lessons": [serialize_lesson(l, include_content=True) for l in lessons]})

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)

    res = create_lesson(uc, payload=payload, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res, status=201)


@csrf_exempt
@require_http_methods(["GET", "PATCH", "DELETE"])
def instructor_lesson_detail_api(request, lesson_id):
    """GET/PATCH/DELETE /api/courses/instructor/lessons/<uuid:lesson_id>/"""
    lesson, err_resp = _resolve_instructor_lesson(request, lesson_id)
    if err_resp:
        return err_resp
    from .services.course_lesson_service import serialize_lesson, update_lesson

    if request.method == "GET":
        return JsonResponse({"ok": True, "lesson": serialize_lesson(lesson, include_content=True)})

    if request.method == "DELETE":
        if lesson.status == "published":
            return _error("لا يمكن حذف درس منشور؛ قم بأرشفته أولاً.", 400)
        lesson.delete()
        return JsonResponse({"ok": True})

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)

    res = update_lesson(lesson, payload=payload, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res)


@csrf_exempt
@require_http_methods(["POST"])
def instructor_lesson_publish_api(request, lesson_id):
    lesson, err_resp = _resolve_instructor_lesson(request, lesson_id)
    if err_resp:
        return err_resp
    from .services.course_lesson_service import publish_lesson
    res = publish_lesson(lesson, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res)


@csrf_exempt
@require_http_methods(["POST"])
def instructor_lesson_archive_api(request, lesson_id):
    lesson, err_resp = _resolve_instructor_lesson(request, lesson_id)
    if err_resp:
        return err_resp
    from .services.course_lesson_service import archive_lesson
    return JsonResponse(archive_lesson(lesson, actor=request.user))


@csrf_exempt
@require_http_methods(["POST"])
def instructor_lesson_media_upload_api(request, lesson_id):
    lesson, err_resp = _resolve_instructor_lesson(request, lesson_id)
    if err_resp:
        return err_resp
    from django.core.files.storage import default_storage
    from .services.course_lesson_service import validate_lesson_media_file

    uploaded = request.FILES.get("file")
    err = validate_lesson_media_file(uploaded)
    if err:
        return _error(err, 400)

    safe_name = f"lesson_media/{lesson.id}/{uuid.uuid4().hex}_{os.path.basename(uploaded.name)}"
    saved_path = default_storage.save(safe_name, uploaded)
    return JsonResponse({"ok": True, "url": default_storage.url(saved_path), "filename": uploaded.name})


@require_http_methods(["GET"])
def student_course_lessons_api(request, course_identifier):
    """GET /api/courses/courses/<course_identifier>/lessons/ — الدروس المنشورة فقط للطالب المسجل."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)
    student_profile = StudentProfile.objects.filter(
        membership__user=request.user, membership__status="active"
    ).first()
    if not student_profile:
        return _error("حساب الطالب غير نشط.", 403)

    uc = None
    try:
        c_uuid = uuid.UUID(str(course_identifier))
        enr = Enrollment.objects.filter(
            student_profile=student_profile, status="active"
        ).filter(
            models.Q(university_course_id=c_uuid) | models.Q(university_course__course_id=c_uuid)
        ).select_related("university_course").first()
    except (ValueError, TypeError):
        enr = Enrollment.objects.filter(
            student_profile=student_profile,
            status="active",
            university_course__course__code__iexact=str(course_identifier),
        ).select_related("university_course").first()

    if not enr:
        return _error("غير مصرح لك بالوصول إلى دروس هذا المقرر.", 403)
    uc = enr.university_course

    from .models import Lesson, LessonProgress
    from .services.course_lesson_service import serialize_lesson
    lessons = Lesson.objects.filter(university_course=uc, status=Lesson.Status.PUBLISHED).select_related("lab_assignment__lab_scenario__lab").order_by("order_index", "created_at")
    completed_ids = set(
        str(lid) for lid in LessonProgress.objects.filter(enrollment=enr, completed=True).values_list("lesson_id", flat=True)
    )
    items = []
    for l in lessons:
        d = serialize_lesson(l, include_content=True)
        d["completed"] = d["id"] in completed_ids
        items.append(d)
    return JsonResponse({"ok": True, "lessons": items})


@csrf_exempt
@require_http_methods(["POST"])
def student_lesson_complete_api(request, lesson_id):
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)
    from .models import Lesson
    from .services.course_lesson_service import mark_lesson_completed
    lesson = Lesson.objects.filter(id=lesson_id, status=Lesson.Status.PUBLISHED).first()
    if not lesson:
        return _error("الدرس غير موجود أو غير منشور.", 404)
    enr = Enrollment.objects.filter(
        student_profile__membership__user=request.user,
        university_course=lesson.university_course,
        status="active",
    ).first()
    if not enr:
        return _error("أنت غير مسجل في هذا المقرر.", 403)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        payload = {}
    return JsonResponse(mark_lesson_completed(enr, lesson, completed=bool(payload.get("completed", True))))


@require_http_methods(["GET"])
def interactive_library_list_api(request):
    """GET /api/courses/library/items/ — البحث والتصفية في المكتبة المركزية للعناصر المعتمدة."""
    from .services.interactive_library_service import search_library_items
    items = search_library_items(
        query=request.GET.get("q", ""),
        content_type=request.GET.get("content_type", ""),
        category_slug=request.GET.get("category", ""),
        level=request.GET.get("level", ""),
        include_unapproved=False,
    )
    return JsonResponse({"ok": True, "items": items})


@csrf_exempt
@require_http_methods(["POST"])
def interactive_library_recommend_api(request):
    """POST /api/courses/library/recommend/ — اقتراح عناصر تفاعلية مناسبة لبيانات الدرس."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)
    from .services.interactive_library_service import recommend_items_for_lesson
    recs = recommend_items_for_lesson(
        title=payload.get("title", ""),
        description=payload.get("description", ""),
        topic=payload.get("topic", ""),
        objectives=payload.get("objectives") or [],
        skills=payload.get("skills") or [],
        keywords=payload.get("keywords") or [],
        level=payload.get("level", ""),
    )
    return JsonResponse({"ok": True, "recommendations": recs})


@csrf_exempt
@require_http_methods(["GET", "POST"])
def admin_interactive_library_api(request):
    """GET/POST /api/courses/admin/library/items/ — إدارة المكتبة المركزية لمسؤول المنصة فقط."""
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    from .services.interactive_library_service import admin_upsert_library_item, search_library_items
    if request.method == "GET":
        return JsonResponse({"ok": True, "items": search_library_items(include_unapproved=True)})
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)
    res = admin_upsert_library_item(payload=payload, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res, status=201)


@csrf_exempt
@require_http_methods(["PATCH"])
def admin_interactive_library_item_api(request, item_id):
    if not _is_platform_admin(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)
    from .services.interactive_library_service import admin_upsert_library_item
    res = admin_upsert_library_item(item_id=str(item_id), payload=payload, actor=request.user)
    if not res["ok"]:
        return JsonResponse({"ok": False, "error": res["errors"][0], "errors": res["errors"]}, status=res.get("status_code", 400))
    return JsonResponse(res)


