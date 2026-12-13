import hashlib
import secrets
import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class University(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "نشط"
        SUSPENDED = "suspended", "مجمد"
        ARCHIVED = "archived", "مؤرشف"
        RESTORING = "restoring", "قيد الاستعادة"

    class SessionPolicy(models.TextChoices):
        IMMEDIATE = "immediate", "الإنهاء الفوري للجلسات"
        GRACE_PERIOD = "grace_period", "الإنهاء عند انتهاء وقت الجلسة"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )
    name = models.CharField(
        max_length=255,
        verbose_name="اسم الجامعة الرسمي"
    )
    code = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        verbose_name="رمز الجامعة الفريد"
    )
    country = models.CharField(
        max_length=100,
        verbose_name="الدولة"
    )
    city = models.CharField(
        max_length=100,
        verbose_name="المدينة"
    )
    official_domain = models.CharField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name="النطاق الرسمي للجامعة (مثل: yu.edu.ye)"
    )
    contact_email = models.EmailField(
        blank=True,
        null=True,
        verbose_name="البريد الإلكتروني الرسمي للتواصل"
    )
    contact_phone = models.CharField(
        max_length=30,
        blank=True,
        null=True,
        verbose_name="رقم هاتف التواصل"
    )
    website = models.URLField(
        max_length=255,
        blank=True,
        null=True,
        verbose_name="الموقع الإلكتروني"
    )
    logo = models.FileField(
        upload_to="universities/logos/",
        blank=True,
        null=True,
        verbose_name="صورة الجامعة"
    )
    student_quota = models.PositiveIntegerField(
        default=150,
        verbose_name="الحصة الاستيعابية للطلاب (Student Quota)"
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        verbose_name="حالة الجامعة"
    )
    description = models.TextField(
        blank=True,
        null=True,
        verbose_name="وصف الجامعة"
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name="تفعيل الجامعة"
    )
    suspended_reason = models.TextField(
        blank=True,
        null=True,
        verbose_name="سبب التجميد"
    )
    suspended_at = models.DateTimeField(
        blank=True,
        null=True,
        verbose_name="تاريخ التجميد"
    )
    session_policy = models.CharField(
        max_length=20,
        choices=SessionPolicy.choices,
        blank=True,
        null=True,
        verbose_name="سياسة الجلسات عند التجميد"
    )
    archived_reason = models.TextField(
        blank=True,
        null=True,
        verbose_name="سبب الأرشفة"
    )
    archived_at = models.DateTimeField(
        blank=True,
        null=True,
        verbose_name="تاريخ الأرشفة"
    )
    created_at = models.DateTimeField(
        auto_now_add=True
    )
    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        db_table = "vctp_universities"
        verbose_name = "جامعة"
        verbose_name_plural = "الجامعات"
        ordering = ["name"]
        indexes = [
            models.Index(fields=["code"]),
            models.Index(fields=["is_active"]),
            models.Index(fields=["status"]),
        ]

    def __str__(self):
        return f"{self.name} [{self.code}]"

    @property
    def current_students_count(self) -> int:
        return self.members.filter(membership_type="student", status="active").count()

    @property
    def remaining_quota(self) -> int:
        return max(0, self.student_quota - self.current_students_count)

    @property
    def is_quota_exceeded(self) -> bool:
        return self.current_students_count >= self.student_quota


def _generate_invitation_token():
    """توليد رمز دعوة آمن عشوائي (URL-safe hex)."""
    return secrets.token_urlsafe(48)


def _hash_token(raw_token: str) -> str:
    """تخزين hash للرمز بدلاً من الرمز الخام (SHA-256)."""
    return hashlib.sha256(raw_token.encode()).hexdigest()


