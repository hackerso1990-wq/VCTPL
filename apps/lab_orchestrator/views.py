import json
import logging
import time
import uuid
from datetime import timedelta

import requests
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse, HttpResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from apps.authentication.models import StudentProfile, UniversityMembership
from apps.courses.models import Enrollment
from .models import LabAssignment, LabSession, LabContainerNode, LabGroupMember
from .service import LabOrchestrationService

logger = logging.getLogger(__name__)

ACTIVE_QUEUE_STATUSES = (
    LabSession.LifecycleStatus.REQUESTED,
    LabSession.LifecycleStatus.QUEUED,
    LabSession.LifecycleStatus.PROVISIONING,
    LabSession.LifecycleStatus.RUNNING,
)


def _error(message, status):
    return JsonResponse({"ok": False, "error": message}, status=status)


def _authenticated(request):
    user = getattr(request, "user", None)
    if not user:
        return False
    is_auth = getattr(user, "is_authenticated", False)
    if callable(is_auth):
        is_auth = is_auth()
    is_active = getattr(user, "is_active", True)
    if callable(is_active):
        is_active = is_active()
    return bool(is_auth and is_active)


def _check_student_lab_authorization(user):
    """
    التحقق الصارم من هوية وأهلية الطالب لتشغيل المعامل بصورة مستقلة عن مجرد تسجيله في مقرر.
    1. أن يكون حساب المستخدم نشطاً ومصادقاً عليه.
    2. أن يمتلك ملف طالب (StudentProfile) نشطاً مرتبطاً بعضوية جامعية سارية (active).
    """
    if not (user.is_authenticated and user.is_active):
        return False, "الحساب غير نشط أو غير مسجل الدخول.", None

    student_profile = StudentProfile.objects.filter(
        membership__user=user,
        membership__membership_type=UniversityMembership.MembershipType.STUDENT,
        membership__status=UniversityMembership.Status.ACTIVE,
    ).select_related("membership__university").first()

    if student_profile is None:
        return False, "المستخدم غير مصرح له بتشغيل بيئات المعامل الافتراضية (يلزم حساب طالب نشط).", None

    uni = student_profile.membership.university
    if uni.status != "active" or not uni.is_active:
        return False, "الجامعة المرتبطة بحسابك مجمدة أو مؤرشفة حالياً؛ لا يمكن بدء جلسات مختبرات جديدة.", None

    return True, "", student_profile


def _session_data(session):
    position = 0
    if session.status == LabSession.LifecycleStatus.QUEUED:
        position = LabSession.objects.filter(
            status=LabSession.LifecycleStatus.QUEUED,
            created_at__lt=session.created_at,
        ).count() + 1

    return {
        "id": str(session.id),
        "assignment_id": str(session.lab_assignment_id),
        "scenario_id": str(session.lab_scenario_id),
        "status": session.status,
        "queue_position": position,
        "started_at": (
            session.started_at.isoformat() if session.started_at else None
        ),
        "expires_at": session.expires_at.isoformat(),
        "cleanup_status": session.cleanup_status,
        "created_at": session.created_at.isoformat(),
    }


def _owned_sessions(user):
    return (
        LabSession.objects.filter(
            Q(enrollment__student_profile__membership__user=user)
            | Q(lab_group__members__enrollment__student_profile__membership__user=user)
        )
        .distinct()
        .select_related("lab_assignment", "lab_scenario", "lab_group")
        .order_by("-created_at")
    )


def _refresh_queue_positions():
    queued = list(
        LabSession.objects.filter(
            status=LabSession.LifecycleStatus.QUEUED
        ).order_by("created_at", "id")
    )
    for position, session in enumerate(queued, start=1):
        session.queue_position = position

    if queued:
        LabSession.objects.bulk_update(queued, ["queue_position"])


