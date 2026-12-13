"""
University Admin Service — P-01: Add New University
=====================================================
تنفيذ عملية إضافة جامعة جديدة وفق وثيقة P-01.
جميع العمليات داخل معاملة ذرية (atomic transaction).
"""
import logging
import re
import secrets
import uuid

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.authentication.models import AuditLog, UniversityMembership
from apps.universities.models import University, UniversityInvitation

User = get_user_model()
logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Validation Helpers
# ---------------------------------------------------------------------------

def _validate_university_data(data: dict) -> list[str]:
    """يتحقق من بيانات الجامعة ويُرجع قائمة أخطاء (فارغة عند النجاح)."""
    errors = []
    required = ["name", "code", "country", "city"]
    for field in required:
        if not data.get(field, "").strip():
            errors.append(f"الحقل «{field}» إلزامي.")

    code = data.get("code", "").strip()
    if code and not re.match(r'^[A-Za-z0-9_\-]{2,50}$', code):
        errors.append(
            "رمز الجامعة يجب أن يتكون من حروف إنجليزية وأرقام وشرطات فقط (2-50 حرفاً)."
        )

    email = data.get("contact_email", "").strip()
    if email and not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        errors.append("تنسيق البريد الإلكتروني للتواصل غير صالح.")

    website = data.get("website", "").strip()
    if website and not website.startswith(("http://", "https://")):
        errors.append("الموقع الإلكتروني يجب أن يبدأ بـ http:// أو https://")

    return errors


def _validate_admin_data(data: dict) -> list[str]:
    """يتحقق من بيانات مسؤول الجامعة ويُرجع قائمة أخطاء."""
    errors = []
    required = ["first_name", "last_name", "email"]
    for field in required:
        if not data.get(field, "").strip():
            errors.append(f"الحقل «{field}» إلزامي لبيانات المسؤول.")

    email = data.get("email", "").strip()
    if email and not re.match(r'^[^@]+@[^@]+\.[^@]+$', email):
        errors.append("تنسيق البريد الإلكتروني للمسؤول غير صالح.")

    return errors


# ---------------------------------------------------------------------------
# Main Service Function
# ---------------------------------------------------------------------------

