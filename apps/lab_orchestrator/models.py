import uuid
from decimal import Decimal
from django.db import models
from apps.universities.models import University
from apps.authentication.models import User
from apps.courses.models import UniversityCourse, Enrollment

class Lab(models.Model):
    class Visibility(models.TextChoices):
        PLATFORM = "platform", "على مستوى المنصة كاملة"
        UNIVERSITY = "university", "محصور بجامعة محددة"

    class Status(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PUBLISHED = "published", "منشور وجاهز"
        ARCHIVED = "archived", "مؤرشف"

    class LifecycleState(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PROVISIONED = "provisioned", "مجهّز تقنياً"
        READY = "ready", "جاهز للاختبار والمراجعة"
        RUNNING = "running", "قيد التشغيل"
        STOPPED = "stopped", "متوقف"
        PUBLISHED = "published", "منشور ومتاح للطلاب"
        ARCHIVED = "archived", "مؤرشف"

    class LabMode(models.TextChoices):
        INDIVIDUAL = "individual", "فردي لكل طالب"
        SHARED = "shared", "مشترك لمجموعة طلاب"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner_university = models.ForeignKey(
        University, 
        on_delete=models.SET_NULL, 
        blank=True, 
        null=True, 
        verbose_name="الجامعة المالكة"
    )
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, verbose_name="منشئ المختبر")
    name = models.CharField(max_length=255, verbose_name="اسم المعمل")
    description = models.TextField(blank=True, null=True, verbose_name="وصف المعمل ومخرجات التعلم")
    category = models.CharField(max_length=50, default="web", verbose_name="المجال التقني (ويب، شبكات، تشفير...)")
    difficulty = models.CharField(max_length=30, default="medium", verbose_name="مستوى الصعوبة")
    docker_image = models.CharField(max_length=255, default="vctp/web-lab:latest", verbose_name="صورة Docker التشغيلية")
    max_duration_min = models.PositiveIntegerField(default=120, verbose_name="الحد الزمني الأقصى للجلسة (بالدقائق)")
    memory_limit_mb = models.PositiveIntegerField(default=1024, verbose_name="سقف الذاكرة العشوائية (ميجابايت)")
    cpu_limit = models.DecimalField(max_digits=3, decimal_places=1, default=1.0, verbose_name="سقف المعالج (CPU Cores)")
    flag_hash = models.CharField(max_length=255, blank=True, null=True, verbose_name="راية الحل أو توقيع التحقق")
    visibility = models.CharField(
        max_length=30, 
        choices=Visibility.choices, 
        default=Visibility.UNIVERSITY, 
        verbose_name="نطاق الظهور"
    )
    status = models.CharField(
        max_length=30, 
        choices=Status.choices, 
        default=Status.DRAFT, 
        verbose_name="الحالة التشغيلية"
    )
    lifecycle_state = models.CharField(
        max_length=30,
        choices=LifecycleState.choices,
        default=LifecycleState.DRAFT,
        db_index=True,
        verbose_name="حالة دورة حياة المختبر",
    )
    lab_mode = models.CharField(
        max_length=20,
        choices=LabMode.choices,
        default=LabMode.INDIVIDUAL,
        verbose_name="نمط المختبر",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_labs"
        verbose_name = "مختبر تعريفي"
        verbose_name_plural = "بنك المختبرات والسيناريوهات"

    @property
    def title(self):
        return self.name

    def __str__(self):
        return self.name


class LabScenario(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PUBLISHED = "published", "منشور"
        RETIRED = "retired", "مستبعد تاريخياً"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lab = models.ForeignKey(
        Lab, 
        on_delete=models.CASCADE, 
        related_name="scenarios", 
        verbose_name="المختبر الأصلي"
    )
    version = models.PositiveIntegerField(default=1, verbose_name="رقم النسخة المرجعية")
    title = models.CharField(max_length=255, verbose_name="عنوان السيناريو")
    description = models.TextField(verbose_name="وصف السيناريو التدريبي")
    time_limit_seconds = models.PositiveIntegerField(
        default=7200, 
        help_text="الحد الزمني الأقصى للجلسة بالثواني (مثلاً ساعتان = 7200)"
    )
    evaluation_spec = models.JSONField(
        default=dict,
        blank=True,
        help_text="مواصفات التقييم الآلي: نوع المقيم، الـ Flag، شروط فحص المنفذ أو السكربت"
    )
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_scenarios"
        verbose_name = "نسخة سيناريو تشغيلي"
        verbose_name_plural = "نسخ السيناريوهات التشغيلية"
        unique_together = ('lab', 'version')

    def __str__(self):
        return f"{self.lab.name} - v{self.version}"


class DockerHost(models.Model):
    class Status(models.TextChoices):
        ONLINE = "online", "متصل ونشط"
        OFFLINE = "offline", "غير متصل"
        DEGRADED = "degraded", "محدود الكفاءة"
        MAINTENANCE = "maintenance", "قيد الصيانة"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, default="الخادم الرئيسي (Local Docker Host)", verbose_name="اسم الخادم")
    daemon_url = models.CharField(max_length=255, default="unix://var/run/docker.sock", verbose_name="عنوان Docker Daemon")
    is_active = models.BooleanField(default=True, verbose_name="نشط تشغيلياً")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ONLINE, verbose_name="الحالة الفنية")
    
    # السعة العتادية المكتشفة من Docker Engine
    total_cpu_cores = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.0"), verbose_name="إجمالي الأنوية المكتشفة (Cores)")
    total_memory_bytes = models.BigIntegerField(default=0, verbose_name="إجمالي الذاكرة المكتشفة (Bytes)")
    
    # احتياطي نظام التشغيل والمنصة وقاعدة البيانات
    system_reserved_cpu_cores = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("1.0"), verbose_name="احتياطي النظام للمعالج (Cores)")
    system_reserved_memory_bytes = models.BigIntegerField(default=1024 * 1024 * 1024, verbose_name="احتياطي النظام للذاكرة (Bytes)")
    
    # سقف الميزانية المعتمدة للمختبرات (0 تعني حساب تلقائي: الإجمالي - الاحتياطي)
    cpu_budget_cores = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.0"), verbose_name="سقف ميزانية المعالج للمختبرات (0 = تلقائي)")
    memory_budget_bytes = models.BigIntegerField(default=0, verbose_name="سقف ميزانية الذاكرة للمختبرات (0 = تلقائي)")
    
    max_containers_limit = models.PositiveIntegerField(default=50, verbose_name="الحد الأقصى لعدد الحاويات المتزامنة")
    last_heartbeat_at = models.DateTimeField(null=True, blank=True, verbose_name="آخر فحص نبض")
    server_version = models.CharField(max_length=50, blank=True, null=True, verbose_name="إصدار Docker")
    operating_system = models.CharField(max_length=100, blank=True, null=True, verbose_name="نظام التشغيل للمضيف")
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_docker_hosts"
        verbose_name = "خادم Docker"
        verbose_name_plural = "خوادم تشغيل Docker"

    def __str__(self):
        return f"{self.name} ({self.get_status_display()})"

    @property
    def effective_cpu_budget(self) -> Decimal:
        """الميزانية المتاحة للمختبرات للـ CPU بعد خصم الاحتياطي أو المحددة يدوياً من الإدارة."""
        if self.cpu_budget_cores and self.cpu_budget_cores > Decimal("0.0"):
            return self.cpu_budget_cores
        available = Decimal(str(self.total_cpu_cores)) - Decimal(str(self.system_reserved_cpu_cores))
        return max(Decimal("0.0"), available)

    @property
    def effective_memory_budget(self) -> int:
        """الميزانية المتاحة للمختبرات للذاكرة بعد خصم الاحتياطي أو المحددة يدوياً من الإدارة."""
        if self.memory_budget_bytes and self.memory_budget_bytes > 0:
            return self.memory_budget_bytes
        available = int(self.total_memory_bytes) - int(self.system_reserved_memory_bytes)
        return max(0, available)