@ensure_csrf_cookie
@require_http_methods(["GET", "POST"])
def session_collection(request):
    """List the current user's sessions or enqueue a new lab session."""
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول.", 401)

    if request.method == "GET":
        sessions = _owned_sessions(request.user)[:100]
        return JsonResponse({
            "ok": True,
            "sessions": [_session_data(item) for item in sessions],
        })

    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return _error("جسم الطلب يجب أن يكون JSON صالحًا.", 400)

    if not isinstance(payload, dict):
        return _error("جسم الطلب يجب أن يكون كائن JSON.", 400)

    assignment_id = payload.get("assignment_id")
    if not assignment_id:
        return _error("الحقل assignment_id مطلوب.", 400)

    try:
        uuid.UUID(str(assignment_id))
    except (ValueError, TypeError, AttributeError):
        return _error("معرّف التكليف غير صالح.", 400)

    key = (
        request.headers.get("Idempotency-Key")
        or payload.get("idempotency_key")
        or ""
    )
    if not isinstance(key, str) or len(key) > 255:
        return _error("مفتاح منع التكرار غير صالح.", 400)

    try:
        with transaction.atomic():
            assignment = (
                LabAssignment.objects.select_for_update()
                .select_related("lab_scenario", "university_course")
                .get(pk=assignment_id)
            )
            now = timezone.now()

            # 1. التحقق المستقل من هوية وصلاحية الطالب لتشغيل المعامل
            is_authorized, auth_err, student_profile = _check_student_lab_authorization(request.user)
            if not is_authorized:
                return _error(auth_err, 403)

            # 2. التحقق المستقل من تسجيل الطالب الأكاديمي في الشعبة الخاصة بالتكليف
            enrollment = Enrollment.objects.filter(
                student_profile=student_profile,
                status="active",
                university_course_id=assignment.university_course_id,
            ).first()

            if enrollment is None:
                return _error(
                    "الطالب غير مسجل في المقرر الأكاديمي المرتبط بهذا التكليف.",
                    403,
                )

            if str(assignment.status).upper() != "PUBLISHED":
                return _error("التكليف غير متاح للتشغيل.", 409)

            # التحقق من أن الدرس المرتبط منشور (إذا كان التكليف مرتبطاً بدرس)
            linked_lesson = getattr(assignment, "lesson", None)
            if linked_lesson is not None and linked_lesson.status != "published":
                return _error("الدرس المرتبط بهذا المختبر غير منشور بعد.", 403)

            if (
                assignment.available_from
                and now < assignment.available_from
            ):
                return _error("لم يبدأ وقت إتاحة التكليف بعد.", 409)

            if assignment.due_at and now > assignment.due_at:
                return _error("انتهى موعد التكليف.", 409)

            scenario = assignment.lab_scenario
            if scenario.status.upper() != "PUBLISHED":
                return _error("السيناريو غير منشور.", 409)

            if not scenario.components.exists():
                return _error("السيناريو لا يحتوي على مكونات تشغيل.", 409)

            # دعم المختبرات المشتركة (المجموعات)
            lab_mode = getattr(scenario.lab, "lab_mode", "individual")
            student_group = None
            if lab_mode == "shared":
                membership_link = LabGroupMember.objects.filter(
                    group__lab_assignment=assignment,
                    enrollment=enrollment,
                ).select_related("group").first()
                if not membership_link:
                    return _error("هذا مختبر مشترك؛ يجب إسنادك إلى مجموعة طلابية أولاً.", 403)
                student_group = membership_link.group
                existing_group_session = LabSession.objects.filter(
                    lab_group=student_group,
                    lab_assignment=assignment,
                    status__in=ACTIVE_QUEUE_STATUSES,
                ).order_by("-created_at").first()
                if existing_group_session:
                    return JsonResponse({
                        "ok": True,
                        "session": _session_data(existing_group_session),
                        "reused": True,
                    })

            if key:
                existing = LabSession.objects.filter(
                    idempotency_key=key
                ).first()
                if existing:
                    if (
                        existing.enrollment_id != enrollment.id
                        or existing.lab_assignment_id != assignment.id
                    ):
                        return _error(
                            "مفتاح منع التكرار مستخدم لطلب آخر.",
                            409,
                        )
                    return JsonResponse({
                        "ok": True,
                        "session": _session_data(existing),
                        "reused": True,
                    })

            # منع تكرار الجلسة النشطة حتى عند غياب مفتاح من العميل.
            existing = LabSession.objects.filter(
                enrollment=enrollment,
                lab_assignment=assignment,
                status__in=ACTIVE_QUEUE_STATUSES,
            ).order_by("-created_at").first()

            if existing:
                return JsonResponse({
                    "ok": True,
                    "session": _session_data(existing),
                    "reused": True,
                })

            stored_key = key or str(uuid.uuid4())
            queue_position = LabSession.objects.filter(
                status=LabSession.LifecycleStatus.QUEUED
            ).count() + 1

            session = LabSession.objects.create(
                enrollment=enrollment,
                lab_assignment=assignment,
                lab_scenario=scenario,
                lab_group=student_group,
                allocation_mode=lab_mode,
                status=LabSession.LifecycleStatus.QUEUED,
                queue_position=queue_position,
                idempotency_key=stored_key,
                expires_at=now + timedelta(
                    seconds=scenario.time_limit_seconds
                ),
            )
            _refresh_queue_positions()

    except LabAssignment.DoesNotExist:
        return _error("التكليف غير موجود.", 404)
    except IntegrityError:
        logger.warning("تعذر حفظ طلب مختبر بسبب تعارض قاعدة البيانات.")
        return _error(
            "حدث تعارض أثناء إنشاء الطلب. أعد المحاولة بالمفتاح نفسه.",
            409,
        )

    return JsonResponse({
        "ok": True,
        "session": _session_data(session),
        "reused": False,
    }, status=202)


