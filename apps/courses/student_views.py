import uuid
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import Http404, HttpResponseForbidden
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone

from apps.authentication.models import StudentProfile
from apps.courses.models import Course, Enrollment, UniversityCourse
from apps.lab_orchestrator.models import (
    LabAssignment,
    LabContainerNode,
    LabScenario,
    LabSession,
)


def home_redirect(request):
    """إعادة توجيه الصفحة الرئيسية إلى لوحة الطالب أو صفحة الدخول."""
    if request.user.is_authenticated:
        return redirect("student:dashboard")
    return redirect("login_page")


def _get_student_profile(user):
    """جلب ملف الطالب النشط للمستخدم الحالي."""
    if not user.is_authenticated:
        return None
    return (
        StudentProfile.objects.filter(
            membership__user=user,
            membership__status="active",
        )
        .select_related("membership__university", "membership__user")
        .first()
    )


def student_dashboard(request):
    """لوحة التحكم الرئيسية للطالب."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)

    enrollments = []
    assignments = []
    recent_sessions = []
    courses_count = 0
    assignments_count = 0
    running_labs_count = 0

    if student_profile:
        enrollments = list(
            Enrollment.objects.filter(
                student_profile=student_profile,
                status="active",
            ).select_related(
                "university_course__course",
                "university_course__university",
            ).order_by("university_course__course__code")
        )
        courses_count = len(enrollments)

        assignments = list(
            LabAssignment.objects.filter(
                university_course__enrolled_students__student_profile=student_profile,
                university_course__enrolled_students__status="active",
                status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
            )
            .select_related(
                "university_course__course",
                "lab_scenario__lab",
            )
            .order_by("-created_at")
            .distinct()[:6]
        )
        assignments_count = LabAssignment.objects.filter(
            university_course__enrolled_students__student_profile=student_profile,
            university_course__enrolled_students__status="active",
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        ).distinct().count()

        recent_sessions = list(
            LabSession.objects.filter(
                enrollment__student_profile=student_profile
            )
            .select_related(
                "lab_assignment__lab_scenario__lab",
                "lab_scenario",
                "enrollment__university_course__course",
            )
            .order_by("-created_at")[:6]
        )

        running_labs_count = LabSession.objects.filter(
            enrollment__student_profile=student_profile,
            status=LabSession.LifecycleStatus.RUNNING,
        ).count()

    context = {
        "student_profile": student_profile,
        "enrollments": enrollments,
        "assignments": assignments,
        "recent_sessions": recent_sessions,
        "courses_count": courses_count,
        "assignments_count": assignments_count,
        "running_labs_count": running_labs_count,
        "active_tab": "dashboard",
    }
    return render(request, "student/dashboard.html", context)


def student_courses_page(request):
    """صفحة استعراض المقررات المسجل بها الطالب."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)
    courses_data = []

    if student_profile:
        enrollments = (
            Enrollment.objects.filter(
                student_profile=student_profile,
                status="active",
            )
            .select_related(
                "university_course__course",
                "university_course__university",
            )
            .order_by("university_course__course__code")
        )

        for enr in enrollments:
            uc = enr.university_course
            active_assignments_count = LabAssignment.objects.filter(
                university_course=uc,
                status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
            ).count()

            courses_data.append({
                "enrollment_id": str(enr.id),
                "course_id": str(uc.course.id),
                "code": uc.course.code,
                "title": uc.course.title,
                "description": uc.course.description,
                "section_code": uc.section_code,
                "term": uc.term,
                "academic_year": uc.academic_year,
                "university_name": uc.university.name,
                "assignments_count": active_assignments_count,
            })

    context = {
        "student_profile": student_profile,
        "courses": courses_data,
        "active_tab": "courses",
    }
    return render(request, "student/courses.html", context)


