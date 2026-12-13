import json
from django.http import HttpResponse, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.shortcuts import get_object_or_404
from django.core.paginator import Paginator
from django.db.models import Q

from .models import University, UniversityInvitation
from .services.excel_importer import ExcelStudentImporter
from .services.university_admin_service import (
    create_university_with_admin,
    resend_university_invitation,
    accept_university_invitation,
)
from apps.authentication.models import UniversityMembership, StudentProfile


def get_target_university(request, university_id=None):
    """
    Helper to resolve the university for the current request.
    If university_id is provided, look it up.
    Otherwise resolve from authenticated user's membership or fallback to default.
    """
    if university_id:
        return get_object_or_404(University, id=university_id)

    if request.user.is_authenticated:
        # Check if user has an admin or instructor or student membership
        membership = request.user.memberships.select_related("university").first()
        if membership:
            return membership.university

    # Fallback to Yemen University or first active university
    return University.objects.filter(is_active=True).first()


@require_http_methods(["GET"])
def university_list_view(request):
    """Lists universities with quota metrics."""
    universities = University.objects.filter(is_active=True)
    data = []
    for u in universities:
        data.append({
            "id": str(u.id),
            "name": u.name,
            "code": u.code,
            "official_domain": u.official_domain or "",
            "contact_email": u.contact_email or "",
            "student_quota": u.student_quota,
            "current_students_count": u.current_students_count,
            "remaining_quota": u.remaining_quota,
            "is_quota_exceeded": u.is_quota_exceeded,
            "status": u.status,
            "is_active": u.is_active,
        })
    return JsonResponse({"universities": data})


@require_http_methods(["GET"])
def university_detail_view(request, university_id=None):
    """Returns details and quota usage for a university."""
    u = get_target_university(request, university_id)
    if not u:
        return JsonResponse({"error": "الجامعة غير موجودة."}, status=404)

    return JsonResponse({
        "id": str(u.id),
        "name": u.name,
        "code": u.code,
        "description": u.description or "",
        "official_domain": u.official_domain or "",
        "contact_email": u.contact_email or "",
        "student_quota": u.student_quota,
        "current_students_count": u.current_students_count,
        "remaining_quota": u.remaining_quota,
        "is_quota_exceeded": u.is_quota_exceeded,
        "status": u.status,
        "is_active": u.is_active,
    })