@ensure_csrf_cookie
@require_http_methods(["GET"])
def session_detail(request, session_id):
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول.", 401)

    session = _owned_sessions(request.user).filter(pk=session_id).first()
    if session is None:
        exists = False
        try:
            exists = LabSession.objects.filter(pk=session_id).exists()
        except Exception:
            pass
        if exists:
            return _error("غير مصرح لك بالوصول إلى جلسة مستخدم آخر.", 403)
        return _error("الجلسة غير موجودة أو لا تملك صلاحية الوصول إليها.", 404)

    nodes = LabContainerNode.objects.filter(
        lab_session=session
    ).select_related("component").order_by("component__component_name")

    data = _session_data(session)
    node_list = []
    for node in nodes:
        comp_name = node.component.component_name
        is_attacker = "kali" in comp_name.lower() or "box" in comp_name.lower() or not node.component.is_accessible_via_web
        role = "attacker" if is_attacker else "target"
        label = "محطة المهاجم (Kali Workstation)" if is_attacker else "الهدف التدريبي الضعيف (DVWA Target)"
        description = (
            "محطة عمل بنظام Kali Linux مجهزة بأدوات الطرفية التفاعلية وأمر cURL لاستكشاف الشبكة واختبار الاستجابات."
            if is_attacker
            else "تطبيق ويب تفاعلي مفتوح المصدر مصمم خصيصاً للتدريب على ثغرات الويب وحقن SQL."
        )
        has_desktop = (
            node.component.internal_port in (5900, 3389)
            or "desktop" in comp_name.lower()
            or "vnc" in comp_name.lower()
            or "desktop" in (node.component.capabilities or [])
        )

        services = (
            ["Bash PTY Terminal", "SSH Port 22", "cURL Client"]
            if is_attacker
            else ["Apache 2.4", "PHP 7.4", "MariaDB SQL Server", f"HTTP Port {node.assigned_host_port or 80}"]
        )
        if has_desktop:
            services.append(f"Guacamole Desktop ({'RDP:3389' if node.component.internal_port == 3389 else 'VNC:5900'})")

        actions = ["open_terminal"] if is_attacker else ["open_browser", "inspect_http"]
        if has_desktop and "open_desktop" not in actions:
            actions.append("open_desktop")

        node_list.append({
            "id": str(node.id),
            "component": comp_name,
            "component_name": comp_name,
            "name": comp_name,
            "role": role,
            "label": label,
            "description": description,
            "services": services,
            "actions": actions,
            "has_desktop": has_desktop,
            "status": "RUNNING" if session.status == "RUNNING" else session.status,
            "ip_address": comp_name,
            "docker_image": node.component.docker_image,
            "web_port": node.assigned_host_port,
            "internal_port": node.component.internal_port,
            "is_accessible_via_web": node.component.is_accessible_via_web,
            "cpu_limit": str(node.component.cpu_limit),
            "memory_limit": node.component.memory_limit,
            "docker_container_id": node.docker_container_id,
            "proxy_url": f"/api/lab-orchestrator/sessions/{session.id}/proxy/" if node.assigned_host_port else None,
        })

    data["nodes"] = node_list
    return JsonResponse({"ok": True, "session": data})