def student_assignments_page(request):
    """صفحة استعراض التكليفات المعملية المتاحة للطالب."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)
    course_filter = request.GET.get("course_id")

    assignments_qs = LabAssignment.objects.none()
    filtered_course = None

    if student_profile:
        base_qs = LabAssignment.objects.filter(
            university_course__enrolled_students__student_profile=student_profile,
            university_course__enrolled_students__status="active",
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        ).select_related(
            "university_course__course",
            "lab_scenario__lab",
        ).order_by("-created_at").distinct()

        if course_filter:
            try:
                course_uuid = uuid.UUID(course_filter)
                # التحقق الأمني: هل الطالب مسجل في هذا المقرر بالفعل؟
                is_enrolled = Enrollment.objects.filter(
                    student_profile=student_profile,
                    university_course__course_id=course_uuid,
                    status="active",
                ).exists()
                if not is_enrolled:
                    return HttpResponseForbidden("غير مصرح لك باستعراض تكليفات مقرر غير مسجل به.")
                base_qs = base_qs.filter(university_course__course_id=course_uuid)
                filtered_course = Course.objects.filter(pk=course_uuid).first()
            except (ValueError, TypeError):
                pass

        assignments_qs = base_qs

    # إرفاق حالة آخر جلسة لكل تكليف
    assignments_data = []
    for assign in assignments_qs:
        latest_session = None
        if student_profile:
            latest_session = LabSession.objects.filter(
                enrollment__student_profile=student_profile,
                lab_assignment=assign,
            ).order_by("-created_at").first()

        assignments_data.append({
            "assignment": assign,
            "latest_session": latest_session,
        })

    context = {
        "student_profile": student_profile,
        "assignments_data": assignments_data,
        "filtered_course": filtered_course,
        "active_tab": "assignments",
    }
    return render(request, "student/assignments.html", context)


def student_assignment_detail_page(request, assignment_id):
    """صفحة تفاصيل التكليف المعملي وبدء ومتابعة الجلسة الحية."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)
    if not student_profile:
        return HttpResponseForbidden("لا تملك ملف طالب نشط في المنصة.")

    # التحقق من أن التكليف متاح ومنشور وفي مقرر مسجل به الطالب
    assignment = (
        LabAssignment.objects.filter(
            pk=assignment_id,
            university_course__enrolled_students__student_profile=student_profile,
            university_course__enrolled_students__status="active",
            status__in=[LabAssignment.Status.PUBLISHED, "PUBLISHED"],
        )
        .select_related(
            "university_course__course",
            "university_course__university",
            "lab_scenario__lab",
        )
        .first()
    )

    if assignment is None:
        raise Http404("التكليف غير موجود أو ليس لديك صلاحية للوصول إليه.")

    # جلب مكونات السيناريو
    components = list(
        assignment.lab_scenario.components.all().order_by("component_name")
    )

    # جلب آخر جلسة نشطة أو حديثة للطالب لهذا التكليف
    latest_session = (
        LabSession.objects.filter(
            enrollment__student_profile=student_profile,
            lab_assignment=assignment,
        )
        .prefetch_related("runtime_nodes__component")
        .order_by("-created_at")
        .first()
    )

    context = {
        "student_profile": student_profile,
        "assignment": assignment,
        "scenario": assignment.lab_scenario,
        "components": components,
        "latest_session": latest_session,
        "active_tab": "assignments",
    }
    return render(request, "student/assignment_detail.html", context)


def student_labs_page(request):
    """صفحة استعراض جلسات المختبر وسجل النشاط للطالب."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)
    sessions = []

    if student_profile:
        sessions = list(
            LabSession.objects.filter(
                enrollment__student_profile=student_profile
            )
            .select_related(
                "lab_assignment__university_course__course",
                "lab_assignment__lab_scenario__lab",
                "lab_scenario",
            )
            .prefetch_related("runtime_nodes__component")
            .order_by("-created_at")
        )

    context = {
        "student_profile": student_profile,
        "sessions": sessions,
        "active_tab": "labs",
    }
    return render(request, "student/labs.html", context)


def student_lab_terminal_page(request, session_id):
    """صفحة الطرفية التفاعلية للجلسة مع التحقق الصارم من ملكية الطالب للجلسة."""
    if not request.user.is_authenticated:
        return redirect(f"/login/?next={request.path}")

    student_profile = _get_student_profile(request.user)
    if not student_profile:
        return HttpResponseForbidden("لا تملك ملف طالب نشط.")

    session = (
        LabSession.objects.filter(
            pk=session_id,
            enrollment__student_profile=student_profile,
        )
        .select_related(
            "lab_scenario__lab",
            "enrollment__university_course__course",
            "lab_assignment",
        )
        .first()
    )

    if session is None:
        raise Http404("الجلسة غير موجودة أو لا تملك صلاحية الوصول إليها.")

    nodes = list(
        LabContainerNode.objects.filter(lab_session=session)
        .select_related("component")
        .order_by("component__component_name")
    )

    context = {
        "session_id": str(session.id),
        "assignment_id": str(session.lab_assignment_id) if session.lab_assignment else "",
        "scenario_title": session.lab_scenario.title,
        "course_title": session.enrollment.university_course.course.title,
        "course_code": session.enrollment.university_course.course.code,
        "session_status": session.status,
        "expires_at": session.expires_at.isoformat() if session.expires_at else "",
        "nodes": nodes,
        "student_profile": student_profile,
        "active_tab": "labs",
    }
    return render(request, "lab_terminal.html", context)
