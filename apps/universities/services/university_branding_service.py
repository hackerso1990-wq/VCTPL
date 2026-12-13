"""
خدمات الهوية البصرية وصورة الجامعة المؤسسية — VCTPL-UX-PA-002-S02 & P-02.
تدعم:
- التحقق الآمن من الصور المرفوعة (PNG / JPEG / WebP فقط دون SVG/HTML).
- الفصل التام بين صورة الجامعة المؤسسية (University.logo) وشعار الهوية والغلاف.
- دورة المسودة -> المعاينة -> النشر -> استعادة الهوية الافتراضية.
- فحص التزامن (expected_updated_at -> 409 Conflict) والتدقيق عبر AuditLog.
"""
import re
from typing import Any, Dict, List, Optional, Tuple

from django.db import transaction
from django.utils import timezone

from apps.authentication.models import AuditLog
from apps.universities.models import University, UniversityBranding

MAX_LOGO_BYTES = 2 * 1024 * 1024   # 2 MB
MAX_COVER_BYTES = 5 * 1024 * 1024  # 5 MB
HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")

DEFAULT_BRANDING_COLORS = {
    "primary_color": "#2563eb",
    "secondary_color": "#0f172a",
    "accent_color": "#06b6d4",
}


def validate_uploaded_image(uploaded_file, *, max_bytes: int, label: str) -> Optional[str]:
    """
    التحقق الصارم من الملف المرفوع في الذاكرة (Magic Bytes + الحجم + الصيغة).
    يسمح فقط بصيغ PNG و JPEG و WebP ويمنع SVG أو الملفات النصية/التنفيذية.
    يُرجع رسالة خطأ نصية أو None عند النجاح.
    """
    if not uploaded_file:
        return f"لم يتم إرفاق ملف لـ {label}."

    size = getattr(uploaded_file, "size", 0) or 0
    if size <= 0:
        return f"ملف {label} فارغ."
    if size > max_bytes:
        max_mb = round(max_bytes / (1024 * 1024), 1)
        return f"حجم {label} يتجاوز الحد الأقصى المسموح ({max_mb} MB)."

    name = (getattr(uploaded_file, "name", "") or "").lower()
    allowed_exts = (".png", ".jpg", ".jpeg", ".webp")
    if not any(name.endswith(ext) for ext in allowed_exts):
        return f"صيغة {label} غير مدعومة. الصيغ المسموحة: PNG، JPG، JPEG، WebP فقط."

    pos = uploaded_file.tell() if hasattr(uploaded_file, "tell") else 0
    header = uploaded_file.read(32)
    if hasattr(uploaded_file, "seek"):
        uploaded_file.seek(pos)

    is_png = header.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = header.startswith(b"\xff\xd8\xff")
    is_webp = len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP"

    if not (is_png or is_jpeg or is_webp):
        return f"محتوى ملف {label} لا يطابق صورة صالحة (PNG/JPEG/WebP)."

    return None


def validate_hex_color(value: Optional[str], label: str) -> Tuple[Optional[str], Optional[str]]:
    """يتحقق من أن اللون بصيغة #RRGGBB أو فارغ للوراثة الافتراضية."""
    if value is None:
        return None, None
    cleaned = str(value).strip()
    if cleaned == "":
        return "", None
    if not HEX_COLOR_RE.match(cleaned):
        return None, f"{label} يجب أن يكون بصيغة Hex صالحة مثل #2563EB."
    return cleaned.lower(), None


def _file_url(field) -> Optional[str]:
    try:
        return field.url if field and field.name else None
    except Exception:
        return None


def _get_or_init_branding(university: University) -> Optional[UniversityBranding]:
    return UniversityBranding.objects.filter(university=university).first()