@require_http_methods(["POST"])
def stop_session(request, session_id):
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول.", 401)

    with transaction.atomic():
        session = (
            LabSession.objects.select_for_update()
            .filter(
                pk=session_id,
                enrollment__student_profile__membership__user=request.user,
            )
            .first()
        )

        if session is None:
            exists = False
            try:
                exists = LabSession.objects.filter(pk=session_id).exists()
            except Exception:
                pass
            if exists:
                return _error("غير مصرح لك بإيقاف جلسة مستخدم آخر.", 403)
            return _error("الجلسة غير موجودة أو لا تملك صلاحية الوصول إليها.", 404)

        if session.status == LabSession.LifecycleStatus.STOPPED:
            return JsonResponse({"ok": True, "status": session.status})

        if session.status == LabSession.LifecycleStatus.QUEUED:
            # إذا كانت الجلسة محجوزة حالياً من قبل عامل الطابور
            if session.cleanup_status == "CLAIMED":
                return _error(
                    "الجلسة قيد الحجز من عامل الطابور. أعد المحاولة بعد اكتمال التجهيز.",
                    409,
                )
            # إلغاء آمن لطلب الانتظار المعلق
            session.status = LabSession.LifecycleStatus.STOPPED
            session.cleanup_status = "SUCCESS"
            session.save(update_fields=["status", "cleanup_status"])
            _refresh_queue_positions()
            return JsonResponse({"ok": True, "status": session.status})

        if session.status == LabSession.LifecycleStatus.PROVISIONING:
            return _error(
                "الجلسة قيد التجهيز. أعد المحاولة بعد اكتمال التجهيز.",
                409,
            )

        if session.status not in (
            LabSession.LifecycleStatus.RUNNING,
            LabSession.LifecycleStatus.FAILED,
        ):
            return _error("لا يمكن إيقاف الجلسة في حالتها الحالية.", 409)

        session_id_value = str(session.id)

    try:
        cleaned = LabOrchestrationService().purge_session(session_id_value)
    except Exception:
        logger.exception("تعذر إيقاف جلسة المختبر %s", session_id_value)
        return _error("حدث خطأ أثناء تنظيف موارد المختبر.", 500)

    if not cleaned:
        return _error("لم يكتمل تنظيف موارد المختبر.", 500)

    return JsonResponse({
        "ok": True,
        "status": LabSession.LifecycleStatus.STOPPED,
    })


@require_http_methods(["GET"])
def lab_terminal_page(request, session_id):
    """واجهة الطالب للوصول إلى الطرفية التفاعلية للحاويات في المتصفح."""
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول للوصول إلى المختبر.", 401)

    session = _owned_sessions(request.user).filter(pk=session_id).first()
    if session is None:
        exists = False
        try:
            exists = LabSession.objects.filter(pk=session_id).exists()
        except Exception:
            pass
        if exists:
            return _error("غير مصرح لك بالوصول إلى مختبر مستخدم آخر.", 403)
        return _error("الجلسة غير موجودة أو لا تملك صلاحية الوصول إليها.", 404)

    if session.status != LabSession.LifecycleStatus.RUNNING:
        return _error("لا يمكن فتح الطرفية؛ الجلسة ليست في حالة تشغيل نشطة.", 409)

    nodes = list(
        LabContainerNode.objects.filter(lab_session=session)
        .select_related("component")
        .order_by("component__component_name")
    )

    context = {
        "session_id": str(session.id),
        "scenario_title": session.lab_scenario.title,
        "session_status": session.status,
        "expires_at": session.expires_at.isoformat() if session.expires_at else "",
        "nodes": nodes,
    }
    return render(request, "lab_terminal.html", context)