class ComponentResourceProfile(models.Model):
    class Archetype(models.TextChoices):
        TARGET = "target", "هدف قابل للاختراق (Target)"
        ATTACKER = "attacker", "منصة هجوم واختراق (Attacker)"
        SERVICE = "service", "خدمة أو تطبيق ويب (Service)"
        GATEWAY = "gateway", "بوابة شبكية أو جدار حماية (Gateway)"
        DESKTOP = "desktop", "سطح مكتب تفاعلي رسومي (Desktop/GUI)"
        GENERIC = "generic", "مكون افتراضي عام (Generic)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100, verbose_name="اسم ملف الموارد")
    archetype = models.CharField(max_length=30, choices=Archetype.choices, default=Archetype.GENERIC, verbose_name="تصنيف المكون")
    image_pattern = models.CharField(
        max_length=255, 
        blank=True, 
        null=True,
        help_text="نمط أو اسم صورة Docker (مثل: vulnerables/web-dvwa:latest أو kalilinux/* أو nginx:*)",
        verbose_name="نمط صورة Docker"
    )
    cpu_limit = models.DecimalField(
        max_digits=4, 
        decimal_places=2, 
        default=Decimal("0.50"), 
        verbose_name="سقف المعالج (Cores)"
    )
    memory_limit = models.CharField(
        max_length=20, 
        default="256m", 
        verbose_name="سقف الذاكرة (نص: 256m / 512m / 1g)"
    )
    memory_limit_bytes = models.BigIntegerField(
        default=256 * 1024 * 1024, 
        verbose_name="سقف الذاكرة (Bytes)"
    )
    storage_limit_mb = models.PositiveIntegerField(
        default=1024, 
        help_text="الحد التخزيني الاسترشادي (بالميجابايت). تنبيه فني: الإنفاذ الفعلي الصارم يتطلب دعم overlay2 مع pquota على مستوى ملفات المضيف.",
        verbose_name="حد التخزين الاسترشادي (MB)"
    )
    is_approved = models.BooleanField(
        default=True, 
        verbose_name="معتمد من إدارة المنصة"
    )
    is_default = models.BooleanField(
        default=False, 
        verbose_name="الملف الافتراضي الاحتياطي"
    )
    description = models.TextField(blank=True, null=True, verbose_name="الوصف ومبررات التخصيص")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_component_resource_profiles"
        verbose_name = "ملف موارد المكون (Resource Profile)"
        verbose_name_plural = "ملفات الموارد المعتمدة للمكونات"
        indexes = [
            models.Index(fields=["image_pattern", "is_approved"]),
            models.Index(fields=["archetype", "is_approved"]),
        ]

    def __str__(self):
        approved_text = "معتمد" if self.is_approved else "غير معتمد"
        return f"{self.name} [{self.get_archetype_display()}] - {self.cpu_limit} CPU, {self.memory_limit} RAM ({approved_text})"