def get_branding_payload(university: University) -> Dict[str, Any]:
    """يرجع حالة الهوية البصرية وصورة الجامعة المؤسسية وسجل تغييراتهما."""
    branding = _get_or_init_branding(university)

    if branding:
        published = {
            "brand_logo_url": _file_url(branding.brand_logo),
            "cover_image_url": _file_url(branding.cover_image),
            "primary_color": branding.primary_color or "",
            "secondary_color": branding.secondary_color or "",
            "accent_color": branding.accent_color or "",
        }
        draft = {
            "brand_logo_url": _file_url(branding.draft_brand_logo),
            "cover_image_url": _file_url(branding.draft_cover_image),
            "primary_color": branding.draft_primary_color or "",
            "secondary_color": branding.draft_secondary_color or "",
            "accent_color": branding.draft_accent_color or "",
        }
        status = branding.status
        published_at = branding.published_at.isoformat() if branding.published_at else None
        updated_at = branding.updated_at.isoformat()
    else:
        empty = {
            "brand_logo_url": None,
            "cover_image_url": None,
            "primary_color": "",
            "secondary_color": "",
            "accent_color": "",
        }
        published = dict(empty)
        draft = dict(empty)
        status = UniversityBranding.Status.DEFAULT
        published_at = None
        updated_at = university.updated_at.isoformat()

    history_logs = (
        AuditLog.objects.filter(
            university=university,
            action__in=[
                "UNIVERSITY_PROFILE_IMAGE_UPDATED",
                "UNIVERSITY_PROFILE_IMAGE_REMOVED",
                "UNIVERSITY_BRANDING_DRAFT_SAVED",
                "UNIVERSITY_BRANDING_PUBLISHED",
                "UNIVERSITY_BRANDING_RESTORED",
            ],
        )
        .select_related("actor")
        .order_by("-created_at")[:15]
    )
    history = [
        {
            "id": str(log.id),
            "action": log.action,
            "actor": log.actor.username if log.actor else "النظام",
            "outcome": log.outcome,
            "metadata": log.metadata or {},
            "created_at": log.created_at.isoformat(),
        }
        for log in history_logs
    ]

    return {
        "university_id": str(university.id),
        "university_name": university.name,
        "university_code": university.code,
        "university_status": university.status,
        "profile_image_url": _file_url(university.logo),
        "status": status,
        "source": "default" if status == UniversityBranding.Status.DEFAULT else "customized",
        "published": published,
        "draft": draft,
        "defaults": dict(DEFAULT_BRANDING_COLORS),
        "published_at": published_at,
        "updated_at": updated_at,
        "history": history,
    }


def get_active_portal_branding(university: University) -> Optional[Dict[str, Any]]:
    """
    يرجع الهوية المنشورة فقط لتطبيقها على بوابات الطالب والمدرب ومسؤول الجامعة (S02 §13).
    """
    branding = _get_or_init_branding(university)
    if not branding or branding.status != UniversityBranding.Status.PUBLISHED:
        return None
    return {
        "university_id": str(university.id),
        "university_name": university.name,
        "profile_image_url": _file_url(university.logo),
        "brand_logo_url": _file_url(branding.brand_logo),
        "cover_image_url": _file_url(branding.cover_image),
        "primary_color": branding.primary_color or DEFAULT_BRANDING_COLORS["primary_color"],
        "secondary_color": branding.secondary_color or DEFAULT_BRANDING_COLORS["secondary_color"],
        "accent_color": branding.accent_color or DEFAULT_BRANDING_COLORS["accent_color"],
    }


def update_university_profile_image(
    university: University,
    *,
    image_file=None,
    remove: bool = False,
    actor,
) -> Dict[str, Any]:
    """تحديث أو حذف صورة الجامعة المؤسسية (University.logo) — منفصلة عن شعار الهوية."""
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل صور جامعة مؤرشفة."]}

    if not remove:
        err = validate_uploaded_image(image_file, max_bytes=MAX_LOGO_BYTES, label="صورة الجامعة")
        if err:
            return {"ok": False, "status_code": 400, "errors": [err]}

    with transaction.atomic():
        if remove:
            if university.logo:
                university.logo.delete(save=False)
            university.logo = None
            university.save(update_fields=["logo", "updated_at"])
            action = "UNIVERSITY_PROFILE_IMAGE_REMOVED"
            msg = "تمت إزالة صورة الجامعة المؤسسية."
        else:
            if university.logo:
                university.logo.delete(save=False)
            university.logo = image_file
            university.save(update_fields=["logo", "updated_at"])
            action = "UNIVERSITY_PROFILE_IMAGE_UPDATED"
            msg = "تم تحديث صورة الجامعة المؤسسية بنجاح."

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action=action,
            entity_type="University",
            entity_id=str(university.id),
            outcome="SUCCESS",
            metadata={"profile_image_url": _file_url(university.logo)},
        )

    return {"ok": True, "message": msg, "errors": [], "branding": get_branding_payload(university)}