@require_http_methods(["GET", "POST", "HEAD", "OPTIONS"])
def session_proxy_view(request, session_id, subpath=""):
    """
    بروكسي عكسي آمن لنقل طلبات المتصفح إلى الحاوية الهدف دون الحاجة لفتح منافذ خارجية.
    يحافظ على الترويسات وملفات تعريف الارتباط وتدفق البيانات.
    """
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول للوصول إلى هذا المورد.", 401)

    session = _owned_sessions(request.user).filter(pk=session_id).first()
    if session is None or session.status != LabSession.LifecycleStatus.RUNNING:
        return _error("الجلسة غير موجودة أو ليست في حالة تشغيل نشطة.", 404)

    web_node = LabContainerNode.objects.filter(
        lab_session=session,
        assigned_host_port__isnull=False,
    ).first()

    if not web_node or not web_node.assigned_host_port:
        return _error("لا توجد حاوية ويب منشورة لهذه الجلسة.", 404)

    target_base = f"http://127.0.0.1:{web_node.assigned_host_port}"
    target_url = f"{target_base}/{subpath}"
    query = request.META.get("QUERY_STRING")
    if query:
        target_url = f"{target_url}?{query}"

    headers = {}
    for key, val in request.headers.items():
        if key.lower() not in ("host", "content-length"):
            headers[key] = val

    try:
        resp = requests.request(
            method=request.method,
            url=target_url,
            headers=headers,
            data=request.body if request.method in ("POST", "PUT", "PATCH") else None,
            cookies=request.COOKIES,
            allow_redirects=False,
            timeout=10,
        )

        django_response = HttpResponse(
            content=resp.content,
            status=resp.status_code,
            content_type=resp.headers.get("Content-Type", "text/html"),
        )

        for k, v in resp.headers.items():
            if k.lower() in ("set-cookie", "location", "x-powered-by", "server"):
                django_response[k] = v

        return django_response
    except Exception as exc:
        logger.warning("فشل توجيه طلب البروكسي للجلسة %s: %s", session_id, exc)
        return _error(f"فشل الاتصال بالحاوية الهدف: {exc}", 502)


@require_http_methods(["POST"])
def session_http_interceptor_api(request, session_id):
    """
    أداة فحص واعتراض طلبات HTTP المدمجة (Burp Suite HTTP Inspector / Interceptor):
    تتيح للطالب اعتراض الطلب، فحص بنيته وترويساته، تعديل المعاملات وإعادة الإرسال،
    وفحص الاستجابة الخام دون الحاجة لأي برمجيات إضافية.
    """
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول لاستخدام أداة الاعتراض.", 401)

    session = _owned_sessions(request.user).filter(pk=session_id).first()
    if session is None or session.status != LabSession.LifecycleStatus.RUNNING:
        return _error("الجلسة غير موجودة أو ليست في حالة تشغيل نشطة.", 404)

    web_node = LabContainerNode.objects.filter(
        lab_session=session,
        assigned_host_port__isnull=False,
    ).first()

    if not web_node or not web_node.assigned_host_port:
        return _error("لا توجد خدمة ويب منشورة لهذه الجلسة.", 404)

    try:
        payload = json.loads(request.body or "{}")
    except Exception:
        return _error("صيغة بيانات الطلب غير صالحة.", 400)

    method = str(payload.get("method", "GET")).strip().upper()
    url_path = str(payload.get("path", "/")).strip()
    if not url_path.startswith("/"):
        url_path = "/" + url_path

    headers = payload.get("headers", {})
    body = payload.get("body", "")

    target_url = f"http://127.0.0.1:{web_node.assigned_host_port}{url_path}"

    start_time = time.time()
    try:
        req_headers = {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) VCTP-BurpInspector/1.0",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        }
        if isinstance(headers, dict):
            req_headers.update(headers)

        resp = requests.request(
            method=method,
            url=target_url,
            headers=req_headers,
            data=body.encode("utf-8") if body else None,
            allow_redirects=False,
            timeout=8,
        )
        duration_ms = int((time.time() - start_time) * 1000)

        # تجهيز النص الخام للطلب المماثل لـ Burp Suite Raw Request
        raw_req_lines = [f"{method} {url_path} HTTP/1.1", "Host: dvwa-target:80"]
        for hk, hv in req_headers.items():
            raw_req_lines.append(f"{hk}: {hv}")
        if body:
            raw_req_lines.append("")
            raw_req_lines.append(body)
        raw_request = "\r\n".join(raw_req_lines)

        # تجهيز النص الخام للاستجابة المماثل لـ Burp Suite Raw Response
        raw_res_lines = [f"HTTP/1.1 {resp.status_code} {resp.reason}"]
        for hk, hv in resp.headers.items():
            raw_res_lines.append(f"{hk}: {hv}")
        raw_res_lines.append("")
        content_preview = resp.text[:10000]
        raw_res_lines.append(content_preview)
        raw_response = "\r\n".join(raw_res_lines)

        # استخراج مؤشرات الأنشطة التعليمية
        body_lower = resp.text.lower()
        is_sqli_error = "error in your sql syntax" in body_lower or "check the manual that corresponds to your mariadb" in body_lower
        extracted_users = []
        if "admin" in resp.text and "gordon brown" in body_lower:
            extracted_users = ["admin", "Gordon Brown", "Hack Me", "Pablo Picasso", "Bob Smith"]

        return JsonResponse({
            "ok": True,
            "status_code": resp.status_code,
            "reason": resp.reason,
            "duration_ms": duration_ms,
            "response_headers": dict(resp.headers),
            "response_body": resp.text[:20000],
            "raw_request": raw_request,
            "raw_response": raw_response,
            "is_sqli_error": is_sqli_error,
            "extracted_users": extracted_users,
        })
    except Exception as exc:
        return _error(f"فشل إرسال الطلب عبر الأداة: {exc}", 502)