class ScenarioComponent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    scenario = models.ForeignKey(
        LabScenario, 
        on_delete=models.CASCADE, 
        related_name="components", 
        verbose_name="السيناريو التابع له"
    )
    resource_profile = models.ForeignKey(
        ComponentResourceProfile,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="assigned_components",
        verbose_name="ملف الموارد المعتمد"
    )
    component_name = models.CharField(
        max_length=100, 
        help_text="اسم النظام والـ Hostname داخل شبكة المعمل (مثل: victim-server أو kali-box)"
    )
    docker_image = models.CharField(
        max_length=255, 
        help_text="اسم الصورة الرسمية الثابتة وإصدارها (مثل: vulnerables/web-dvwa:latest)"
    )
    cpu_limit = models.DecimalField(
        max_digits=3, 
        decimal_places=2, 
        default=0.50, 
        help_text="حصة المعالج المسموحة (0.5 = نصف نواة)"
    )
    memory_limit = models.CharField(
        max_length=20, 
        default="128m", 
        help_text="سقف الذاكرة العشوائية (مثل: 128m أو 256m)"
    )
    internal_port = models.PositiveIntegerField(
        default=80, 
        help_text="المنفذ الداخلي للخدمة داخل الحاوية"
    )
    is_accessible_via_web = models.BooleanField(
        default=True, 
        help_text="هل تفتح المنصة هذا المنفذ في متصفح الطالب عبر البوابة؟"
    )
    capabilities = models.JSONField(
        default=list, 
        blank=True, 
        help_text="صلاحيات كيرنل خاصة إن وجدت (مثل: ['NET_RAW', 'NET_ADMIN'])"
    )

    class Meta:
        db_table = "vctp_scenario_components"
        verbose_name = "مكون بيئة المختبر"
        verbose_name_plural = "مكونات بيئات المختبرات"

    def __str__(self):
        return f"{self.scenario.title} -> {self.component_name} ({self.docker_image})"