def save_branding_draft(
    university: University,
    *,
    primary_color: Optional[str] = None,
    secondary_color: Optional[str] = None,
    accent_color: Optional[str] = None,
    brand_logo_file=None,
    cover_image_file=None,
    remove_brand_logo: bool = False,
    remove_cover_image: bool = False,
    expected_updated_at: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """حفظ مسودة الهوية البصرية (S02 §14.1) مع التحقق من الصور والألوان والتزامن."""
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل الهوية البصرية لجامعة مؤرشفة."]}

    errors: List[str] = []
    p_color, err_p = validate_hex_color(primary_color, "اللون الأساسي")
    s_color, err_s = validate_hex_color(secondary_color, "اللون الثانوي")
    a_color, err_a = validate_hex_color(accent_color, "لون التمييز")
    for err in (err_p, err_s, err_a):
        if err:
            errors.append(err)

    if brand_logo_file is not None:
        err_logo = validate_uploaded_image(brand_logo_file, max_bytes=MAX_LOGO_BYTES, label="شعار الهوية")
        if err_logo:
            errors.append(err_logo)

    if cover_image_file is not None:
        err_cover = validate_uploaded_image(cover_image_file, max_bytes=MAX_COVER_BYTES, label="صورة الغلاف")
        if err_cover:
            errors.append(err_cover)

    if errors:
        return {"ok": False, "status_code": 400, "errors": errors}

    with transaction.atomic():
        branding, created = UniversityBranding.objects.select_for_update().get_or_create(
            university=university
        )
        current_ts = university.updated_at.isoformat() if created else branding.updated_at.isoformat()
        if expected_updated_at and expected_updated_at not in (current_ts, branding.updated_at.isoformat()):
            return {
                "ok": False,
                "status_code": 409,
                "stale_data": True,
                "errors": ["تغيرت بيانات الهوية البصرية منذ تحميلها. يرجى تحديث الصفحة قبل الحفظ."],
            }

        # عند بدء مسودة من هوية منشورة، ننسخ المنشور كقاعدة إذا كانت المسودة فارغة
        if created or (
            branding.status == UniversityBranding.Status.PUBLISHED
            and not branding.draft_primary_color
            and not branding.draft_secondary_color
            and not branding.draft_accent_color
            and not branding.draft_brand_logo
            and not branding.draft_cover_image
        ):
            branding.draft_primary_color = branding.primary_color
            branding.draft_secondary_color = branding.secondary_color
            branding.draft_accent_color = branding.accent_color
            branding.draft_brand_logo = branding.brand_logo
            branding.draft_cover_image = branding.cover_image

        if p_color is not None:
            branding.draft_primary_color = p_color
        if s_color is not None:
            branding.draft_secondary_color = s_color
        if a_color is not None:
            branding.draft_accent_color = a_color

        if remove_brand_logo:
            branding.draft_brand_logo = None
        elif brand_logo_file is not None:
            branding.draft_brand_logo = brand_logo_file

        if remove_cover_image:
            branding.draft_cover_image = None
        elif cover_image_file is not None:
            branding.draft_cover_image = cover_image_file

        branding.status = UniversityBranding.Status.DRAFT
        branding.updated_by = actor
        branding.save()

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_BRANDING_DRAFT_SAVED",
            entity_type="UniversityBranding",
            entity_id=str(branding.id),
            outcome="SUCCESS",
            metadata={
                "primary_color": branding.draft_primary_color,
                "secondary_color": branding.draft_secondary_color,
                "accent_color": branding.draft_accent_color,
                "has_brand_logo": bool(branding.draft_brand_logo),
                "has_cover_image": bool(branding.draft_cover_image),
            },
        )

    return {
        "ok": True,
        "message": "تم حفظ مسودة الهوية البصرية بنجاح. يمكنك معاينتها ثم نشرها.",
        "errors": [],
        "branding": get_branding_payload(university),
    }


