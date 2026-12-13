import uuid
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from apps.universities.models import University
from apps.authentication.models import User, StudentProfile, InstructorProfile

class Course(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    code = models.CharField(max_length=50, unique=True, verbose_name="رمز المقرر")
    title = models.CharField(max_length=255, verbose_name="اسم المقرر")
    description = models.TextField(blank=True, null=True, verbose_name="الوصف")
    level = models.CharField(max_length=50, blank=True, null=True, default="المستوى الرابع", verbose_name="المستوى الدراسي")
    credit_hours = models.PositiveIntegerField(default=3, verbose_name="الساعات المعتمدة")
    university = models.ForeignKey(
        University,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="owned_courses",
        verbose_name="الجامعة التابع لها"
    )
    is_active = models.BooleanField(default=True, verbose_name="نشط")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_courses"
        verbose_name = "مقرر"
        verbose_name_plural = "المقررات المركزية"

    def __str__(self):
        return f"[{self.code}] {self.title}"


class CourseLab(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="course_labs", verbose_name="المقرر")
    lab = models.ForeignKey('lab_orchestrator.Lab', on_delete=models.CASCADE, related_name="assigned_courses", verbose_name="المعمل")
    order_index = models.PositiveIntegerField(default=1, verbose_name="ترتيب المعمل بالمقرر")
    is_mandatory = models.BooleanField(default=True, verbose_name="معمل إلزامي")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_course_labs"
        verbose_name = "معمل المقرر"
        verbose_name_plural = "معامل المقررات"
        ordering = ["order_index"]
        unique_together = ('course', 'lab')

    def __str__(self):
        return f"{self.course.code} - Lab: {self.lab.name} (Order: {self.order_index})"


class LabProposal(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "قيد المراجعة"
        APPROVED = "approved", "معتمد ومفعّل"
        REJECTED = "rejected", "مرفوض"
        NEEDS_INFO = "needs_info", "بحاجة لتوضيحات"
        CANCELLED = "cancelled", "ملغي"

    class LabMode(models.TextChoices):
        INDIVIDUAL = "individual", "فردي لكل طالب"
        SHARED = "shared", "مشترك لمجموعة طلاب"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    instructor = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="submitted_proposals",
        verbose_name="المدرس مقدم المقترح"
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lab_proposals",
        verbose_name="المقرر المرتبط"
    )
    lesson = models.ForeignKey(
        'Lesson',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lab_proposals",
        verbose_name="الدرس المرتبط"
    )
    template = models.ForeignKey(
        'lab_orchestrator.LabTemplate',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proposals",
        verbose_name="القالب المرجعي"
    )
    lab = models.ForeignKey(
        'lab_orchestrator.Lab',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="proposals",
        verbose_name="المعمل المنشأ"
    )
    title = models.CharField(max_length=255, verbose_name="عنوان المعمل المقترح")
    description = models.TextField(verbose_name="التوصيف الفني والتعليمي للمعمل")
    category = models.CharField(max_length=50, default="web", verbose_name="المجال التقني")
    difficulty = models.CharField(max_length=30, default="medium", verbose_name="مستوى الصعوبة")
    docker_image = models.CharField(max_length=255, blank=True, null=True, verbose_name="صورة Docker المقترحة")
    max_duration_min = models.PositiveIntegerField(default=120, verbose_name="المدة المقترحة (بالدقائق)")
    lab_mode = models.CharField(max_length=20, choices=LabMode.choices, default=LabMode.INDIVIDUAL)
    expected_students = models.PositiveIntegerField(default=30)
    group_size = models.PositiveIntegerField(default=1)
    structured_spec = models.JSONField(default=dict, blank=True, verbose_name="المواصفات المنظمة للطلب")
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.PENDING,
        verbose_name="حالة المقترح"
    )
    rejection_reason = models.TextField(blank=True, null=True, verbose_name="مسوغات الرفض الفنية والتوجيهية")
    needs_info_note = models.TextField(blank=True, default="", verbose_name="ملاحظات طلب التوضيح")
    reviewed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_proposals",
        verbose_name="مدقق المقترح"
    )
    proposed_at = models.DateTimeField(auto_now_add=True, verbose_name="تاريخ التقديم")
    reviewed_at = models.DateTimeField(null=True, blank=True, verbose_name="تاريخ المراجعة والاعتماد")
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "vctp_lab_proposals"
        verbose_name = "مقترح معمل تدريبي"
        verbose_name_plural = "مقترحات المعامل التدريبية"
        ordering = ["-proposed_at"]

    def __str__(self):
        return f"مقترح: {self.title} ({self.status}) - {self.instructor.username}"