class LabAssignment(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PUBLISHED = "published", "منشور للطلاب"
        CLOSED = "closed", "مغلق"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university_course = models.ForeignKey(
        UniversityCourse, 
        on_delete=models.CASCADE, 
        related_name="labs", 
        verbose_name="الشعبة الأكاديمية"
    )
    lab_scenario = models.ForeignKey(
        LabScenario, 
        on_delete=models.PROTECT, 
        verbose_name="السيناريو المشغل"
    )
    instructions = models.TextField(verbose_name="تعليمات وتوجيهات المدرس للحل")
    available_from = models.DateTimeField(blank=True, null=True, verbose_name="متاح من تاريخ")
    due_at = models.DateTimeField(blank=True, null=True, verbose_name="تاريخ التسليم النهائي")
    max_score = models.DecimalField(max_digits=5, decimal_places=2, default=10.0, verbose_name="الدرجة القصوى")
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.DRAFT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_assignments"
        verbose_name = "تكليف مختبر"
        verbose_name_plural = "تكليفات المختبرات الأكاديمية"

    def __str__(self):
        return f"تكليف: {self.lab_scenario.lab.name} -> {self.university_course}"


class LabSession(models.Model):
    class LifecycleStatus(models.TextChoices):
        REQUESTED = "REQUESTED", "تم استلام الطلب"
        QUEUED = "QUEUED", "في طابور الانتظار (السيرفر ممتلئ)"
        PROVISIONING = "PROVISIONING", "جاري بناء البيئة والشبكات"
        RUNNING = "RUNNING", "يعمل حياً ومتاح للمتدرب"
        STOPPED = "STOPPED", "تم إنهاؤه وتنظيف الموارد"
        FAILED = "FAILED", "فشل التشغيل أو انهار النظام"
        EXPIRED = "EXPIRED", "انتهى الوقت وتم التدمير الذاتي"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.ForeignKey(
        Enrollment, 
        on_delete=models.CASCADE, 
        related_name="lab_sessions", 
        verbose_name="سياق الطالب الأكاديمي"
    )
    lab_assignment = models.ForeignKey(
        LabAssignment, 
        on_delete=models.CASCADE, 
        verbose_name="التكليف العملي التابع له"
    )
    lab_scenario = models.ForeignKey(
        LabScenario, 
        on_delete=models.PROTECT, 
        verbose_name="السيناريو التدريبي"
    )
    lab_group = models.ForeignKey(
        'LabGroup',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sessions",
        verbose_name="المجموعة المشتركة",
    )
    allocation_mode = models.CharField(
        max_length=20,
        default="individual",
        verbose_name="نمط التخصيص",
    )
    status = models.CharField(
        max_length=30, 
        choices=LifecycleStatus.choices, 
        default=LifecycleStatus.REQUESTED, 
        verbose_name="حالة الجلسة الحالية",
        db_index=True
    )
    idempotency_key = models.CharField(
        max_length=255, 
        blank=True, 
        null=True, 
        unique=True, 
        verbose_name="مفتاح منع تكرار الجلسات"
    )
    queue_position = models.PositiveIntegerField(default=0, verbose_name="الترتيب في طابور الانتظار")
    started_at = models.DateTimeField(blank=True, null=True, verbose_name="وقت بدء عمل المختبر الفعلي")
    expires_at = models.DateTimeField(verbose_name="وقت انتهاء الصلاحية والتدمير الذاتي", db_index=True)
    last_heartbeat_at = models.DateTimeField(blank=True, null=True, verbose_name="آخر إشارة حياة من المتصفح")
    cleanup_status = models.CharField(max_length=50, default="PENDING")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="تاريخ الإنشاء")

    class Meta:
        db_table = "vctp_lab_sessions"
        verbose_name = "جلسة تشغيل معمل حية"
        verbose_name_plural = "جلسات تشغيل المعامل الحية"
        indexes = [
            models.Index(fields=['status', 'expires_at']),
        ]

    def __str__(self):
        session_short = str(self.id)[:8]
        return f"جلسة {session_short} ({self.status}) - الطالب: {self.enrollment.student_profile.membership.user.username}"