@require_http_methods(["GET"])
def download_student_template(request):
    """Streams a pre-formatted Excel template for bulk student provisioning."""
    buffer = ExcelStudentImporter.generate_template()
    response = HttpResponse(
        buffer.getvalue(),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    response["Content-Disposition"] = 'attachment; filename="VCTP_Students_Template.xlsx"'
    return response


@require_http_methods(["GET"])
def university_students_list(request, university_id=None):
    """
    Returns paginated list of students enrolled in the university.
    Supports ?search=, ?department=, ?page=, ?page_size=.
    """
    u = get_target_university(request, university_id)
    if not u:
        return JsonResponse({"error": "الجامعة غير موجودة."}, status=404)

    search = request.GET.get("search", "").strip()
    department = request.GET.get("department", "").strip()
    page_number = request.GET.get("page", 1)
    page_size = min(int(request.GET.get("page_size", 20)), 100)

    queryset = (
        StudentProfile.objects
        .filter(membership__university=u)
        .select_related("membership__user")
        .order_by("-created_at")
    )

    if search:
        queryset = queryset.filter(
            Q(student_number__icontains=search) |
            Q(membership__user__first_name__icontains=search) |
            Q(membership__user__last_name__icontains=search) |
            Q(membership__user__email__icontains=search) |
            Q(membership__user__username__icontains=search)
        )

    if department:
        queryset = queryset.filter(department__icontains=department)

    paginator = Paginator(queryset, page_size)
    page_obj = paginator.get_page(page_number)

    students = []
    for sp in page_obj:
        user = sp.membership.user
        full_name = f"{user.first_name} {user.last_name}".strip() or user.username
        students.append({
            "id": str(sp.id),
            "user_id": str(user.id),
            "academic_number": sp.student_number,
            "username": user.username,
            "full_name": full_name,
            "email": user.email,
            "department": sp.department or "",
            "major": sp.major or "",
            "academic_level": sp.academic_level or "",
            "joined_at": sp.membership.joined_at.isoformat() if sp.membership.joined_at else None,
            "status": sp.membership.status,
            "is_active": user.is_active,
        })

    return JsonResponse({
        "university": {
            "id": str(u.id),
            "name": u.name,
            "code": u.code,
            "student_quota": u.student_quota,
            "current_students_count": u.current_students_count,
            "remaining_quota": u.remaining_quota,
        },
        "total_count": paginator.count,
        "total_pages": paginator.num_pages,
        "current_page": page_obj.number,
        "page_size": page_size,
        "students": students,
    })


@csrf_exempt
@require_http_methods(["POST"])
def bulk_import_students(request, university_id=None):
    """
    Receives an Excel (.xlsx) or CSV file via multipart/form-data,
    enforces university quotas, creates accounts, and returns a detailed report.
    """
    u = get_target_university(request, university_id)
    if not u:
        return JsonResponse({"error": "الجامعة غير محددة أو غير موجودة."}, status=404)

    uploaded_file = request.FILES.get("file")
    if not uploaded_file:
        return JsonResponse({
            "success": False,
            "error": "لم يتم إرسال أي ملف. يرجى رفع ملف Excel أو CSV صالح."
        }, status=400)

    filename = uploaded_file.name.lower()
    if not (filename.endswith(".xlsx") or filename.endswith(".xls") or filename.endswith(".csv")):
        return JsonResponse({
            "success": False,
            "error": "صيغة الملف غير مدعومة. الصيغ المقبولة هي: .xlsx, .csv"
        }, status=400)

    importer = ExcelStudentImporter(u)
    report = importer.process(uploaded_file)

    status_code = 200 if report.get("success") else 400
    return JsonResponse(report, status=status_code)


# ---------------------------------------------------------------------------
# P-01: Create University — مدير المنصة فقط (is_staff=True)
# ---------------------------------------------------------------------------

def _is_platform_admin(request) -> bool:
    """التحقق الصارم من صلاحية مدير المنصة."""
    from .platform_dashboard_views import is_platform_admin_user
    return is_platform_admin_user(request.user)


@csrf_exempt
@require_http_methods(["POST"])
def create_university_view(request):
    """
    POST /api/universities/create/
    إنشاء جامعة جديدة ومسؤولها الأول — مدير المنصة فقط.

    Request Body (JSON):
    {
        "university": {
            "name": "...",
            "code": "...",
            "country": "...",
            "city": "...",
            "contact_email": "...",       // اختياري
            "contact_phone": "...",       // اختياري
            "official_domain": "...",     // اختياري
            "website": "...",             // اختياري
            "description": "..."          // اختياري
        },
        "admin": {
            "first_name": "...",
            "last_name": "...",
            "email": "...",
            "username": "..."             // اختياري — يُولَّد تلقائياً
        },
        "verification": {
            "verified": true,
            "method": "...",              // وسيلة التحقق (مكالمة هاتفية، بريد رسمي...)
            "notes": "..."                // اختياري
        }
    }
    """
    if not _is_platform_admin(request):
        return JsonResponse(
            {"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."},
            status=403
        )

    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"ok": False, "error": "جسم الطلب غير صالح (JSON مطلوب)."},
            status=400
        )

    university_data = payload.get("university", {})
    admin_data = payload.get("admin", {})
    verification_data = payload.get("verification", {})

    result = create_university_with_admin(
        university_data=university_data,
        admin_data=admin_data,
        verification_data=verification_data,
        created_by=request.user,
    )

    if not result["ok"]:
        return JsonResponse({"ok": False, "errors": result["errors"]}, status=400)

    response_data = {
        "ok": True,
        "message": "تم إنشاء الجامعة وحساب المسؤول وتوليد بيانات الدخول الافتراضية بنجاح.",
        "university_id": result["university_id"],
        "university_code": result["university_code"],
        "university_name": result["university_name"],
        "admin_username": result["admin_username"],
        "admin_user_id": result["admin_user_id"],
        "admin_email": result["admin_email"],
        "default_password": result["default_password"],
    }
    return JsonResponse(response_data, status=201)


