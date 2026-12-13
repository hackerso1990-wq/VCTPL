import json
from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .models import Permission, User


def _serialize_user(user):
    """استخراج بيانات المستخدم وأدواره وصلاحياته وسياقه الأكاديمي."""
    memberships_data = []
    for m in user.memberships.select_related("university").all():
        memberships_data.append({
            "id": str(m.id),
            "university": {
                "id": str(m.university.id),
                "code": m.university.code,
                "name": m.university.name,
                "status": m.university.status,
            },
            "membership_type": m.membership_type,
            "status": m.status,
            "joined_at": m.joined_at.isoformat() if m.joined_at else None,
        })

    roles_data = []
    user_roles = user.roles.select_related("role", "university").all()
    for ur in user_roles:
        roles_data.append({
            "id": str(ur.role.id),
            "name": ur.role.name,
            "code": ur.role.code,
            "is_system_role": ur.role.is_system_role,
            "university_code": ur.university.code if ur.university else None,
        })

    role_ids = [ur.role_id for ur in user_roles]
    permissions_list = list(
        Permission.objects.filter(roles__role_id__in=role_ids)
        .distinct()
        .values_list("code", flat=True)
    )

    # جلب ملف الطالب النشط إن وجد
    student_profile = None
    student_mem = (
        user.memberships.filter(membership_type="student", status="active")
        .select_related("student_profile")
        .first()
    )
    if student_mem and hasattr(student_mem, "student_profile"):
        sp = student_mem.student_profile
        student_profile = {
            "id": str(sp.id),
            "student_number": sp.student_number,
            "department": sp.department,
            "academic_level": sp.academic_level,
            "university_code": student_mem.university.code,
        }

    # جلب ملف المدرس النشط إن وجد
    instructor_profile = None
    inst_mem = (
        user.memberships.filter(membership_type="instructor", status="active")
        .select_related("instructor_profile")
        .first()
    )
    if inst_mem and hasattr(inst_mem, "instructor_profile"):
        ip = inst_mem.instructor_profile
        instructor_profile = {
            "id": str(ip.id),
            "employee_number": ip.employee_number,
            "department": ip.department,
            "job_title": ip.job_title,
            "university_code": inst_mem.university.code,
        }

    # جلب الهوية البصرية المنشورة للجامعة لغير مدير المنصة (S02 §13)
    university_branding = None
    is_pa = user.is_superuser or any(
        r["code"] in ("platform_admin", "admin", "system_admin") for r in roles_data
    )
    if not is_pa:
        active_mem = (
            user.memberships.filter(status="active").select_related("university").first()
        )
        if active_mem:
            from apps.universities.services.university_branding_service import (
                get_active_portal_branding,
            )
            university_branding = get_active_portal_branding(active_mem.university)

    return {
        "id": str(user.id),
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "memberships": memberships_data,
        "roles": roles_data,
        "permissions": permissions_list,
        "student_profile": student_profile,
        "instructor_profile": instructor_profile,
        "university_branding": university_branding,
    }


def _authenticate_by_identifier(request, identifier: str, password: str):
    """المصادقة باستخدام اسم المستخدم أو البريد الإلكتروني."""
    user = authenticate(request, username=identifier, password=password)
    if user is None and "@" in identifier:
        matched_user = User.objects.filter(email__iexact=identifier).first()
        if matched_user:
            user = authenticate(request, username=matched_user.username, password=password)
    return user


@csrf_exempt
@ensure_csrf_cookie
@require_http_methods(["POST"])
def login_view(request):
    """تسجيل الدخول وإرجاع بيانات المستخدم والجلسة."""
    try:
        if request.content_type == "application/json":
            payload = json.loads(request.body or b"{}")
        else:
            payload = request.POST
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse(
            {"ok": False, "error": "جسم الطلب غير صالح (JSON مطلوب)."},
            status=400,
        )

    username = payload.get("username", "").strip()
    password = payload.get("password", "")

    if not username or not password:
        return JsonResponse(
            {"ok": False, "error": "اسم المستخدم وكلمة المرور مطلوبان."},
            status=400,
        )

    user = _authenticate_by_identifier(request, username, password)

    if user is None:
        return JsonResponse(
            {"ok": False, "error": "بيانات الاعتماد غير صحيحة."},
            status=401,
        )

    if not user.is_active:
        return JsonResponse(
            {"ok": False, "error": "هذا الحساب موقوف أو غير مفعّل."},
            status=403,
        )

    login(request, user)
    from django.middleware.csrf import get_token
    token = get_token(request)

    return JsonResponse({
        "ok": True,
        "message": "تم تسجيل الدخول بنجاح.",
        "user": _serialize_user(user),
        "csrfToken": token,
    })