class UniversityCourse(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university = models.ForeignKey(University, on_delete=models.PROTECT, related_name="released_courses")
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name="university_offerings")
    academic_year = models.CharField(max_length=20, verbose_name="السنة الدراسية")
    term = models.CharField(max_length=50, verbose_name="الفصل")
    section_code = models.CharField(max_length=50, verbose_name="رمز الشعبة")
    status = models.CharField(max_length=50, default="active")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_university_courses"
        verbose_name = "مقرر متاح للجامعة"
        verbose_name_plural = "إتاحة المقررات للجامعات"
        unique_together = ('university', 'course', 'academic_year', 'term', 'section_code')

    def __str__(self):
        return f"{self.course.code} - {self.section_code} ({self.university.code})"


class InstructorCourse(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    instructor_profile = models.ForeignKey(InstructorProfile, on_delete=models.CASCADE, related_name="assigned_courses")
    university_course = models.ForeignKey(UniversityCourse, on_delete=models.CASCADE, related_name="course_instructors")
    assignment_type = models.CharField(max_length=50, default="LEAD")
    is_active = models.BooleanField(default=True, db_index=True)
    assigned_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="course_assignments_made")
    assigned_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "vctp_instructor_courses"
        unique_together = ('instructor_profile', 'university_course')
        constraints = [
            models.UniqueConstraint(
                fields=["university_course"],
                condition=Q(assignment_type="LEAD", is_active=True),
                name="uniq_active_lead_instructor_per_uc",
            )
        ]

    def clean(self):
        if self.instructor_profile_id and self.university_course_id:
            inst_uni = self.instructor_profile.membership.university_id
            course_uni = self.university_course.university_id
            if inst_uni != course_uni:
                raise ValidationError("لا يمكن إسناد مقرر إلى مدرس من جامعة أخرى.")

    def save(self, *args, **kwargs):
        self.clean()
        return super().save(*args, **kwargs)


class Enrollment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    student_profile = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="enrollments")
    university_course = models.ForeignKey(UniversityCourse, on_delete=models.PROTECT, related_name="enrolled_students")
    status = models.CharField(max_length=30, default="active")
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_enrollments"
        unique_together = ('student_profile', 'university_course')

    def __str__(self):
        return f"{self.student_profile.membership.user.username} -> {self.university_course}"


class Activity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=255)
    description = models.TextField()
    activity_type = models.CharField(max_length=50)
    max_score = models.DecimalField(max_digits=5, decimal_places=2)
    is_auto_graded = models.BooleanField(default=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_activities"


class ActivityAssignment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    activity = models.ForeignKey(Activity, on_delete=models.CASCADE)
    university_course = models.ForeignKey(UniversityCourse, on_delete=models.CASCADE, related_name="activities")
    available_from = models.DateTimeField(blank=True, null=True)
    due_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default="PUBLISHED")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_activity_assignments"


class ActivityAttempt(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="activity_attempts")
    activity_assignment = models.ForeignKey(ActivityAssignment, on_delete=models.CASCADE, related_name="attempts")
    attempt_number = models.PositiveIntegerField()
    score = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    response_data = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_activity_attempts"
        unique_together = ('enrollment', 'activity_assignment', 'attempt_number')