@csrf_exempt
@require_http_methods(["POST"])
def resend_invitation_view(request, university_id):
    """
    POST /api/universities/<uuid>/resend-invitation/
    إعادة إصدار دعوة التفعيل — مدير المنصة فقط.
    """
    if not _is_platform_admin(request):
        return JsonResponse(
            {"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."},
            status=403
        )

    result = resend_university_invitation(
        university_id=str(university_id),
        issued_by=request.user,
    )

    if not result["ok"]:
        return JsonResponse({"ok": False, "errors": result["errors"]}, status=400)

    return JsonResponse({
        "ok": True,
        "message": "تم إعادة إصدار دعوة التفعيل بنجاح.",
        "invitation_id": result["invitation_id"],
        "invitation_expires_at": result["invitation_expires_at"],
        "admin_email": result["admin_email"],
        "_dev_invitation_token": result["invitation_token"],
    })


@csrf_exempt
@require_http_methods(["POST"])
def accept_invitation_view(request):
    """
    POST /api/universities/accept-invitation/
    قبول دعوة التفعيل وتعيين كلمة المرور — عام (لا يشترط تسجيل دخول).

    Request Body (JSON):
    {
        "token": "...",
        "password": "..."
    }
    """
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"ok": False, "error": "جسم الطلب غير صالح (JSON مطلوب)."},
            status=400
        )

    raw_token = payload.get("token", "").strip()
    password = payload.get("password", "")

    if not raw_token:
        return JsonResponse(
            {"ok": False, "errors": ["رمز الدعوة مطلوب."]},
            status=400
        )

    result = accept_university_invitation(raw_token=raw_token, password=password)

    if not result["ok"]:
        return JsonResponse({"ok": False, "errors": result["errors"]}, status=400)

    return JsonResponse({
        "ok": True,
        "message": "تم تفعيل حساب مسؤول الجامعة بنجاح.",
        "university_code": result["university_code"],
        "university_name": result["university_name"],
        "username": result["username"],
    })