@require_http_methods(["POST"])
def verify_session_flag_view(request, session_id):
    """
    التحقق اللحظي من العلم المرسل من الطالب باستخدام محرك الأعلام الآمن (Assessment Engine).
    - حماية ضد هجمات التخمين (Rate Limiter: 5 محاولات / دقيقة).
    - مقارنة بزمن ثابت لمنع Timing Attacks (Constant-Time Verification).
    - ربط مباشر بجلسة الطالب والتكليف الأكاديمي.
    """
    if not _authenticated(request):
        return _error("يلزم تسجيل الدخول لتسليم العلم.", 401)

    session = _owned_sessions(request.user).filter(pk=session_id).first()
    if session is None or session.status != LabSession.LifecycleStatus.RUNNING:
        return _error("الجلسة غير موجودة أو ليست في حالة تشغيل نشطة.", 404)

    from .flags import check_rate_limit, verify_submitted_flag

    # 1. فحص معدل المحاولات
    user_id = str(request.user.id)
    if not check_rate_limit(user_id, str(session.id), max_attempts=5, window_seconds=60):
        return _error("تم تجاوز الحد الأقصى للمحاولات (5 محاولات في الدقيقة). يرجى الانتظار دقيقة قبل المحاولة مجدداً.", 429)

    # 2. قراءة العلم المرسل
    try:
        body = json.loads(request.body or "{}")
    except Exception:
        return _error("صيغة الطلب غير صالحة.", 400)

    flag_input = str(body.get("flag", "")).strip()
    task_id = body.get("task_id")

    if not flag_input:
        return _error("يرجى إدخال العلم المطلوب التحقق منه.", 400)

    # 3. التحقق اللحظي عبر محرك الأعلام
    is_valid, task_info, message = verify_submitted_flag(session, flag_input, task_id)
    if not is_valid:
        return JsonResponse({
            "ok": True,
            "valid": False,
            "message": message,
        }, status=400)

    # 4. تحديث سجل المحاولة والدرجات الأكاديمية
    try:
        from apps.courses.models import StudentProgress
        # تحديث تقدم الطالب
        enrollment = session.enrollment
        progress, _ = StudentProgress.objects.get_or_create(enrollment=enrollment)
        progress.labs_completed = max(progress.labs_completed, 1)
        progress.save(update_fields=["labs_completed"])
    except Exception as e:
        logger.warning("تنبيه أثناء تحديث تقدم الطالب: %s", e)

    return JsonResponse({
        "ok": True,
        "valid": True,
        "task": task_info,
        "message": f"تهانينا! تم قبول العلم واحتساب +{task_info.get('xp', 25)} XP في رصيدك الأكاديمي.",
    })