def create_university_with_admin(
    *,
    university_data: dict,
    admin_data: dict,
    verification_data: dict,
    created_by,  # User — مدير المنصة
) -> dict:
    """
    P-01: إنشاء جامعة جديدة مع حساب مسؤولها الأول في معاملة ذرية.

    Parameters
    ----------
    university_data:
        name, code, country, city, contact_email (opt), contact_phone (opt),
        official_domain (opt), website (opt), description (opt)
    admin_data:
        first_name, last_name, email, username (opt — يُولَّد تلقائياً)
    verification_data:
        verified (bool), method (str), notes (str)
    created_by:
        كائن المستخدم المنفِّذ (مدير المنصة).

    Returns
    -------
    dict:
        ok, university_id, invitation_token (الرمز الخام لإرساله بالبريد),
        admin_username, errors
    """
    # 1. التحقق من صحة البيانات
    uni_errors = _validate_university_data(university_data)
    admin_errors = _validate_admin_data(admin_data)
    all_errors = uni_errors + admin_errors
    if all_errors:
        return {"ok": False, "errors": all_errors}

    # 2. التحقق من توثيق عملية التحقق (BR-22, BR-23)
    if not verification_data.get("verified"):
        return {
            "ok": False,
            "errors": ["يجب إتمام التحقق من طلب الجامعة وممثلها قبل الإنشاء."]
        }
    if not verification_data.get("method", "").strip():
        return {
            "ok": False,
            "errors": ["يجب تحديد وسيلة التحقق المستخدمة (verification_method)."]
        }

    code = university_data["code"].strip().upper()
    admin_email = admin_data["email"].strip().lower()

    # 3. التحقق من عدم تعارض بيانات الجامعة
    if University.objects.filter(code=code).exists():
        return {"ok": False, "errors": [f"رمز الجامعة «{code}» مستخدم بالفعل."]}
    if University.objects.filter(name=university_data["name"].strip()).exists():
        return {
            "ok": False,
            "errors": [f"اسم الجامعة «{university_data['name'].strip()}» مسجل بالفعل."]
        }

    # 4. التحقق من عدم ارتباط البريد بحساب موجود (OD-05, BR-24)
    if User.objects.filter(email=admin_email).exists():
        return {
            "ok": False,
            "errors": [
                f"البريد الإلكتروني «{admin_email}» مرتبط بحساب موجود. "
                "لا يمكن إنشاء حساب جديد بهذا البريد."
            ]
        }

    # 5. توليد اسم مستخدم وكلمة مرور افتراضية تلقائياً
    base = admin_email.split("@")[0]
    base = re.sub(r'[^A-Za-z0-9._]', '_', base)[:24] or "univ_admin"
    code_prefix = re.sub(r'[^A-Za-z0-9_]', '', code.lower())[:10]
    candidate = f"{base}_{code_prefix}" if code_prefix else base
    counter = 1
    while User.objects.filter(username=candidate).exists():
        candidate = f"{base}_{code_prefix}_{counter}" if code_prefix else f"{base}_{counter}"
        counter += 1
    admin_username = candidate

    default_password = f"Vctp@{secrets.token_hex(4)}"

    # 6. تنفيذ المعاملة الذرية
    try:
        with transaction.atomic():
            # 6a. إنشاء سجل الجامعة
            university = University.objects.create(
                name=university_data["name"].strip(),
                code=code,
                country=university_data["country"].strip(),
                city=university_data["city"].strip(),
                contact_email=university_data.get("contact_email", "").strip() or None,
                contact_phone=university_data.get("contact_phone", "").strip() or None,
                official_domain=university_data.get("official_domain", "").strip() or None,
                website=university_data.get("website", "").strip() or None,
                description=university_data.get("description", "").strip() or None,
                student_quota=150,  # الحد الافتراضي وفق P-01
                status=University.Status.ACTIVE,
                is_active=True,
            )

            # 6b. إنشاء حساب المسؤول نشطاً بكلمة المرور الافتراضية المولدة تلقائياً
            admin_user = User.objects.create_user(
                username=admin_username,
                email=admin_email,
                first_name=admin_data["first_name"].strip(),
                last_name=admin_data["last_name"].strip(),
                password=default_password,
                is_active=True,
                is_staff=False,
                is_superuser=False,
            )

            # 6c. ربط حساب المسؤول بالجامعة عبر UniversityMembership بحالة نشطة
            now = timezone.now()
            UniversityMembership.objects.create(
                user=admin_user,
                university=university,
                membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
                status=UniversityMembership.Status.ACTIVE,
                joined_at=now,
            )

            # 6d. تسجيل التدقيق (AuditLog) — بدون تخزين كلمة المرور الصريحة
            AuditLog.objects.create(
                actor=created_by,
                university=university,
                action="UNIVERSITY_CREATED",
                entity_type="University",
                entity_id=str(university.id),
                outcome="SUCCESS",
                metadata={
                    "university_name": university.name,
                    "university_code": university.code,
                    "admin_email": admin_email,
                    "admin_username": admin_username,
                    "provisioning_mode": "auto_generated_credentials",
                    "verification_method": verification_data.get("method", ""),
                    "verification_notes": verification_data.get("notes", ""),
                    "verified_at": now.isoformat(),
                    "verified_by": str(created_by.id),
                },
            )

        logger.info(
            "P-01: University '%s' [%s] created by user '%s'. Admin: '%s' (active, auto-credentials).",
            university.name, university.code, created_by.username, admin_username
        )

        return {
            "ok": True,
            "university_id": str(university.id),
            "university_code": university.code,
            "university_name": university.name,
            "admin_username": admin_username,
            "admin_user_id": str(admin_user.id),
            "admin_email": admin_email,
            "default_password": default_password,
            "errors": [],
        }

    except Exception as exc:
        logger.exception("P-01: فشل إنشاء الجامعة '%s': %s", university_data.get("name"), exc)
        return {"ok": False, "errors": [f"خطأ داخلي أثناء الإنشاء: {exc}"]}


