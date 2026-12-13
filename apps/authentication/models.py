import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from apps.universities.models import University

class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(_('email address'), unique=True)
    created_at = models.DateTimeField(default=timezone.now, verbose_name="تاريخ الإنشاء")
    updated_at = models.DateTimeField(auto_now=True, verbose_name="تاريخ التحديث")

    class Meta:
        db_table = "vctp_users"
        verbose_name = "مستخدم"
        verbose_name_plural = "المستخدمون"

    def __str__(self):
        return f"{self.username} ({self.email})"


class UniversityMembership(models.Model):
    class MembershipType(models.TextChoices):
        STUDENT = "student", "طالب"
        INSTRUCTOR = "instructor", "مدرس مسؤول"
        UNIVERSITY_ADMIN = "university_admin", "مسؤول جامعة"

    class Status(models.TextChoices):
        PENDING = "pending", "قيد الانتظار"
        ACTIVE = "active", "نشط"
        SUSPENDED = "suspended", "موقوف مؤقتاً"
        REVOKED = "revoked", "ملغي"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="memberships")
    university = models.ForeignKey(University, on_delete=models.PROTECT, related_name="members")
    membership_type = models.CharField(max_length=30, choices=MembershipType.choices)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.PENDING)
    joined_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_university_memberships"
        verbose_name = "عضوية جامعة"
        verbose_name_plural = "عضويات الجامعات"
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'university', 'membership_type'],
                name='unique_user_university_membership'
            )
        ]

    def __str__(self):
        return f"{self.user.username} - {self.university.code} ({self.membership_type})"


class StudentProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    membership = models.OneToOneField(
        UniversityMembership, 
        on_delete=models.CASCADE, 
        related_name="student_profile"
    )
    student_number = models.CharField(max_length=50, verbose_name="الرقم الأكاديمي")
    major = models.CharField(max_length=150, blank=True, null=True, verbose_name="التخصص الأكاديمي")
    department = models.CharField(max_length=150, blank=True, null=True, verbose_name="القسم الأكاديمي")
    academic_level = models.CharField(max_length=50, blank=True, null=True, verbose_name="المستوى الدراسي")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_student_profiles"
        verbose_name = "ملف طالب"
        verbose_name_plural = "ملفات الطلاب"

    @property
    def academic_number(self):
        return self.student_number

    def __str__(self):
        return f"طالب: {self.membership.user.username} ({self.student_number})"


class InstructorProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    membership = models.OneToOneField(
        UniversityMembership, 
        on_delete=models.CASCADE, 
        related_name="instructor_profile"
    )
    employee_number = models.CharField(max_length=50, blank=True, null=True)
    department = models.CharField(max_length=150, blank=True, null=True)
    job_title = models.CharField(max_length=100, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_instructor_profiles"
        verbose_name = "ملف مدرس"
        verbose_name_plural = "ملفات المدرسين"

    def __str__(self):
        return f"مدرس: {self.membership.user.username}"


class Role(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, null=True)
    is_system_role = models.BooleanField(default=False)

    class Meta:
        db_table = "vctp_roles"
        verbose_name = "دور"
        verbose_name_plural = "الأدوار"

    def __str__(self):
        return self.name


class Permission(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True, null=True)

    class Meta:
        db_table = "vctp_permissions"
        verbose_name = "صلاحية"
        verbose_name_plural = "الصلاحيات"

    def __str__(self):
        return self.code


class RolePermission(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="permissions")
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE, related_name="roles")

    class Meta:
        db_table = "vctp_role_permissions"
        constraints = [
            models.UniqueConstraint(fields=['role', 'permission'], name='unique_role_permission')
        ]


class UserRole(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="roles")
    role = models.ForeignKey(Role, on_delete=models.CASCADE)
    university = models.ForeignKey(University, on_delete=models.SET_NULL, blank=True, null=True)
    granted_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="granted_roles")
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = "vctp_user_roles"
        indexes = [
            models.Index(fields=['user', 'university']),
        ]

    def __str__(self):
        scope = self.university.code if self.university else "Platform-Wide"
        return f"{self.user.username} - {self.role.code} ({scope})"


class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs")
    university = models.ForeignKey(University, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_logs")
    action = models.CharField(max_length=255)
    entity_type = models.CharField(max_length=100)
    entity_id = models.CharField(max_length=255, blank=True, null=True)
    outcome = models.CharField(max_length=50, default="SUCCESS")
    source_ip = models.GenericIPAddressField(blank=True, null=True)
    correlation_id = models.CharField(max_length=100, blank=True, null=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_audit_logs"
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.created_at}] {self.action} by {self.actor}"


class Notification(models.Model):
    """نظام الإشعارات الموحد للمنصة (المقررات، الدروس، طلبات المختبرات، التجهيز، الجلسات)."""

    class NotificationType(models.TextChoices):
        LAB_REQUEST_SUBMITTED = "lab_request_submitted", "إرسال طلب مختبر"
        LAB_REQUEST_APPROVED = "lab_request_approved", "الموافقة على طلب المختبر"
        LAB_REQUEST_REJECTED = "lab_request_rejected", "رفض طلب المختبر"
        LAB_REQUEST_NEEDS_INFO = "lab_request_needs_info", "طلب توضيحات للمختبر"
        LAB_PROVISIONING_STARTED = "lab_provisioning_started", "بدء تجهيز المختبر"
        LAB_PROVISIONING_SUCCEEDED = "lab_provisioning_succeeded", "نجاح تجهيز المختبر"
        LAB_PROVISIONING_FAILED = "lab_provisioning_failed", "فشل تجهيز المختبر"
        LAB_READY = "lab_ready", "المختبر جاهز للمراجعة"
        LESSON_PUBLISHED = "lesson_published", "نشر درس جديد"
        SESSION_ENDED = "session_ended", "انتهاء جلسة المختبر"
        GENERAL = "general", "إشعار عام"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="notifications"
    )
    university = models.ForeignKey(
        University, on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications"
    )
    notification_type = models.CharField(
        max_length=50,
        choices=NotificationType.choices,
        default=NotificationType.GENERAL,
        db_index=True,
    )
    title = models.CharField(max_length=255)
    message = models.TextField()
    entity_type = models.CharField(max_length=100, blank=True, default="")
    entity_id = models.CharField(max_length=255, blank=True, default="")
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_notifications"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read"]),
        ]

    def __str__(self):
        return f"Notification({self.notification_type}) -> {self.recipient.username}"