# ---------------------------------------------------------------------------
# Lab Templates, Provisioning Jobs & Shared Lab Groups
# ---------------------------------------------------------------------------

def _is_pa(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    return user.roles.filter(role__code__in=["platform_admin", "admin", "system_admin"]).exists()


@require_http_methods(["GET"])
def lab_templates_list_api(request):
    """GET /api/lab-orchestrator/templates/ — قائمة القوالب النشطة للمدرس ومسؤول المنصة."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)
    from .models import LabTemplate
    from .services.lab_spec_service import ensure_default_lab_templates, serialize_lab_template
    ensure_default_lab_templates()
    qs = LabTemplate.objects.filter(is_active=True).order_by("name", "-version")
    return JsonResponse({"ok": True, "templates": [serialize_lab_template(t) for t in qs]})


@csrf_exempt
@require_http_methods(["GET", "POST"])
def admin_lab_templates_api(request):
    """GET/POST /api/lab-orchestrator/admin/templates/ — إدارة القوالب لمسؤول المنصة."""
    if not _is_pa(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    from .models import LabTemplate
    from .services.lab_spec_service import ensure_default_lab_templates, serialize_lab_template
    ensure_default_lab_templates()
    if request.method == "GET":
        qs = LabTemplate.objects.all().order_by("name", "-version")
        return JsonResponse({"ok": True, "templates": [serialize_lab_template(t) for t in qs]})

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)
    name = (payload.get("name") or "").strip()
    if not name:
        return _error("اسم القالب مطلوب.", 400)

    tpl = LabTemplate.objects.create(
        name=name,
        description=(payload.get("description") or "").strip(),
        learning_objective=(payload.get("learning_objective") or "").strip(),
        topic=(payload.get("topic") or "عام").strip(),
        difficulty=payload.get("difficulty") or "medium",
        os_systems=payload.get("os_systems") or ["Linux"],
        components_spec=payload.get("components_spec") or [],
        networks_spec=payload.get("networks_spec") or [{"name": "lab-isolated-net", "internal": True}],
        access_methods=payload.get("access_methods") or ["terminal", "browser"],
        lab_mode=payload.get("lab_mode") or "individual",
        recommended_students=int(payload.get("recommended_students") or 30),
        cpu_cores=payload.get("cpu_cores") or 1.0,
        memory_mb=int(payload.get("memory_mb") or 512),
        storage_mb=int(payload.get("storage_mb") or 1024),
        prerequisites=payload.get("prerequisites") or [],
        restrictions=payload.get("restrictions") or [],
        is_active=bool(payload.get("is_active", True)),
        is_tested=bool(payload.get("is_tested", False)),
        created_by=request.user,
    )
    return JsonResponse({"ok": True, "template": serialize_lab_template(tpl)}, status=201)


@csrf_exempt
@require_http_methods(["PATCH"])
def admin_lab_template_detail_api(request, template_id):
    if not _is_pa(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    from .models import LabTemplate
    from .services.lab_spec_service import serialize_lab_template
    tpl = LabTemplate.objects.filter(id=template_id).first()
    if not tpl:
        return _error("القالب غير موجود.", 404)
    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)
    for f in ("name", "description", "learning_objective", "topic", "difficulty", "lab_mode"):
        if f in payload and payload[f] is not None:
            setattr(tpl, f, payload[f])
    for lf in ("os_systems", "components_spec", "networks_spec", "access_methods", "prerequisites", "restrictions"):
        if lf in payload and isinstance(payload[lf], list):
            setattr(tpl, lf, payload[lf])
    for bf in ("is_active", "is_tested"):
        if bf in payload:
            setattr(tpl, bf, bool(payload[bf]))
    if payload.get("bump_version"):
        tpl.version += 1
    tpl.save()
    return JsonResponse({"ok": True, "template": serialize_lab_template(tpl)})


@require_http_methods(["GET"])
def admin_provisioning_jobs_api(request):
    """GET /api/lab-orchestrator/admin/jobs/ — مراقبة مهام التجهيز وسجلاتها."""
    if not _is_pa(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    from .models import ProvisioningJob
    jobs = ProvisioningJob.objects.select_related("proposal", "lab").order_by("-created_at")[:50]
    data = [
        {
            "id": str(j.id),
            "proposal_id": str(j.proposal_id) if j.proposal_id else None,
            "proposal_title": j.proposal.title if j.proposal_id else "",
            "lab_id": str(j.lab_id) if j.lab_id else None,
            "status": j.status,
            "attempts": j.attempts,
            "max_attempts": j.max_attempts,
            "error_message": j.error_message,
            "logs": j.logs,
            "started_at": j.started_at.isoformat() if j.started_at else None,
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "created_at": j.created_at.isoformat(),
        }
        for j in jobs
    ]
    return JsonResponse({"ok": True, "jobs": data})


@csrf_exempt
@require_http_methods(["POST"])
def admin_provisioning_job_retry_api(request, job_id):
    if not _is_pa(request.user):
        return _error("هذه العملية مخصصة لمسؤول المنصة فقط.", 403)
    from .models import ProvisioningJob
    from .services.lab_provisioning_service import run_provisioning_job
    job = ProvisioningJob.objects.filter(id=job_id).first()
    if not job:
        return _error("مهمة التجهيز غير موجودة.", 404)
    if job.attempts >= job.max_attempts:
        return _error("تم استنفاد الحد الأقصى لمحاولات إعادة التشغيل.", 400)
    updated_job = run_provisioning_job(str(job.id))
    return JsonResponse({"ok": True, "status": updated_job.status, "attempts": updated_job.attempts, "logs": updated_job.logs})


@csrf_exempt
@require_http_methods(["GET", "POST"])
def assignment_groups_api(request, assignment_id):
    """GET/POST /api/lab-orchestrator/assignments/<uuid:assignment_id>/groups/ — إدارة مجموعات المختبرات المشتركة."""
    if not request.user.is_authenticated:
        return _error("يلزم تسجيل الدخول.", 401)
    from apps.courses.models import InstructorCourse
    from .models import LabGroup

    assignment = LabAssignment.objects.select_related("university_course", "lab_scenario__lab").filter(id=assignment_id).first()
    if not assignment:
        return _error("التكليف غير موجود.", 404)

    is_assigned_instructor = InstructorCourse.objects.filter(
        instructor_profile__membership__user=request.user,
        university_course=assignment.university_course,
        is_active=True,
    ).exists()
    if not (_is_pa(request.user) or is_assigned_instructor):
        return _error("غير مصرح لك بإدارة مجموعات هذا التكليف.", 403)

    if request.method == "GET":
        groups = LabGroup.objects.filter(lab_assignment=assignment).prefetch_related("members__enrollment__student_profile__membership__user")
        data = [
            {
                "id": str(g.id),
                "name": g.name,
                "max_members": g.max_members,
                "members": [
                    {
                        "enrollment_id": str(m.enrollment_id),
                        "username": m.enrollment.student_profile.membership.user.username,
                        "student_number": m.enrollment.student_profile.student_number,
                    }
                    for m in g.members.all()
                ],
            }
            for g in groups
        ]
        return JsonResponse({"ok": True, "groups": data})

    try:
        payload = json.loads(request.body.decode("utf-8")) if request.body else {}
    except json.JSONDecodeError:
        return _error("جسم الطلب غير صالح.", 400)

    name = (payload.get("name") or "").strip()
    if not name:
        return _error("اسم المجموعة مطلوب.", 400)
    group, _ = LabGroup.objects.get_or_create(
        lab_assignment=assignment,
        name=name,
        defaults={"max_members": int(payload.get("max_members") or 4)},
    )
    enrollment_ids = payload.get("enrollment_ids") or []
    for eid in enrollment_ids:
        enr = Enrollment.objects.filter(id=eid, university_course=assignment.university_course, status="active").first()
        if enr:
            LabGroupMember.objects.get_or_create(group=group, enrollment=enr)
    return JsonResponse({"ok": True, "group_id": str(group.id), "name": group.name}, status=201)