@require_http_methods(["GET"])
def university_list_admin_view(request):
    """
    GET /api/universities/admin/
    قائمة كاملة بالجامعات لمدير المنصة (التشغيلية والمؤرشفة) مع إحصاءات التجميع
    ودعم البحث في الاسم، الرمز، اسم المسؤول، والبريد الإلكتروني للمسؤول (VCTPL-UX-PA-002).
    """
    if not _is_platform_admin(request):
        return JsonResponse(
            {"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."},
            status=403
        )

    from django.db.models import Sum
    from django.utils import timezone
    from datetime import timedelta
    from apps.courses.models import Course
    from apps.lab_orchestrator.models import DockerHost, LabSession, ResourceReservation

    page_number = request.GET.get("page", 1)
    page_size = min(int(request.GET.get("page_size", 50)), 100)
    search = request.GET.get("search", "").strip()
    status_filter = request.GET.get("status", "").strip().lower()
    section_filter = request.GET.get("section", "").strip().lower()  # operational | archived | all
    sort_by = request.GET.get("sort", "name").strip()

    queryset = University.objects.all()

    if section_filter == "operational":
        queryset = queryset.filter(status__in=[University.Status.ACTIVE, University.Status.SUSPENDED])
    elif section_filter == "archived":
        queryset = queryset.filter(status=University.Status.ARCHIVED)

    if status_filter in (University.Status.ACTIVE, University.Status.SUSPENDED, University.Status.ARCHIVED):
        queryset = queryset.filter(status=status_filter)

    if search:
        queryset = queryset.filter(
            Q(name__icontains=search) |
            Q(code__icontains=search) |
            Q(country__icontains=search) |
            Q(city__icontains=search) |
            Q(
                members__membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
                members__user__email__icontains=search,
            ) |
            Q(
                members__membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
                members__user__first_name__icontains=search,
            ) |
            Q(
                members__membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
                members__user__last_name__icontains=search,
            ) |
            Q(
                members__membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
                members__user__username__icontains=search,
            )
        ).distinct()

    sort_map = {
        "name": "name",
        "-name": "-name",
        "created_at": "created_at",
        "-created_at": "-created_at",
        "status": "status",
    }
    queryset = queryset.order_by(sort_map.get(sort_by, "name"))

    primary_host = DockerHost.objects.filter(is_active=True).first()
    platform_cpu_budget = (
        float(primary_host.effective_cpu_budget)
        if primary_host and float(primary_host.total_cpu_cores) > 0
        else None
    )

    # إحصاءات المنصة العامة لقسم الجامعات
    all_unis = University.objects.all()
    total_universities = all_unis.count()
    active_universities = all_unis.filter(status=University.Status.ACTIVE).count()
    suspended_universities = all_unis.filter(status=University.Status.SUSPENDED).count()
    archived_universities = all_unis.filter(status=University.Status.ARCHIVED).count()
    newly_added_30d = all_unis.filter(created_at__gte=timezone.now() - timedelta(days=30)).count()

    total_active_students = (
        UniversityMembership.objects.filter(
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
            user__is_active=True,
            university__status=University.Status.ACTIVE,
        )
        .values("user_id")
        .distinct()
        .count()
    )
    total_active_instructors = (
        UniversityMembership.objects.filter(
            membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
            status=UniversityMembership.Status.ACTIVE,
            user__is_active=True,
        )
        .values("user_id")
        .distinct()
        .count()
    )
    total_courses = Course.objects.count()

    paginator = Paginator(queryset, page_size)
    page_obj = paginator.get_page(page_number)

    universities = []
    for u in page_obj:
        admin_info = None
        admin_mem = UniversityMembership.objects.filter(
            university=u,
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        ).select_related("user").first()
        if admin_mem:
            admin_info = {
                "user_id": str(admin_mem.user.id),
                "username": admin_mem.user.username,
                "email": admin_mem.user.email,
                "full_name": f"{admin_mem.user.first_name} {admin_mem.user.last_name}".strip() or admin_mem.user.username,
                "is_active": admin_mem.user.is_active,
                "membership_status": admin_mem.status,
            }

        active_students = (
            UniversityMembership.objects.filter(
                university=u,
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
                university=u,
                membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
                status=UniversityMembership.Status.ACTIVE,
                user__is_active=True,
            )
            .values("user_id")
            .distinct()
            .count()
        )
        courses_count = Course.objects.filter(university=u).count()
        active_sessions_count = LabSession.objects.filter(
            enrollment__university_course__university=u,
            status=LabSession.LifecycleStatus.RUNNING,
        ).count()

        resource_usage_percent = None
        if platform_cpu_budget and platform_cpu_budget > 0:
            cpu_sum = ResourceReservation.objects.filter(
                session__enrollment__university_course__university=u,
                status__in=[ResourceReservation.Status.RESERVED, ResourceReservation.Status.ACTIVE],
            ).aggregate(cpu=Sum("reserved_cpu_cores"))["cpu"]
            resource_usage_percent = round((float(cpu_sum or 0) / platform_cpu_budget) * 100, 1)

        universities.append({
            "id": str(u.id),
            "name": u.name,
            "code": u.code,
            "country": u.country,
            "city": u.city,
            "contact_email": u.contact_email or "",
            "contact_phone": u.contact_phone or "",
            "official_domain": u.official_domain or "",
            "website": u.website or "",
            "logo_url": u.logo.url if u.logo else None,
            "student_quota": u.student_quota,
            "current_students_count": active_students,
            "active_instructors_count": active_instructors,
            "courses_count": courses_count,
            "active_sessions_count": active_sessions_count,
            "resource_usage_percent": resource_usage_percent,
            "remaining_quota": max(0, u.student_quota - active_students),
            "is_quota_exceeded": active_students >= u.student_quota,
            "status": u.status,
            "is_active": u.is_active,
            "created_at": u.created_at.isoformat(),
            "admin": admin_info,
        })

    # دعم الترتيب حسب الحقول المحسوبة عند الطلب
    if sort_by == "-students":
        universities.sort(key=lambda x: x["current_students_count"], reverse=True)
    elif sort_by == "-courses":
        universities.sort(key=lambda x: x["courses_count"], reverse=True)
    elif sort_by == "-resources":
        universities.sort(key=lambda x: x["resource_usage_percent"] or -1, reverse=True)

    return JsonResponse({
        "ok": True,
        "total_count": paginator.count,
        "total_pages": paginator.num_pages,
        "current_page": page_obj.number,
        "page_size": page_size,
        "stats": {
            "total_universities": total_universities,
            "active_universities": active_universities,
            "suspended_universities": suspended_universities,
            "archived_universities": archived_universities,
            "newly_added_30d": newly_added_30d,
            "total_active_students": total_active_students,
            "total_active_instructors": total_active_instructors,
            "total_courses": total_courses,
        },
        "universities": universities,
    })


