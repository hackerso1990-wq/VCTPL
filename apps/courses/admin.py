from django.contrib import admin
from .models import (
    Course, UniversityCourse, InstructorCourse, Enrollment,
    Activity, ActivityAssignment, ActivityAttempt,
    Exam, Question, QuestionOption, ExamQuestion, ExamAttempt,
    StudentAnswer, StudentProgress, TrainingResult, PlatformRequest
)

@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ('code', 'title', 'is_active')
    search_fields = ('code', 'title')

@admin.register(UniversityCourse)
class UniversityCourseAdmin(admin.ModelAdmin):
    list_display = ('course', 'university', 'academic_year', 'term', 'section_code', 'status')
    list_filter = ('university', 'academic_year', 'status')

@admin.register(Enrollment)
class EnrollmentAdmin(admin.ModelAdmin):
    list_display = ('student_profile', 'university_course', 'status', 'enrolled_at')
    list_filter = ('status', 'university_course__university')

admin.site.register(InstructorCourse)
admin.site.register(Activity)
admin.site.register(ActivityAssignment)
admin.site.register(ActivityAttempt)
admin.site.register(Exam)
admin.site.register(Question)
admin.site.register(QuestionOption)
admin.site.register(ExamQuestion)
admin.site.register(ExamAttempt)
admin.site.register(StudentAnswer)
admin.site.register(StudentProgress)
admin.site.register(TrainingResult)
admin.site.register(PlatformRequest)
