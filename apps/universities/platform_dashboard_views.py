"""
Platform Administrator Dashboard Views — VCTPL-UX-PA-001
===========================================================
نقاط نهاية مستقلة لكل مجموعة بيانات، محمية بصلاحية مدير المنصة فقط.
"""
from functools import wraps
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods

from apps.authentication.models import UniversityMembership
from .services.platform_dashboard_service import (
    get_overview_metrics,
    get_labs_and_resources_metrics,
    get_platform_health,
    get_platform_alerts,
    get_recent_activities,
)


def is_platform_admin_user(user) -> bool:
    """
    التحقق الصارم من صلاحية مدير المنصة (Platform Administrator) على الخادم.
    """
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    if user.roles.filter(
        role__code__in=["platform_admin", "admin", "system_admin"]
    ).exists():
        return True
    # السماح لـ is_staff فقط إذا لم يكن حساب طالب
    if user.is_staff and not user.memberships.filter(
        membership_type=UniversityMembership.MembershipType.STUDENT
    ).exists():
        return True
    return False


def require_platform_admin(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse(
                {"ok": False, "error": "يلزم تسجيل الدخول للوصول إلى هذا المورد."},
                status=401,
            )
        if not is_platform_admin_user(request.user):
            return JsonResponse(
                {"ok": False, "error": "هذا المورد مخصص لمدير المنصة فقط."},
                status=403,
            )
        return view_func(request, *args, **kwargs)

    return _wrapped


@require_http_methods(["GET"])
@require_platform_admin
def overview_view(request):
    """
    GET /api/platform-dashboard/overview/?period=30d&start=...&end=...&refresh=1
    مؤشرات الجامعات والنشاط الأكاديمي الإجمالي.
    """
    period = request.GET.get("period", "30d")
    start_str = request.GET.get("start")
    end_str = request.GET.get("end")
    bypass_cache = request.GET.get("refresh") == "1"

    data = get_overview_metrics(
        period=period,
        start_str=start_str,
        end_str=end_str,
        bypass_cache=bypass_cache,
    )
    return JsonResponse(data)


@require_http_methods(["GET"])
@require_platform_admin
def labs_resources_view(request):
    """
    GET /api/platform-dashboard/labs-resources/?period=30d&start=...&end=...
    مؤشرات الجلسات والبيئات وعمليات التشغيل والموارد الفعلية.
    """
    period = request.GET.get("period", "30d")
    start_str = request.GET.get("start")
    end_str = request.GET.get("end")

    data = get_labs_and_resources_metrics(
        period=period,
        start_str=start_str,
        end_str=end_str,
    )
    return JsonResponse(data)


@require_http_methods(["GET"])
@require_platform_admin
def health_view(request):
    """
    GET /api/platform-dashboard/health/
    حالة خدمات المنصة والحالة العامة.
    """
    data = get_platform_health()
    return JsonResponse(data)


@require_http_methods(["GET"])
@require_platform_admin
def alerts_view(request):
    """
    GET /api/platform-dashboard/alerts/
    التنبيهات والمشكلات المشتقة من مصادر النظام الفعلية.
    """
    data = get_platform_alerts()
    return JsonResponse(data)


@require_http_methods(["GET"])
@require_platform_admin
def activities_view(request):
    """
    GET /api/platform-dashboard/activities/?limit=10
    أحدث الأنشطة والعمليات المهمة من AuditLog.
    """
    try:
        limit = int(request.GET.get("limit", 10))
    except (TypeError, ValueError):
        limit = 10
    data = get_recent_activities(limit=limit)
    return JsonResponse(data)