class Exam(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university_course = models.ForeignKey(UniversityCourse, on_delete=models.CASCADE, related_name="exams")
    title = models.CharField(max_length=255)
    duration_seconds = models.PositiveIntegerField()
    max_attempts = models.PositiveIntegerField(default=1)
    max_score = models.DecimalField(max_digits=5, decimal_places=2)
    status = models.CharField(max_length=30, default="DRAFT")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_exams"


class Question(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question_type = models.CharField(max_length=30)
    prompt = models.TextField()
    default_points = models.DecimalField(max_digits=5, decimal_places=2)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_questions"


class QuestionOption(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name="options")
    option_text = models.TextField()
    display_order = models.PositiveIntegerField()
    is_correct = models.BooleanField(default=False)

    class Meta:
        db_table = "vctp_question_options"
        unique_together = ('question', 'display_order')


class ExamQuestion(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="exam_questions")
    question = models.ForeignKey(Question, on_delete=models.PROTECT)
    display_order = models.PositiveIntegerField()
    points = models.DecimalField(max_digits=5, decimal_places=2)

    class Meta:
        db_table = "vctp_exam_questions"
        unique_together = (('exam', 'question'), ('exam', 'display_order'))


class ExamAttempt(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="exam_attempts")
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="attempts")
    attempt_number = models.PositiveIntegerField()
    started_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    score = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    question_snapshot = models.JSONField(default=dict)

    class Meta:
        db_table = "vctp_exam_attempts"
        unique_together = ('enrollment', 'exam', 'attempt_number')


class StudentAnswer(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    exam_attempt = models.ForeignKey(ExamAttempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(Question, on_delete=models.PROTECT)
    selected_option_ids = models.JSONField(default=list)
    answer_text = models.TextField(blank=True, null=True)
    awarded_points = models.DecimalField(max_digits=5, decimal_places=2, blank=True, null=True)
    is_correct = models.BooleanField(blank=True, null=True)

    class Meta:
        db_table = "vctp_student_answers"


class StudentProgress(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.OneToOneField(Enrollment, on_delete=models.CASCADE, related_name="progress")
    completion_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0.0)
    activities_completed = models.PositiveIntegerField(default=0)
    labs_completed = models.PositiveIntegerField(default=0)
    exams_completed = models.PositiveIntegerField(default=0)
    calculated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_student_progress"


class TrainingResult(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="training_results")
    total_score = models.DecimalField(max_digits=5, decimal_places=2)
    percentage = models.DecimalField(max_digits=5, decimal_places=2)
    result_status = models.CharField(max_length=30, default="FINAL")
    approved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    revision_number = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_training_results"


class PlatformRequest(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    requester = models.ForeignKey(User, on_delete=models.CASCADE, related_name="platform_requests")
    university = models.ForeignKey(University, on_delete=models.SET_NULL, null=True, blank=True)
    request_type = models.CharField(max_length=100)
    subject = models.CharField(max_length=255)
    description = models.TextField()
    status = models.CharField(max_length=30, default="OPEN")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_platform_requests"


# ---------------------------------------------------------------------------
# Interactive Content Library & Block-Based Lessons
# ---------------------------------------------------------------------------

class InteractiveContentCategory(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True, default="")
    icon = models.CharField(max_length=50, default="Layers")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "vctp_interactive_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class InteractiveContentItem(models.Model):
    class ContentType(models.TextChoices):
        ILLUSTRATION = "illustration", "صورة توضيحية"
        DIAGRAM = "diagram", "مخطط تقني"
        ANIMATION = "animation", "رسم متحرك"
        SIMULATION = "simulation", "محاكاة تفاعلية"
        MODEL_3D = "model_3d", "مجسم ثلاثي الأبعاد"
        INTERACTIVE_ACTIVITY = "interactive_activity", "نشاط تفاعلي"

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "قيد المراجعة"
        APPROVED = "approved", "معتمد"
        DISABLED = "disabled", "معطّل"

    class RenderMode(models.TextChoices):
        NATIVE_COMPONENT = "native_component", "مكون تفاعلي مدمج"
        SVG_DIAGRAM = "svg_diagram", "مخطط متجهي آمن"
        CANVAS_3D = "canvas_3d", "عرض ثلاثي الأبعاد آمن"
        STEP_SIMULATOR = "step_simulator", "محاكي خطوات تفاعلي"
        SANDBOXED_MEDIA = "sandboxed_media", "وسائط معزولة"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=255)
    description = models.TextField()
    content_type = models.CharField(max_length=30, choices=ContentType.choices, db_index=True)
    category = models.ForeignKey(
        InteractiveContentCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="items",
    )
    topic = models.CharField(max_length=150, db_index=True)
    concepts = models.JSONField(default=list, blank=True)
    learning_objectives = models.JSONField(default=list, blank=True)
    level = models.CharField(max_length=50, default="intermediate")
    skills = models.JSONField(default=list, blank=True)
    keywords = models.JSONField(default=list, blank=True)
    technologies = models.JSONField(default=list, blank=True)
    language = models.CharField(max_length=20, default="both")
    runtime_requirements = models.CharField(max_length=255, blank=True, default="متصفح حديث فقط")
    render_mode = models.CharField(max_length=30, choices=RenderMode.choices, default=RenderMode.STEP_SIMULATOR)
    component_key = models.CharField(max_length=100, blank=True, default="")
    media_url = models.CharField(max_length=500, blank=True, default="")
    payload = models.JSONField(default=dict, blank=True)
    version = models.PositiveIntegerField(default=1)
    approval_status = models.CharField(
        max_length=20,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.APPROVED,
        db_index=True,
    )
    source_attribution = models.CharField(max_length=255, blank=True, default="مكتبة VCTPL المركزية")
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_interactive_items")
    approved_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_interactive_items")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_interactive_items"
        ordering = ["title"]

    def __str__(self):
        return f"{self.title} ({self.content_type} v{self.version})"


class Lesson(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "مسودة"
        PUBLISHED = "published", "منشور"
        ARCHIVED = "archived", "مؤرشف"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    university_course = models.ForeignKey(
        UniversityCourse, on_delete=models.CASCADE, related_name="lessons"
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    topic = models.CharField(max_length=150, blank=True, default="")
    objectives = models.JSONField(default=list, blank=True)
    level = models.CharField(max_length=50, default="intermediate")
    target_skills = models.JSONField(default=list, blank=True)
    prerequisites = models.JSONField(default=list, blank=True)
    keywords = models.JSONField(default=list, blank=True)
    estimated_minutes = models.PositiveIntegerField(default=30)
    references = models.JSONField(default=list, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    order_index = models.PositiveIntegerField(default=1)
    requires_lab = models.BooleanField(default=False)
    # كل درس يرتبط بصفر أو مختبر واحد فقط (0..1)
    lab_assignment = models.OneToOneField(
        'lab_orchestrator.LabAssignment',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lesson",
    )
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="created_lessons")
    published_at = models.DateTimeField(null=True, blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_lessons"
        ordering = ["order_index", "created_at"]

    def __str__(self):
        return f"{self.title} ({self.status})"


class LessonSection(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="sections")
    title = models.CharField(max_length=255)
    order_index = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_lesson_sections"
        ordering = ["order_index", "created_at"]

    def __str__(self):
        return f"{self.lesson.title} :: {self.title}"


class LessonContentBlock(models.Model):
    class BlockType(models.TextChoices):
        HEADING = "heading", "عنوان"
        PARAGRAPH = "paragraph", "فقرة"
        LIST = "list", "قائمة"
        TABLE = "table", "جدول"
        DEFINITION = "definition", "تعريف"
        NOTE = "note", "ملاحظة"
        WARNING = "warning", "تحذير"
        SUMMARY = "summary", "ملخص"
        IMAGE = "image", "صورة"
        VIDEO = "video", "فيديو"
        AUDIO = "audio", "صوت"
        FILE = "file", "ملف مرفق"
        PDF = "pdf", "ملف PDF"
        LINK = "link", "رابط"
        CODE = "code", "مقطع برمجي"
        TERMINAL_COMMAND = "terminal_command", "أمر طرفية"
        DIAGRAM = "diagram", "مخطط تفاعلي"
        ANIMATION = "animation", "رسم متحرك"
        SIMULATION = "simulation", "محاكاة تفاعلية"
        MODEL_3D = "model_3d", "مجسم ثلاثي الأبعاد"
        ACTIVITY = "activity", "نشاط تفاعلي"
        QUIZ = "quiz", "اختبار قصير"
        LAB_GUIDE = "lab_guide", "دليل المختبر"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    section = models.ForeignKey(LessonSection, on_delete=models.CASCADE, related_name="blocks")
    block_type = models.CharField(max_length=30, choices=BlockType.choices)
    title = models.CharField(max_length=255, blank=True, default="")
    content = models.JSONField(default=dict, blank=True)
    interactive_item = models.ForeignKey(
        InteractiveContentItem,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="lesson_blocks",
    )
    order_index = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_lesson_content_blocks"
        ordering = ["order_index", "created_at"]


class LessonProgress(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="lesson_progress")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="student_progress")
    completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "vctp_lesson_progress"
        unique_together = ("enrollment", "lesson")