# ---------------------------------------------------------------------------
# VCTPL-IMP-PA-002: University Detail & Lifecycle Endpoints
# ---------------------------------------------------------------------------

@require_http_methods(["GET"])
def university_admin_detail_view(request, university_id):
    """GET /api/universities/admin/<uuid>/ — تفاصيل الجامعة لمدير المنصة."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    from .services.university_lifecycle_service import get_university_detail_data
    u = get_object_or_404(University, id=university_id)
    return JsonResponse(get_university_detail_data(u))


@require_http_methods(["GET"])
def university_history_view(request, university_id):
    """GET /api/universities/admin/<uuid>/history/ — السجل التاريخي المفصول منطقياً."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    from .services.university_lifecycle_service import get_university_history
    u = get_object_or_404(University, id=university_id)
    action_filter = request.GET.get("action", "").strip()
    outcome_filter = request.GET.get("outcome", "").strip()
    return JsonResponse(get_university_history(u, action_filter=action_filter, outcome_filter=outcome_filter))


@csrf_exempt
@require_http_methods(["POST", "PATCH"])
def university_update_view(request, university_id):
    """POST/PATCH /api/universities/admin/<uuid>/update/ — P-02."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)

    from .services.university_lifecycle_service import update_university_info
    u = get_object_or_404(University, id=university_id)
    res = update_university_info(u, name=payload.get("name"), city=payload.get("city"), actor=request.user)
    return JsonResponse(res, status=200 if res["ok"] else 400)


@csrf_exempt
@require_http_methods(["POST"])
def university_suspend_view(request, university_id):
    """POST /api/universities/admin/<uuid>/suspend/ — P-03."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)

    from .services.university_lifecycle_service import suspend_university
    u = get_object_or_404(University, id=university_id)
    res = suspend_university(
        u,
        reason=payload.get("reason", ""),
        session_policy=payload.get("session_policy", ""),
        actor=request.user,
    )
    return JsonResponse(res, status=200 if res["ok"] else 400)


@csrf_exempt
@require_http_methods(["POST"])
def university_activate_view(request, university_id):
    """POST /api/universities/admin/<uuid>/activate/ — P-03."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    from .services.university_lifecycle_service import activate_university
    u = get_object_or_404(University, id=university_id)
    res = activate_university(u, actor=request.user)
    return JsonResponse(res, status=200 if res["ok"] else 400)


@csrf_exempt
@require_http_methods(["POST"])
def university_archive_view(request, university_id):
    """POST /api/universities/admin/<uuid>/archive/ — P-04."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)

    from .services.university_lifecycle_service import archive_university
    u = get_object_or_404(University, id=university_id)
    res = archive_university(u, reason=payload.get("reason", ""), actor=request.user)
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