class UniversityInvitation(models.Model):
    """
    دعوة تفعيل حساب مسؤول الجامعة الأول.
    - الرمز الخام لا يُخزن — يُخزن hash فقط.
    - صالحة 72 ساعة من وقت الإصدار.
    - تُستخدم مرة واحدة فقط.
    - إعادة الإصدار تلغي الدعوة السابقة.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "قيد الانتظار"
        ACCEPTED = "accepted", "مقبولة"
        EXPIRED = "expired", "منتهية الصلاحية"
        REVOKED = "revoked", "ملغاة"

    EXPIRY_HOURS = 72

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university = models.ForeignKey(
        University,
        on_delete=models.CASCADE,
        related_name="invitations",
        verbose_name="الجامعة"
    )
    # المستخدم المدعو (حساب مسؤول الجامعة - غير نشط حتى القبول)
    invited_user = models.ForeignKey(
        "authentication.User",
        on_delete=models.CASCADE,
        related_name="university_invitations",
        verbose_name="المستخدم المدعو"
    )
    # hash لرمز الدعوة — لا يُخزن الرمز الخام أبداً
    token_hash = models.CharField(
        max_length=64,
        unique=True,
        verbose_name="hash رمز الدعوة"
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        verbose_name="حالة الدعوة"
    )
    issued_at = models.DateTimeField(
        default=timezone.now,
        verbose_name="وقت الإصدار"
    )
    expires_at = models.DateTimeField(
        verbose_name="وقت انتهاء الصلاحية"
    )
    accepted_at = models.DateTimeField(
        null=True, blank=True,
        verbose_name="وقت القبول"
    )
    # من أصدر الدعوة (مدير المنصة)
    issued_by = models.ForeignKey(
        "authentication.User",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="issued_invitations",
        verbose_name="منفذ الإصدار"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_university_invitations"
        verbose_name = "دعوة جامعة"
        verbose_name_plural = "دعوات الجامعات"
        ordering = ["-issued_at"]
        indexes = [
            models.Index(fields=["token_hash"]),
            models.Index(fields=["university", "status"]),
        ]

    def __str__(self):
        return f"دعوة [{self.university.code}] → {self.invited_user.email} ({self.status})"

    @classmethod
    def create_for_user(cls, university, user, issued_by=None):
        """
        إنشاء دعوة جديدة وإلغاء أي دعوة سابقة قيد الانتظار للمستخدم نفسه.
        يُرجع (instance, raw_token) — raw_token يُرسل بالبريد ولا يُحفظ.
        """
        # إلغاء الدعوات السابقة القيد-الانتظار
        cls.objects.filter(
            invited_user=user,
            university=university,
            status=cls.Status.PENDING,
        ).update(status=cls.Status.REVOKED)

        raw_token = _generate_invitation_token()
        token_hash = _hash_token(raw_token)
        now = timezone.now()
        invitation = cls.objects.create(
            university=university,
            invited_user=user,
            token_hash=token_hash,
            status=cls.Status.PENDING,
            issued_at=now,
            expires_at=now + timezone.timedelta(hours=cls.EXPIRY_HOURS),
            issued_by=issued_by,
        )
        return invitation, raw_token

    @classmethod
    def verify_token(cls, raw_token: str):
        """
        التحقق من رمز الدعوة.
        يُرجع (invitation, error_message) — إذا نجح error_message=None.
        """
        token_hash = _hash_token(raw_token)
        try:
            inv = cls.objects.select_related("university", "invited_user").get(
                token_hash=token_hash
            )
        except cls.DoesNotExist:
            return None, "رمز الدعوة غير صالح."

        if inv.status == cls.Status.ACCEPTED:
            return None, "هذه الدعوة مستخدمة بالفعل."
        if inv.status == cls.Status.REVOKED:
            return None, "هذه الدعوة ملغاة."
        if inv.status == cls.Status.EXPIRED or timezone.now() > inv.expires_at:
            if inv.status != cls.Status.EXPIRED:
                inv.status = cls.Status.EXPIRED
                inv.save(update_fields=["status"])
            return None, "انتهت صلاحية رابط الدعوة."

        return inv, None

    def accept(self):
        """قبول الدعوة وتفعيل حساب المسؤول."""
        self.status = self.Status.ACCEPTED
        self.accepted_at = timezone.now()
        self.save(update_fields=["status", "accepted_at"])
        # تفعيل الحساب
        self.invited_user.is_active = True
        self.invited_user.save(update_fields=["is_active"])


class UniversityBranding(models.Model):
    """
    الهوية البصرية للجامعة — VCTPL-UX-PA-002-S02.
    منفصلة عن صورة الجامعة المؤسسية (University.logo).
    تدعم المسودة والمعاينة والنشر واستعادة الهوية الافتراضية.
    """

    class Status(models.TextChoices):
        DEFAULT = "default", "الهوية الافتراضية"
        DRAFT = "draft", "مسودة غير منشورة"
        PUBLISHED = "published", "منشورة ومفعّلة"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university = models.OneToOneField(
        University,
        on_delete=models.CASCADE,
        related_name="branding",
        verbose_name="الجامعة",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DEFAULT,
        verbose_name="حالة الهوية",
    )

    # القيم المنشورة (تُطبق على بوابات الطالب والمدرب ومسؤول الجامعة)
    brand_logo = models.FileField(
        upload_to="universities/branding/logos/",
        blank=True,
        null=True,
        verbose_name="شعار الهوية المنشور",
    )
    cover_image = models.FileField(
        upload_to="universities/branding/covers/",
        blank=True,
        null=True,
        verbose_name="صورة الغلاف المنشورة",
    )
    primary_color = models.CharField(max_length=7, blank=True, default="")
    secondary_color = models.CharField(max_length=7, blank=True, default="")
    accent_color = models.CharField(max_length=7, blank=True, default="")

    # قيم المسودة (للتعديل والمعاينة قبل النشر)
    draft_brand_logo = models.FileField(
        upload_to="universities/branding/logos/",
        blank=True,
        null=True,
        verbose_name="شعار الهوية (مسودة)",
    )
    draft_cover_image = models.FileField(
        upload_to="universities/branding/covers/",
        blank=True,
        null=True,
        verbose_name="صورة الغلاف (مسودة)",
    )
    draft_primary_color = models.CharField(max_length=7, blank=True, default="")
    draft_secondary_color = models.CharField(max_length=7, blank=True, default="")
    draft_accent_color = models.CharField(max_length=7, blank=True, default="")

    published_at = models.DateTimeField(blank=True, null=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="published_university_brandings",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_university_brandings",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_university_brandings"
        verbose_name = "الهوية البصرية للجامعة"
        verbose_name_plural = "الهويات البصرية للجامعات"

    def __str__(self):
        return f"{self.university.code} Branding ({self.status})"
