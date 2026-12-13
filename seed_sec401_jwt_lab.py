import os
import django
from datetime import timedelta
from django.utils import timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.universities.models import University
from apps.authentication.models import User, UniversityMembership, StudentProfile, InstructorProfile
from apps.courses.models import Course, UniversityCourse, InstructorCourse, Enrollment
from apps.lab_orchestrator.models import Lab, LabScenario, ScenarioComponent, LabAssignment

def seed_sec401():
    print("⏳ بدء تسجيل مقرر SEC-401 ومختبر JWT في قاعدة البيانات...")

    # 1. الجامعات الشريكة
    u_yemen = University.objects.filter(code="YEMEN_UNIV").first()
    if not u_yemen:
        u_yemen, _ = University.objects.get_or_create(
            code="YEMEN_UNIV",
            defaults={"name": "جامعة اليمنية", "description": "الجامعة الشريكة الأولى"}
        )

    u_usty = University.objects.filter(code="USTY").first()
    if not u_usty:
        u_usty, _ = University.objects.get_or_create(
            code="USTY",
            defaults={"name": "جامعة العلوم والتكنولوجيا", "description": "الجامعة الشريكة الثانية"}
        )

    # 2. المستخدمين (طالب ومدرس)
    u_student, _ = User.objects.get_or_create(
        username="student_ali",
        defaults={"email": "ali@student.yemen.edu", "first_name": "علي"}
    )
    u_inst, _ = User.objects.get_or_create(
        username="instructor_ahmed",
        defaults={"email": "ahmed@faculty.yemen.edu", "first_name": "أحمد"}
    )

    m_student, _ = UniversityMembership.objects.get_or_create(
        user=u_student,
        university=u_yemen,
        membership_type=UniversityMembership.MembershipType.STUDENT,
        defaults={"status": UniversityMembership.Status.ACTIVE}
    )
    p_student, _ = StudentProfile.objects.get_or_create(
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

    # 3. المقرر المركزي الرئيسي SEC-401
    course_sec401, created = Course.objects.update_or_create(
        code="SEC-401",
        defaults={
            "title": "اختبار اختراق تطبيقات الويب المتقدم (Advanced Web Application Penetration Testing)",
            "description": "مقرر تخصصي عملي متكامل يغطي منهجيات اختبار الاختراق الأخلاقي لتطبيقات الويب وفق معايير OWASP ومصفوفة MITRE ATT&CK، ويشمل ثغرات الاستطلاع، كسر المصادقة والرموز الرقمية JWT، التحكم في الوصول IDOR، حقن قواعد البيانات SQLi، حقن الطلبات من جانب الخادم SSRF، واستغلال واجهات GraphQL.",
            "is_active": True,
        }
    )
    print(f"✓ تم تسجيل المقرر المركزي: [{course_sec401.code}] {course_sec401.title}")

    # 4. ترخيص وطرح المقرر للجامعة (University Offering)
    offering, _ = UniversityCourse.objects.get_or_create(
        university=u_yemen,
        course=course_sec401,
        academic_year="2025/2026",
        term="الفصل الثاني",
        section_code="SEC01",
        defaults={"status": "active"}
    )

    InstructorCourse.objects.get_or_create(
        instructor_profile=p_inst,
        university_course=offering,
        defaults={"assignment_type": "LEAD"}
    )

    enrollment, _ = Enrollment.objects.get_or_create(
        student_profile=p_student,
        university_course=offering,
        defaults={"status": "active"}
    )
    print(f"✓ تم طرح الشعبة الأكاديمية {offering.section_code} وتعيين المدرس وتسجيل الطالب علي بنجاح.")

    # 5. المختبر العملي التفاعلي: Lab 02 - JWT Authentication
    lab_jwt, _ = Lab.objects.update_or_create(
        name="LAB-02 — كسر آليات التوثيق والرموز المميزة (JWT Authentication Vulnerabilities)",
        defaults={
            "difficulty": "MEDIUM",
            "visibility": Lab.Visibility.PLATFORM,
            "owner_university": u_yemen,
            "created_by": u_inst,
            "status": Lab.Status.PUBLISHED,
        }
    )

    # 6. سيناريو المختبر ومواصفات التقييم الآلي
    eval_spec = {
        "engine": "vctp_dynamic_hmac_v1",
        "total_xp": 100,
        "tasks": [
            {
                "id": "task_1",
                "task_key": "jwt_none",
                "title": "المهمة 1: كسر التحقق وتصعيد الصلاحيات عبر ثغرة Algorithm: None",
                "description": "قم بتسجيل الدخول كمستخدم عادي، وتعديل ترويسة الرمز المميز إلى خوارزمية none وحذف التوقيع، وتغيير الدور role إلى admin للوصول إلى /api/admin/dashboard واستخراج العلم الأول.",
                "xp": 35,
                "hint": "انسخ الرمز المميز وفككه، واضبط alg إلى 'none' واحذف التوقيع بعد النقطة الثانية، وتأكد من تغيير role إلى admin."
            },
            {
                "id": "task_2",
                "task_key": "jwt_master",
                "title": "المهمة 2: كسر المفتاح السري الضعيف وتزوير توقيع HS256 كامل",
                "description": "استخدم محطة كالي لكسر المفتاح السري المستخدم لتوقيع الرمز الأصلي، ثم قم بتزوير توقيع رقمي صالح للوصول إلى الخزنة المركزية /api/admin/vault واستخراج علم الجذر (Root Flag).",
                "xp": 65,
                "hint": "المفتاح السري قصير وشائع (cybercorp2026). استخدم بايثون أو hashcat لإنشاء توقيع HMAC-SHA256 صالح بدور admin."
            }
        ]
    }

    scenario_v1, _ = LabScenario.objects.update_or_create(
        lab=lab_jwt,
        version=1,
        defaults={
            "title": "سيناريو استغلال ثغرات الرموز المميزة JWT وتجاوز التوثيق وتزوير الصلاحيات",
            "description": "محاكاة واقعية لاختراق بوابة الهوية الرقمية لمنشأة CyberCorp عبر استغلال ثغرة Algorithm: None وكسر المفتاح السري الضعيف لـ HS256 واستخراج الأعلام الديناميكية الموقعة.",
            "time_limit_seconds": 7200,
            "evaluation_spec": eval_spec,
            "status": LabScenario.Status.PUBLISHED,
        }
    )

    # 7. مكونات بيئة المختبر (Scenario Components):
    # المكون 1: محطة المهاجم Kali Linux مع سطح مكتب Guacamole
    comp_kali, _ = ScenarioComponent.objects.update_or_create(
        scenario=scenario_v1,
        component_name="kali-box",
        defaults={
            "docker_image": "vctp/kali-desktop:latest",
            "cpu_limit": 1.00,
            "memory_limit": "1024m",
            "internal_port": 5900,
            "is_accessible_via_web": True,
            "capabilities": ["NET_RAW", "CHOWN", "DAC_OVERRIDE", "SETUID", "SETGID", "FOWNER"],
        }
    )

    # المكون 2: الخادم الهدف CyberCorp JWT Gateway
    comp_target, _ = ScenarioComponent.objects.update_or_create(
        scenario=scenario_v1,
        component_name="jwt-target",
        defaults={
            "docker_image": "vctp/lab-jwt-auth:latest",
            "cpu_limit": 0.50,
            "memory_limit": "256m",
            "internal_port": 8000,
            "is_accessible_via_web": True,
            "capabilities": [],
        }
    )
    print(f"✓ تم تجهيز مكونات السيناريو: {comp_kali.component_name} (5900) و {comp_target.component_name} (8000)")

    # 8. ربط التكليف الأكاديمي بالشعبة (Lab Assignment)
    instructions = """
مرحباً بك في المختبر العملي الثاني لمقرر SEC-401!

أهداف المختبر:
1. فهم بنية الرموز المميزة JSON Web Token (الرأس، الحمولة، التوقيع).
2. استغلال ثغرة قبول خوارزمية 'none' (CVE-2015-9235) لتصعيد الصلاحيات إلى دور مسؤول (admin).
3. كسر المفاتيح السرية الضعيفة لـ HMAC-SHA256 وتزوير توقيع رقمي صالح ومطابق لمعايير الخادم.
4. استخراج الأعلام الديناميكية الموقعة وتسليمها لنظام التحقق اللحظي للحصول على 100 XP.

العناوين ونقاط الوصول:
- محطة الهجوم (Kali Desktop): سطح مكتب تفاعلي رسومي مدمج مع طرفية PTY حية.
- الهدف المباشر (CyberCorp Portal): متاح داخل شبكة المختبر على http://jwt-target:8000/ أو عبر المنفذ المنشور.
    """

    assignment, _ = LabAssignment.objects.update_or_create(
        university_course=offering,
        lab_scenario=scenario_v1,
        defaults={
            "instructions": instructions.strip(),
            "due_at": timezone.now() + timedelta(days=14),
            "max_score": 100.0,
            "status": LabAssignment.Status.PUBLISHED,
        }
    )
    print(f"✓ تم إنشاء تكليف المختبر الأكاديمي: {assignment.id}")
    print("\n🎉 اكتمل تجهيز وتسجيل مقرر SEC-401 ومختبر JWT بنجاح تام!")
    return str(assignment.id)

if __name__ == '__main__':
    seed_sec401()