# ---------------------------------------------------------------------------
# Resend Invitation
# ---------------------------------------------------------------------------

def resend_university_invitation(*, university_id: str, issued_by) -> dict:
    """
    إعادة إصدار دعوة التفعيل لمسؤول جامعة.
    - تلغي الدعوة السابقة.
    - تُنشئ دعوة جديدة صالحة 72 ساعة.
    """
    try:
        university = University.objects.get(id=university_id)
    except University.DoesNotExist:
        return {"ok": False, "errors": ["الجامعة غير موجودة."]}

    # جلب المسؤول المرتبط (أحدث دعوة قيد الانتظار أو مقبولة)
    admin_membership = UniversityMembership.objects.filter(
        university=university,
        membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
    ).select_related("user").first()

    if not admin_membership:
        return {"ok": False, "errors": ["لا يوجد حساب مسؤول مرتبط بهذه الجامعة."]}

    admin_user = admin_membership.user

    if admin_user.is_active:
        return {
            "ok": False,
            "errors": ["حساب المسؤول مفعَّل بالفعل. لا حاجة لإعادة الدعوة."]
        }

    try:
        with transaction.atomic():
            invitation, raw_token = UniversityInvitation.create_for_user(
                university=university,
                user=admin_user,
                issued_by=issued_by,
            )

            AuditLog.objects.create(
                actor=issued_by,
                university=university,
                action="INVITATION_RESENT",
                entity_type="UniversityInvitation",
                entity_id=str(invitation.id),
                outcome="SUCCESS",
                metadata={
                    "admin_email": admin_user.email,
                    "new_invitation_id": str(invitation.id),
                    "expires_at": invitation.expires_at.isoformat(),
                },
            )

        return {
            "ok": True,
            "invitation_id": str(invitation.id),
            "invitation_token": raw_token,
            "invitation_expires_at": invitation.expires_at.isoformat(),
            "admin_email": admin_user.email,
            "errors": [],
        }

    except Exception as exc:
        logger.exception("فشل إعادة إصدار الدعوة للجامعة '%s': %s", university_id, exc)
        return {"ok": False, "errors": [f"خطأ داخلي: {exc}"]}


# ---------------------------------------------------------------------------
# Accept Invitation (تفعيل الحساب)
# ---------------------------------------------------------------------------

def accept_university_invitation(*, raw_token: str, password: str) -> dict:
    """
    قبول دعوة التفعيل وتعيين كلمة المرور.
    يُفعِّل الحساب ويُحدِّث عضوية المسؤول.
    """
    if not password or len(password) < 8:
        return {"ok": False, "errors": ["كلمة المرور يجب ألا تقل عن 8 أحرف."]}

    invitation, error = UniversityInvitation.verify_token(raw_token)
    if error:
        return {"ok": False, "errors": [error]}

    try:
        with transaction.atomic():
            user = invitation.invited_user

            # تعيين كلمة المرور وتفعيل الحساب
            user.set_password(password)
            user.is_active = True
            user.save(update_fields=["password", "is_active"])

            # قبول الدعوة
            invitation.accept()

            # تفعيل العضوية
            UniversityMembership.objects.filter(
                user=user,
                university=invitation.university,
                membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
            ).update(
                status=UniversityMembership.Status.ACTIVE,
                joined_at=timezone.now(),
            )

            AuditLog.objects.create(
                actor=user,
                university=invitation.university,
                action="INVITATION_ACCEPTED",
                entity_type="UniversityInvitation",
                entity_id=str(invitation.id),
                outcome="SUCCESS",
                metadata={
                    "university_code": invitation.university.code,
                    "accepted_at": timezone.now().isoformat(),
                },
            )

        return {
            "ok": True,
            "university_code": invitation.university.code,
            "university_name": invitation.university.name,
            "username": user.username,
            "errors": [],
        }

    except Exception as exc:
        logger.exception("فشل قبول الدعوة: %s", exc)
        return {"ok": False, "errors": [f"خطأ داخلي: {exc}"]}