@require_http_methods(["POST"])
def logout_view(request):
    """تسجيل خروج المستخدم الحالي وإبطال جلسته."""
    if request.user.is_authenticated:
        logout(request)
    return JsonResponse({
        "ok": True,
        "message": "تم تسجيل الخروج بنجاح.",
    })


@ensure_csrf_cookie
@require_http_methods(["GET"])
def me_view(request):
    """جلب بيانات وصلاحيات المستخدم المسجل حالياً."""
    if not request.user.is_authenticated:
        return JsonResponse(
            {"ok": False, "error": "يلزم تسجيل الدخول للوصول إلى هذا المورد."},
            status=401,
        )

    from django.middleware.csrf import get_token
    return JsonResponse({
        "ok": True,
        "user": _serialize_user(request.user),
        "csrfToken": get_token(request),
    })


@ensure_csrf_cookie
@require_http_methods(["GET"])
def csrf_token_view(request):
    """إرجاع رمز الحماية CSRF وضمان تعيين الكوكي في المتصفح."""
    from django.middleware.csrf import get_token
    token = get_token(request)
    return JsonResponse({
        "ok": True,
        "csrfToken": token,
    })


def login_page(request):
    """عرض صفحة تسجيل الدخول أو معالجة الدخول للواجهة المرئية."""
    if request.user.is_authenticated:
        next_url = request.GET.get("next") or "/student/"
        return redirect(next_url)

    error = None
    if request.method == "POST":
        username = request.POST.get("username", "").strip()
        password = request.POST.get("password", "")
        next_url = request.POST.get("next") or request.GET.get("next") or "/student/"

        if not username or not password:
            error = "يرجى إدخال اسم المستخدم وكلمة المرور."
        else:
            user = _authenticate_by_identifier(request, username, password)
            if user is None:
                error = "بيانات الاعتماد غير صحيحة، يرجى المحاولة مجددًا."
            elif not user.is_active:
                error = "هذا الحساب موقوف أو غير مفعّل."
            else:
                login(request, user)
                return redirect(next_url)

    return render(request, "authentication/login.html", {
        "error": error,
        "next": request.GET.get("next", "/student/"),
    })


def logout_page(request):
    """تسجيل الخروج وإعادة التوجيه لصفحة الدخول."""
    if request.user.is_authenticated:
        logout(request)
    return redirect("/login/")


@require_http_methods(["GET"])
def notifications_list_view(request):
    """GET /api/auth/notifications/ — قائمة إشعارات المستخدم الحالي."""
    if not request.user.is_authenticated:
        return JsonResponse({"ok": False, "error": "يجب تسجيل الدخول."}, status=401)
    from .models import Notification
    qs = Notification.objects.filter(recipient=request.user).order_by("-created_at")[:50]
    items = [
        {
            "id": str(n.id),
            "notification_type": n.notification_type,
            "title": n.title,
            "message": n.message,
            "entity_type": n.entity_type,
            "entity_id": n.entity_id,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in qs
    ]
    unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
    return JsonResponse({"ok": True, "notifications": items, "unread_count": unread_count})


@csrf_exempt
@require_http_methods(["POST"])
def notification_mark_read_view(request, notification_id):
    if not request.user.is_authenticated:
        return JsonResponse({"ok": False, "error": "يجب تسجيل الدخول."}, status=401)
    from .models import Notification
    Notification.objects.filter(id=notification_id, recipient=request.user).update(is_read=True)
    return JsonResponse({"ok": True})


@csrf_exempt
@require_http_methods(["POST"])
def notifications_mark_all_read_view(request):
    if not request.user.is_authenticated:
        return JsonResponse({"ok": False, "error": "يجب تسجيل الدخول."}, status=401)
    from .models import Notification
    Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    return JsonResponse({"ok": True})
