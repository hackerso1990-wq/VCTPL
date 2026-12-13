"""
اختبارات الصفحة الرئيسية لمدير المنصة — VCTPL-UX-PA-001
=============================================================
تغطي:
1. الصلاحيات والأمان (401 / 403 / 200) ومنع تسرب البيانات الفردية.
2. مؤشرات الجامعات والنشاط الأكاديمي والفترات الزمنية.
3. مؤشرات المختبرات والجلسات والموارد.
4. فحص صحة الخدمات والحالة العامة.
5. اشتقاق التنبيهات وترتيب أولويتها.
6. الأنشطة الأخيرة من AuditLog.
"""
import json
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase
from django.utils import timezone

from apps.authentication.models import (
    AuditLog,
    InstructorProfile,
    Role,
    StudentProfile,
    UniversityMembership,
    UserRole,
)
from apps.courses.models import Course, Enrollment, UniversityCourse
from apps.lab_orchestrator.models import (
    DockerHost,
    Lab,
    LabAssignment,
    LabContainerNode,
    LabScenario,
    LabSession,
    ResourceReservation,
    ScenarioComponent,
)
from apps.universities.models import University

User = get_user_model()


def _make_user(username, email, *, is_staff=False, is_superuser=False, role_code=None):
    u = User.objects.create_user(
        username=username,
        email=email,
        password="TestPass@2026",
        is_active=True,
        is_staff=is_staff,
        is_superuser=is_superuser,
    )
    if role_code:
        role, _ = Role.objects.get_or_create(
            code=role_code,
            defaults={"name": role_code, "is_system_role": True},
        )
        UserRole.objects.create(user=u, role=role)
    return u


class TestPlatformDashboardSecurity(TestCase):
    """اختبارات الأمان والتفويض الصارم لمدير المنصة."""

    ENDPOINTS = [
        "/api/platform-dashboard/overview/",
        "/api/platform-dashboard/labs-resources/",
        "/api/platform-dashboard/health/",
        "/api/platform-dashboard/alerts/",
        "/api/platform-dashboard/activities/",
    ]

    def setUp(self):
        cache.clear()
        self.client = Client()
        self.uni = University.objects.create(
            name="جامعة أ", code="UNI_A", country="اليمن", city="صنعاء"
        )
        self.platform_admin = _make_user(
            "p_admin", "padmin@vctp.test", is_staff=True, role_code="platform_admin"
        )
        self.student = _make_user("stud1", "stud1@vctp.test", is_staff=False)
        UniversityMembership.objects.create(
            user=self.student,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        # طالب لديه is_staff=True بالخطأ — يجب منعه
        self.staff_student = _make_user("stud_staff", "studstaff@vctp.test", is_staff=True)
        UniversityMembership.objects.create(
            user=self.staff_student,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        self.univ_admin = _make_user(
            "u_admin", "uadmin@vctp.test", role_code="university_admin"
        )
        self.instructor = _make_user("inst1", "inst1@vctp.test")
        UniversityMembership.objects.create(
            user=self.instructor,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
            status=UniversityMembership.Status.ACTIVE,
        )

    def test_unauthenticated_returns_401(self):
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 401, f"Expected 401 for {url}")

    def test_student_forbidden_403(self):
        self.client.force_login(self.student)
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 403, f"Expected 403 for student on {url}")

    def test_student_with_is_staff_forbidden_403(self):
        self.client.force_login(self.staff_student)
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 403, f"Expected 403 for staff-student on {url}")

    def test_university_admin_forbidden_403(self):
        self.client.force_login(self.univ_admin)
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 403, f"Expected 403 for univ_admin on {url}")

    def test_instructor_forbidden_403(self):
        self.client.force_login(self.instructor)
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 403, f"Expected 403 for instructor on {url}")

    @patch("apps.universities.services.platform_dashboard_service.DockerHostClient")
    def test_platform_admin_allowed_200(self, mock_docker_cls):
        mock_docker_cls.return_value.ping.return_value = True
        self.client.force_login(self.platform_admin)
        for url in self.ENDPOINTS:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 200, f"Expected 200 for platform_admin on {url}")