class LabContainerNode(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lab_session = models.ForeignKey(
        LabSession, 
        on_delete=models.CASCADE, 
        related_name="runtime_nodes", 
        verbose_name="الجلسة التابع لها"
    )
    component = models.ForeignKey(
        ScenarioComponent, 
        on_delete=models.PROTECT, 
        verbose_name="المكون البرمجي الأصلي"
    )
    docker_container_id = models.CharField(max_length=255, blank=True, null=True, verbose_name="معرف الحاوية في دوكر")
    assigned_host_port = models.CharField(max_length=10, blank=True, null=True, verbose_name="المنفذ المستضيف الآمن")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_container_nodes"
        verbose_name = "عقدة حاوية مشغلة"
        verbose_name_plural = "عقد الحاويات المشغلة للجلسات"

    def __str__(self):
        return f"عقدة: {self.component.component_name} | Port: {self.assigned_host_port}"


class ResourceReservation(models.Model):
    class Status(models.TextChoices):
        RESERVED = "RESERVED", "محجوز مبدئياً تمهيداً للتجهيز"
        ACTIVE = "ACTIVE", "نشط ومرتبط بجلسة تعمل حياً"
        RELEASED = "RELEASED", "تم تحرير الموارد بنجاح"
        FAILED = "FAILED", "فشل التجهيز أو التنظيف (معلق)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.OneToOneField(
        LabSession, 
        on_delete=models.CASCADE, 
        related_name="resource_reservation",
        verbose_name="جلسة المختبر"
    )
    host = models.ForeignKey(
        DockerHost, 
        on_delete=models.PROTECT, 
        related_name="reservations",
        verbose_name="خادم Docker المستضيف"
    )
    reserved_cpu_cores = models.DecimalField(
        max_digits=5, 
        decimal_places=2, 
        default=Decimal("0.0"), 
        verbose_name="الأنوية المحجوزة (Cores)"
    )
    reserved_memory_bytes = models.BigIntegerField(
        default=0, 
        verbose_name="الذاكرة المحجوزة (Bytes)"
    )
    allocated_containers_count = models.PositiveIntegerField(
        default=1, 
        verbose_name="عدد الحاويات المخصصة"
    )
    status = models.CharField(
        max_length=20, 
        choices=Status.choices, 
        default=Status.RESERVED, 
        db_index=True,
        verbose_name="حالة الحجز"
    )
    reserved_at = models.DateTimeField(auto_now_add=True, verbose_name="وقت الحجز")
    released_at = models.DateTimeField(null=True, blank=True, verbose_name="وقت التحرير")

    class Meta:
        db_table = "vctp_resource_reservations"
        verbose_name = "حجز موارد مختبر"
        verbose_name_plural = "حجوزات الموارد التشغيلية"
        indexes = [
            models.Index(fields=["host", "status"]),
        ]

    def __str__(self):
        return f"حجز للجلسة {str(self.session_id)[:8]} - {self.reserved_cpu_cores} Cores, {self.reserved_memory_bytes // (1024*1024)}MB ({self.status})"


