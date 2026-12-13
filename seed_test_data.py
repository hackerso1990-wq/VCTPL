import os
import django
from datetime import timedelta
from django.utils import timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.universities.models import University
from apps.authentication.models import (
    User, UniversityMembership, StudentProfile, InstructorProfile, Role, UserRole
)
from apps.courses.models import (
    Course, UniversityCourse, InstructorCourse, Enrollment, Activity, ActivityAssignment
)
from apps.lab_orchestrator.models import (
    Lab, LabScenario, LabAssignment, LabSession
)

def run():
    print("⏳ بدء حقن بيانات الاختبار الأولية...")

    # 1. إنشاء الجامعات
    u_yemen, _ = University.objects.get_or_create(
        code="YEMEN_UNIV",
        defaults={"name": "جامعة اليمنية", "description": "الجامعة الشريكة الأولى"}
    )
    u_usty, _ = University.objects.get_or_create(
        code="USTY",
        defaults={"name": "جامعة العلوم والتكنولوجيا", "description": "الجامعة الشريكة الثانية"}
    )
    print(f"✓ تم تجهيز الجامعات: {u_yemen.code}, {u_usty.code}")

    # 2. إنشاء المستخدمين
    u_student, _ = User.objects.get_or_create(
        username="student_ali",
        defaults={"email": "ali@student.yemen.edu", "first_name": "علي"}
    )
    u_student.set_password("StudentPass2026!")
    u_student.save()

    u_inst, _ = User.objects.get_or_create(
        username="instructor_ahmed",
        defaults={"email": "ahmed@faculty.yemen.edu", "first_name": "أحمد"}
    )
    u_inst.set_password("InstructorPass2026!")
    u_inst.save()

    # 3. العضويات والبروفايلات
    m_student, _ = UniversityMembership.objects.get_or_create(
        user=u_student,
        university=u_yemen,
        membership_type=UniversityMembership.MembershipType.STUDENT,
        defaults={"status": UniversityMembership.Status.ACTIVE}
    )
    StudentProfile.objects.get_or_create(
        membership=m_student,
        defaults={"student_number": "ST-2026-001", "department": "الأمن السيبراني", "academic_level": "المستوى الرابع"}
    )

    m_inst, _ = UniversityMembership.objects.get_or_create(
        user=u_inst,
        university=u_yemen,
        membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
        defaults={"status": UniversityMembership.Status.ACTIVE}
    )
    p_inst, _ = InstructorProfile.objects.get_or_create(
        membership=m_inst,
        defaults={"employee_number": "FAC-8810", "department": "الأمن السيبراني", "job_title": "أستاذ مقرر مساعد"}
    )
    print("✓ تم تجهيز عضويات وملفات الطالب والمدرس بنجاح.")

    # 4. المقررات والتسجيل
    c_web, _ = Course.objects.get_or_create(
        code="CSEC101",
        defaults={"title": "أساسيات أمن تطبيقات الويب", "description": "تحليل ثغرات OWASP Top 10 وطرق الحماية"}
    )

    offering, _ = UniversityCourse.objects.get_or_create(
        university=u_yemen,
        course=c_web,
        academic_year="2025/2026",
        term="الفصل الثاني",
        section_code="SEC-01"
    )

    InstructorCourse.objects.get_or_create(
        instructor_profile=p_inst,
        university_course=offering,
        defaults={"assignment_type": "LEAD"}
    )

    p_student = m_student.student_profile
    enrollment, _ = Enrollment.objects.get_or_create(
        student_profile=p_student,
        university_course=offering
    )
    print("✓ تم طرح الشعبة وتسجيل الطالب وتعيين المدرس.")

    # 5. المعمل الافتراضي وتكليفه وجلسة التشغيل
    lab_sqli, _ = Lab.objects.get_or_create(
        name="مختبر استغلال ثغرات حقن الأوامر SQL Injection",
        defaults={
            "difficulty": "BEGINNER",
            "visibility": "UNIVERSITY",
            "owner_university": u_yemen,
            "created_by": u_inst,
            "status": "PUBLISHED"
        }
    )

    scenario_v1, _ = LabScenario.objects.get_or_create(
        lab=lab_sqli,
        version=1,
        defaults={
            "title": "سيناريو استخراج قواعد البيانات غير المصرح بها",
            "configuration_ref": "vulnerables/web-dvwa:latest",
            "resource_profile": {"ram_limit": "256m", "cpu_limit": 0.5},
            "time_limit_seconds": 3600,
            "status": "PUBLISHED"
        }
    )

    assignment, _ = LabAssignment.objects.get_or_create(
        university_course=offering,
        lab_scenario=scenario_v1,
        defaults={
            "instructions": "قم بالدخول على عنوان المنفذ واختراق نموذج تسجيل الدخول عبر SQLi.",
            "due_at": timezone.now() + timedelta(days=7),
            "max_score": 15.0,
            "status": "PUBLISHED"
        }
    )

    session, _ = LabSession.objects.get_or_create(
        enrollment=enrollment,
        lab_assignment=assignment,
        lab_scenario=scenario_v1,
        defaults={
            "status": "RUNNING",
            "runtime_reference": "sandbox-dvwa-csec101-demo",
            "runtime_port": "8085",
            "expires_at": timezone.now() + timedelta(hours=1)
        }
    )

    print("✓ تم إنشاء المعمل والتكليف وسجل جلسة التشغيل الحية.")
    print("\n🎉 اكتمل حقن بيانات الاختبار بنجاح تام وبدون أي تعارض في القيود!")

if __name__ == '__main__':
    run()