class TestPlatformDashboardMetrics(TestCase):
    """اختبارات دقة المؤشرات والالتزام بقواعد VCTPL-UX-PA-001."""

    def setUp(self):
        cache.clear()
        self.client = Client()
        self.admin = _make_user(
            "p_admin", "padmin@vctp.test", is_staff=True, role_code="platform_admin"
        )
        self.client.force_login(self.admin)

    def test_overview_zero_universities_safe_division(self):
        resp = self.client.get("/api/platform-dashboard/overview/?refresh=1")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["universities"]["total"], 0)
        self.assertIsNone(data["universities"]["active_percentage"])

    def test_overview_counts_and_privacy(self):
        u_active = University.objects.create(
            name="جامعة نشطة", code="ACT_U", country="اليمن", city="صنعاء",
            status=University.Status.ACTIVE, is_active=True,
        )
        u_susp = University.objects.create(
            name="جامعة مجمدة", code="SUS_U", country="اليمن", city="عدن",
            status=University.Status.SUSPENDED, is_active=True,
        )

        # طالب نشط في جامعة نشطة (يُحتسب)
        s1 = _make_user("secret_student_name", "s1@uni.edu")
        UniversityMembership.objects.create(
            user=s1, university=u_active,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        # طالب معطل مؤقتاً (لا يُحتسب ضمن النشطين)
        s2 = _make_user("suspended_student", "s2@uni.edu")
        UniversityMembership.objects.create(
            user=s2, university=u_active,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.SUSPENDED,
        )
        # طالب في جامعة مجمدة (لا يُحتسب ضمن النشطين)
        s3 = _make_user("frozen_uni_student", "s3@uni.edu")
        UniversityMembership.objects.create(
            user=s3, university=u_susp,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        # مدرب نشط (يُحتسب دون كشف اسمه)
        inst = _make_user("secret_instructor_name", "inst@uni.edu")
        UniversityMembership.objects.create(
            user=inst, university=u_active,
            membership_type=UniversityMembership.MembershipType.INSTRUCTOR,
            status=UniversityMembership.Status.ACTIVE,
        )

        Course.objects.create(code="C1", title="Active Course", is_active=True)
        Course.objects.create(code="C2", title="Inactive Course", is_active=False)

        resp = self.client.get("/api/platform-dashboard/overview/?period=30d&refresh=1")
        self.assertEqual(resp.status_code, 200)
        body = resp.text
        data = resp.json()

        # التحقق من الأعداد
        self.assertEqual(data["universities"]["total"], 2)
        self.assertEqual(data["universities"]["active"], 1)
        self.assertEqual(data["universities"]["suspended"], 1)
        self.assertEqual(data["universities"]["active_percentage"], 50.0)
        self.assertEqual(data["academic"]["active_students"], 1)
        self.assertEqual(data["academic"]["active_instructors"], 1)
        self.assertEqual(data["academic"]["courses"]["total"], 2)
        self.assertEqual(data["academic"]["courses"]["active"], 1)
        self.assertEqual(data["academic"]["courses"]["inactive"], 1)

        # عدم كشف الحسابات الفردية للطلاب أو المدربين
        self.assertNotIn("secret_student_name", body)
        self.assertNotIn("secret_instructor_name", body)
        self.assertNotIn("s1@uni.edu", body)

    def test_labs_and_resources_distinction(self):
        uni = University.objects.create(
            name="جامعة المختبرات", code="LAB_U", country="اليمن", city="تعز"
        )
        u_stud = _make_user("lab_stud", "labstud@uni.edu")
        m_stud = UniversityMembership.objects.create(
            user=u_stud, university=uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        sp = StudentProfile.objects.create(membership=m_stud, student_number="2026001")
        course = Course.objects.create(code="SEC1", title="Sec", is_active=True)
        uc = UniversityCourse.objects.create(
            university=uni, course=course, academic_year="2026", term="T1", section_code="S1"
        )
        enr = Enrollment.objects.create(student_profile=sp, university_course=uc)

        lab = Lab.objects.create(name="Lab 1", status="PUBLISHED", created_by=self.admin)
        scen = LabScenario.objects.create(lab=lab, version=1, title="Scen 1")
        comp = ScenarioComponent.objects.create(
            scenario=scen, component_name="kali", docker_image="kali:latest"
        )
        assign = LabAssignment.objects.create(
            university_course=uc, lab_scenario=scen, instructions="تعليمات"
        )

        host = DockerHost.objects.create(
            name="Primary",
            total_cpu_cores=Decimal("8.0"),
            system_reserved_cpu_cores=Decimal("1.0"),
            total_memory_bytes=16 * 1024 ** 3,
            system_reserved_memory_bytes=2 * 1024 ** 3,
            max_containers_limit=30,
        )

        # جلسة نشطة مع حاويتين
        s_running = LabSession.objects.create(
            enrollment=enr, lab_assignment=assign, lab_scenario=scen,
            status=LabSession.LifecycleStatus.RUNNING,
            expires_at=timezone.now() + timedelta(hours=1),
        )
        LabContainerNode.objects.create(lab_session=s_running, component=comp)
        LabContainerNode.objects.create(lab_session=s_running, component=comp)
        ResourceReservation.objects.create(
            session=s_running, host=host,
            reserved_cpu_cores=Decimal("2.0"),
            reserved_memory_bytes=2 * 1024 ** 3,
            allocated_containers_count=2,
            status=ResourceReservation.Status.ACTIVE,
        )

        # جلسة فاشلة
        LabSession.objects.create(
            enrollment=enr, lab_assignment=assign, lab_scenario=scen,
            status=LabSession.LifecycleStatus.FAILED,
            expires_at=timezone.now() + timedelta(hours=1),
        )

        resp = self.client.get("/api/platform-dashboard/labs-resources/?period=30d")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertEqual(data["sessions"]["active_sessions"], 1)
        self.assertEqual(data["sessions"]["running_environments"], 2)
        self.assertEqual(data["sessions"]["total_executions"], 2)
        self.assertEqual(data["sessions"]["successful_executions"], 1)
        self.assertEqual(data["sessions"]["failed_executions"], 1)
        self.assertEqual(data["resources"]["cpu"]["used"], 2.0)
        self.assertEqual(data["resources"]["cpu"]["total_budget"], 7.0)
        self.assertEqual(data["resources"]["cpu"]["available"], 5.0)
        self.assertFalse(data["resources"]["historical_metrics_available"])

    @patch("apps.universities.services.platform_dashboard_service._check_tcp_port", return_value=(False, "refused"))
    @patch("apps.universities.services.platform_dashboard_service.DockerHostClient")
    def test_health_never_marks_down_or_unknown_as_healthy(self, mock_docker_cls, _mock_tcp):
        from apps.lab_orchestrator.docker_host import DockerHostUnavailableError
        mock_docker_cls.side_effect = DockerHostUnavailableError("docker down")

        resp = self.client.get("/api/platform-dashboard/health/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["overall_status"], "critical")

    def test_alerts_priority_ordering_and_activities(self):
        uni = University.objects.create(
            name="جامعة مزدحمة", code="FULL_U", country="اليمن", city="صنعاء",
            student_quota=1, is_active=True, status=University.Status.ACTIVE,
        )
        s = _make_user("s_full", "sfull@uni.edu")
        UniversityMembership.objects.create(
            user=s, university=uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        AuditLog.objects.create(
            actor=self.admin, university=uni,
            action="UNIVERSITY_CREATED", entity_type="University", outcome="SUCCESS",
        )

        alerts_resp = self.client.get("/api/platform-dashboard/alerts/")
        self.assertEqual(alerts_resp.status_code, 200)
        alerts = alerts_resp.json()["alerts"]
        severities = [a["severity"] for a in alerts]
        rank = {"critical": 0, "warning": 1, "info": 2}
        self.assertEqual(severities, sorted(severities, key=lambda x: rank[x]))

        act_resp = self.client.get("/api/platform-dashboard/activities/?limit=5")
        self.assertEqual(act_resp.status_code, 200)
        acts = act_resp.json()["activities"]
        self.assertEqual(len(acts), 1)
        self.assertEqual(acts[0]["action"], "UNIVERSITY_CREATED")