@csrf_exempt
@require_http_methods(["POST"])
def university_restore_view(request, university_id):
    """POST /api/universities/admin/<uuid>/restore/ — P-04."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)

    from .services.university_lifecycle_service import restore_university
    u = get_object_or_404(University, id=university_id)
    res = restore_university(u, approvals=payload, actor=request.user)
    return JsonResponse(res, status=200 if res["ok"] else 400)


@csrf_exempt
@require_http_methods(["POST"])
def university_reset_admin_password_view(request, university_id):
    """POST /api/universities/admin/<uuid>/reset-admin-password/ — P-06."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    from .services.university_lifecycle_service import reset_university_admin_password
    u = get_object_or_404(University, id=university_id)
    res = reset_university_admin_password(u, actor=request.user)
    return JsonResponse(res, status=200 if res["ok"] else 400)


@csrf_exempt
@require_http_methods(["POST"])
def university_general_settings_view(request, university_id):
    """POST /api/universities/admin/<uuid>/general-settings/ — VCTPL-UX-PA-002-S01."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)

    from .services.university_lifecycle_service import update_general_settings
    u = get_object_or_404(University, id=university_id)
    res = update_general_settings(
        u,
        name=payload.get("name"),
        city=payload.get("city"),
        student_quota=payload.get("student_quota"),
        quota_reason=payload.get("quota_reason", ""),
        expected_updated_at=payload.get("expected_updated_at"),
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


@csrf_exempt
@require_http_methods(["POST"])
def university_restore_quota_view(request, university_id):
    """POST /api/universities/admin/<uuid>/restore-quota/ — VCTPL-UX-PA-002-S01."""
    if not _is_platform_admin(request):
        return JsonResponse({"ok": False, "error": "هذه العملية مخصصة لمدير المنصة فقط."}, status=403)
    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        payload = {}

    from .services.university_lifecycle_service import restore_default_student_quota
    u = get_object_or_404(University, id=university_id)
    res = restore_default_student_quota(
        u,
        reason=payload.get("reason", "استعادة القيمة الافتراضية المعتمدة (150)"),
        expected_updated_at=payload.get("expected_updated_at"),
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


# ---------------------------------------------------------------------------
# VCTPL-UX-PA-002-S02 & P-02: University Profile Image & Visual Identity
# ---------------------------------------------------------------------------

def _resolve_authorized_university_for_branding(request, university_id=None):
    """
    حارس عزل المستأجرين والصلاحيات لإدارة الصور والهوية البصرية:
    - مدير المنصة: يمكنه إدارة أي جامعة.
    - مسؤول الجامعة: يمكنه إدارة جامعته فقط (يرفض 403 لأي جامعة أخرى).
    """
    if not request.user.is_authenticated:
        return None, JsonResponse({"ok": False, "error": "يجب تسجيل الدخول أولاً."}, status=401)

    if _is_platform_admin(request):
        u = get_target_university(request, university_id)
        if not u:
            return None, JsonResponse({"ok": False, "error": "الجامعة غير موجودة."}, status=404)
        return u, None

    admin_mem = (
        UniversityMembership.objects.filter(
            user=request.user,
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
            status=UniversityMembership.Status.ACTIVE,
        )
        .select_related("university")
        .first()
    )
    if not admin_mem:
        return None, JsonResponse(
            {"ok": False, "error": "هذه العملية مخصصة لمدير المنصة أو مسؤول الجامعة فقط."},
            status=403,
        )

    if university_id and str(admin_mem.university_id) != str(university_id):
        return None, JsonResponse(
            {"ok": False, "error": "غير مصرح لك بالوصول إلى إعدادات جامعة أخرى."},
            status=403,
        )

    return admin_mem.university, None


@csrf_exempt
@require_http_methods(["GET", "POST", "DELETE"])
def university_profile_image_view(request, university_id=None):
    """
    GET/POST/DELETE /api/universities/<uuid|current>/profile-image/
    رفع أو إزالة صورة الجامعة المؤسسية (University.logo).
    """
    u, err_resp = _resolve_authorized_university_for_branding(request, university_id)
    if err_resp:
        return err_resp

    from .services.university_branding_service import (
        get_branding_payload,
        update_university_profile_image,
    )

    if request.method == "GET":
        return JsonResponse({"ok": True, "branding": get_branding_payload(u)})

    remove = request.method == "DELETE" or request.POST.get("remove") in ("1", "true", "True")
    if not remove and request.content_type and "application/json" in request.content_type:
        try:
            body = json.loads(request.body or b"{}")
            remove = bool(body.get("remove", False))
        except (json.JSONDecodeError, UnicodeDecodeError):
            pass

    image_file = request.FILES.get("image") or request.FILES.get("file") or request.FILES.get("logo")
    res = update_university_profile_image(
        u,
        image_file=image_file,
        remove=remove,
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


@require_http_methods(["GET"])
def university_branding_detail_view(request, university_id=None):
    """GET /api/universities/<uuid|current>/branding/"""
    u, err_resp = _resolve_authorized_university_for_branding(request, university_id)
    if err_resp:
        return err_resp

    from .services.university_branding_service import get_branding_payload
    return JsonResponse({"ok": True, "branding": get_branding_payload(u)})


@csrf_exempt
@require_http_methods(["POST"])
def university_branding_draft_view(request, university_id=None):
    """POST /api/universities/<uuid|current>/branding/draft/ (multipart/form-data or JSON)."""
    u, err_resp = _resolve_authorized_university_for_branding(request, university_id)
    if err_resp:
        return err_resp

    if request.content_type and "application/json" in request.content_type:
        try:
            data = json.loads(request.body or b"{}")
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"ok": False, "error": "جسم الطلب غير صالح."}, status=400)
        get_val = data.get
    else:
        get_val = request.POST.get

    from .services.university_branding_service import save_branding_draft

    res = save_branding_draft(
        u,
        primary_color=get_val("primary_color"),
        secondary_color=get_val("secondary_color"),
        accent_color=get_val("accent_color"),
        brand_logo_file=request.FILES.get("brand_logo"),
        cover_image_file=request.FILES.get("cover_image"),
        remove_brand_logo=str(get_val("remove_brand_logo", "")).lower() in ("1", "true"),
        remove_cover_image=str(get_val("remove_cover_image", "")).lower() in ("1", "true"),
        expected_updated_at=get_val("expected_updated_at"),
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


@csrf_exempt
@require_http_methods(["POST"])
def university_branding_publish_view(request, university_id=None):
    """POST /api/universities/<uuid|current>/branding/publish/"""
    u, err_resp = _resolve_authorized_university_for_branding(request, university_id)
    if err_resp:
        return err_resp

    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        payload = {}

    from .services.university_branding_service import publish_branding
    res = publish_branding(
        u,
        expected_updated_at=payload.get("expected_updated_at"),
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)


@csrf_exempt
@require_http_methods(["POST"])
def university_branding_restore_view(request, university_id=None):
    """POST /api/universities/<uuid|current>/branding/restore/"""
    u, err_resp = _resolve_authorized_university_for_branding(request, university_id)
    if err_resp:
        return err_resp

    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        payload = {}

    from .services.university_branding_service import restore_default_branding
    res = restore_default_branding(
        u,
        reason=payload.get("reason", ""),
        expected_updated_at=payload.get("expected_updated_at"),
        actor=request.user,
    )
    status_code = 200 if res["ok"] else res.get("status_code", 400)
    return JsonResponse(res, status=status_code)