# ---------------------------------------------------------------------------
# Lab Templates, Declarative Specifications, Provisioning Jobs & Group Labs
# ---------------------------------------------------------------------------

class LabTemplate(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    description = models.TextField()
    learning_objective = models.TextField(blank=True, default="")
    topic = models.CharField(max_length=150, db_index=True)
    difficulty = models.CharField(max_length=30, default="medium")
    os_systems = models.JSONField(default=list, blank=True)
    components_spec = models.JSONField(default=list, blank=True)
    networks_spec = models.JSONField(default=list, blank=True)
    access_methods = models.JSONField(default=list, blank=True)
    lab_mode = models.CharField(max_length=20, default="individual")
    recommended_students = models.PositiveIntegerField(default=30)
    cpu_cores = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("1.00"))
    memory_mb = models.PositiveIntegerField(default=512)
    storage_mb = models.PositiveIntegerField(default=1024)
    prerequisites = models.JSONField(default=list, blank=True)
    restrictions = models.JSONField(default=list, blank=True)
    version = models.PositiveIntegerField(default=1)
    is_active = models.BooleanField(default=True, db_index=True)
    is_tested = models.BooleanField(default=False)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_lab_templates")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_lab_templates"
        ordering = ["name", "-version"]

    def __str__(self):
        return f"{self.name} (v{self.version})"


class LabSpecification(models.Model):
    class ValidationStatus(models.TextChoices):
        VALID = "valid", "صالح ومطابق للسياسات"
        INVALID = "invalid", "غير صالح"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(
        'courses.LabProposal',
        on_delete=models.CASCADE,
        related_name="specifications",
    )
    lab = models.ForeignKey(
        Lab,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="specifications",
    )
    version = models.PositiveIntegerField(default=1)
    declarative_spec = models.JSONField(default=dict)
    validation_status = models.CharField(
        max_length=20,
        choices=ValidationStatus.choices,
        default=ValidationStatus.VALID,
    )
    validation_errors = models.JSONField(default=list, blank=True)
    policy_warnings = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_specifications"
        ordering = ["-version", "-created_at"]


class ProvisioningJob(models.Model):
    class JobStatus(models.TextChoices):
        QUEUED = "QUEUED", "في الطابور"
        PROVISIONING = "PROVISIONING", "قيد التجهيز"
        TESTING = "TESTING", "قيد اختبار الجاهزية والعزل"
        COMPLETED = "COMPLETED", "مكتمل وجاهز"
        FAILED = "FAILED", "فشل التجهيز"
        CLEANING_UP = "CLEANING_UP", "قيد التنظيف"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    proposal = models.ForeignKey(
        'courses.LabProposal',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="provisioning_jobs",
    )
    lab = models.ForeignKey(
        Lab,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="provisioning_jobs",
    )
    specification = models.ForeignKey(
        LabSpecification,
        on_delete=models.PROTECT,
        related_name="provisioning_jobs",
    )
    status = models.CharField(
        max_length=20,
        choices=JobStatus.choices,
        default=JobStatus.QUEUED,
        db_index=True,
    )
    idempotency_key = models.CharField(max_length=255, unique=True)
    attempts = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=3)
    logs = models.JSONField(default=list, blank=True)
    error_message = models.TextField(blank=True, default="")
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_provisioning_jobs"
        ordering = ["-created_at"]


class LabGroup(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lab_assignment = models.ForeignKey(
        LabAssignment,
        on_delete=models.CASCADE,
        related_name="groups",
    )
    name = models.CharField(max_length=100)
    max_members = models.PositiveIntegerField(default=4)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_groups"
        unique_together = ("lab_assignment", "name")


class LabGroupMember(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    group = models.ForeignKey(LabGroup, on_delete=models.CASCADE, related_name="members")
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="lab_groups")
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_lab_group_members"
        unique_together = ("group", "enrollment")