def publish_branding(
    university: University,
    *,
    expected_updated_at: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """نشر مسودة الهوية البصرية لتصبح فعالة على بوابات الجامعة (S02 §14.2)."""
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن نشر الهوية البصرية لجامعة مؤرشفة."]}

    with transaction.atomic():
        branding = UniversityBranding.objects.select_for_update().filter(university=university).first()
        if not branding:
            return {"ok": False, "status_code": 400, "errors": ["لا توجد مسودة هوية بصرية محفوظة للنشر."]}

        if expected_updated_at and branding.updated_at.isoformat() != expected_updated_at:
            return {
                "ok": False,
                "status_code": 409,
                "stale_data": True,
                "errors": ["تغيرت بيانات الهوية البصرية منذ تحميلها. يرجى التحديث قبل النشر."],
            }

        branding.brand_logo = branding.draft_brand_logo
        branding.cover_image = branding.draft_cover_image
        branding.primary_color = branding.draft_primary_color
        branding.secondary_color = branding.draft_secondary_color
        branding.accent_color = branding.draft_accent_color
        branding.status = UniversityBranding.Status.PUBLISHED
        branding.published_at = timezone.now()
        branding.published_by = actor
        branding.updated_by = actor
        branding.save()

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_BRANDING_PUBLISHED",
            entity_type="UniversityBranding",
            entity_id=str(branding.id),
            outcome="SUCCESS",
            metadata={
                "primary_color": branding.primary_color,
                "secondary_color": branding.secondary_color,
                "accent_color": branding.accent_color,
                "has_brand_logo": bool(branding.brand_logo),
                "has_cover_image": bool(branding.cover_image),
            },
        )

    return {
        "ok": True,
        "message": "تم نشر الهوية البصرية للجامعة وتفعيلها بنجاح.",
        "errors": [],
        "branding": get_branding_payload(university),
    }


def restore_default_branding(
    university: University,
    *,
    reason: str = "",
    expected_updated_at: Optional[str] = None,
    actor,
) -> Dict[str, Any]:
    """استعادة الهوية البصرية الافتراضية للمنصة (S02 §15)."""
    if university.status == University.Status.ARCHIVED:
        return {"ok": False, "status_code": 400, "errors": ["لا يمكن تعديل الهوية البصرية لجامعة مؤرشفة."]}

    with transaction.atomic():
        branding = UniversityBranding.objects.select_for_update().filter(university=university).first()
        if not branding:
            return {
                "ok": True,
                "message": "الهوية البصرية مضبوطة بالفعل على القيمة الافتراضية.",
                "errors": [],
                "branding": get_branding_payload(university),
            }

        if expected_updated_at and branding.updated_at.isoformat() != expected_updated_at:
            return {
                "ok": False,
                "status_code": 409,
                "stale_data": True,
                "errors": ["تغيرت بيانات الهوية البصرية منذ تحميلها. يرجى التحديث قبل الاستعادة."],
            }

        branding.brand_logo = None
        branding.cover_image = None
        branding.primary_color = ""
        branding.secondary_color = ""
        branding.accent_color = ""
        branding.draft_brand_logo = None
        branding.draft_cover_image = None
        branding.draft_primary_color = ""
        branding.draft_secondary_color = ""
        branding.draft_accent_color = ""
        branding.status = UniversityBranding.Status.DEFAULT
        branding.published_at = None
        branding.published_by = None
        branding.updated_by = actor
        branding.save()

        AuditLog.objects.create(
            actor=actor,
            university=university,
            action="UNIVERSITY_BRANDING_RESTORED",
            entity_type="UniversityBranding",
            entity_id=str(branding.id),
            outcome="SUCCESS",
            metadata={"reason": (reason or "استعادة الهوية البصرية الافتراضية").strip()},
        )

    return {
        "ok": True,
        "message": "تمت استعادة الهوية البصرية الافتراضية للمنصة بنجاح.",
        "errors": [],
        "branding": get_branding_payload(university),
    }
