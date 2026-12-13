"""
اختبارات قسم إدارة الجامعات — VCTPL-IMP-PA-002 (P-02, P-03, P-04, P-05, P-06)
"""
import json
import tempfile
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from apps.authentication.models import (
    AuditLog,
    Role,
    StudentProfile,
    UniversityMembership,
    UserRole,
)
from apps.courses.models import Course, Enrollment, UniversityCourse
from apps.lab_orchestrator.models import (
    Lab,
    LabAssignment,
    LabScenario,
    LabSession,
)
from apps.universities.models import University

User = get_user_model()


def _make_admin():
    u = User.objects.create_user(
        username="pa_admin",
        email="pa@vctp.test",
        password="Pass@2026",
        is_active=True,
        is_staff=True,
        is_superuser=True,
    )
    role, _ = Role.objects.get_or_create(
        code="platform_admin", defaults={"name": "Platform Admin", "is_system_role": True}
    )
    UserRole.objects.create(user=u, role=role)
    return u


class TestUniversityManagementSection(TestCase):
    def setUp(self):
        self.client = Client()
        self.admin = _make_admin()
        self.uni = University.objects.create(
            name="جامعة المستقبل",
            code="FUTURE_U",
            country="اليمن",
            city="صنعاء",
            student_quota=150,
            status=University.Status.ACTIVE,
            is_active=True,
        )
        self.uni_admin_user = User.objects.create_user(
            username="future_admin",
            email="fadmin@future.edu",
            first_name="سمير",
            last_name="صالح",
            password="OldPass@2026",
            is_active=True,
        )
        UniversityMembership.objects.create(
            user=self.uni_admin_user,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
            status=UniversityMembership.Status.ACTIVE,
        )
        self.student_user = User.objects.create_user(
            username="secret_stud_u",
            email="stud@future.edu",
            password="StudPass@2026",
            is_active=True,
        )
        self.stud_mem = UniversityMembership.objects.create(
            user=self.student_user,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        self.sp = StudentProfile.objects.create(
            membership=self.stud_mem, student_number="S-100"
        )
        self.course = Course.objects.create(
            code="C101", title="Security", university=self.uni, is_active=True
        )
        self.uc = UniversityCourse.objects.create(
            university=self.uni, course=self.course,
            academic_year="2026", term="T1", section_code="SEC1"
        )
        self.enr = Enrollment.objects.create(
            student_profile=self.sp, university_course=self.uc
        )

    def test_security_non_platform_admin_forbidden(self):
        self.client.force_login(self.student_user)
        endpoints = [
            ("get", f"/api/universities/admin/{self.uni.id}/"),
            ("get", f"/api/universities/admin/{self.uni.id}/history/"),
            ("post", f"/api/universities/admin/{self.uni.id}/update/"),
            ("post", f"/api/universities/admin/{self.uni.id}/suspend/"),
            ("post", f"/api/universities/admin/{self.uni.id}/activate/"),
            ("post", f"/api/universities/admin/{self.uni.id}/archive/"),
            ("post", f"/api/universities/admin/{self.uni.id}/restore/"),
            ("post", f"/api/universities/admin/{self.uni.id}/reset-admin-password/"),
        ]
        for method, url in endpoints:
            if method == "get":
                resp = self.client.get(url)
            else:
                resp = self.client.post(url, data="{}", content_type="application/json")
            self.assertEqual(resp.status_code, 403, f"Expected 403 on {url}")

    def test_list_search_by_admin_email_and_detail_privacy(self):
        self.client.force_login(self.admin)
        resp = self.client.get("/api/universities/admin/?search=fadmin@future.edu")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(len(data["universities"]), 1)
        self.assertEqual(data["universities"][0]["code"], "FUTURE_U")

        detail = self.client.get(f"/api/universities/admin/{self.uni.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertNotIn("secret_stud_u", detail.text)
        self.assertEqual(detail.json()["administrator"]["username"], "future_admin")

    def test_p02_update_university_name_and_city(self):
        self.client.force_login(self.admin)
        resp = self.client.post(
            f"/api/universities/admin/{self.uni.id}/update/",
            data=json.dumps({"name": "جامعة المستقبل الدولية", "city": "عدن"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        self.uni.refresh_from_db()
        self.assertEqual(self.uni.name, "جامعة المستقبل الدولية")
        self.assertEqual(self.uni.city, "عدن")
        self.assertTrue(AuditLog.objects.filter(university=self.uni, action="UNIVERSITY_UPDATED").exists())

    def test_p03_suspend_requires_policy_and_reason_and_blocks_new_lab_sessions(self):
        self.client.force_login(self.admin)
        # رفض بدون سياسة الجلسات
        resp_bad = self.client.post(
            f"/api/universities/admin/{self.uni.id}/suspend/",
            data=json.dumps({"reason": "مراجعة إدارية", "session_policy": ""}),
            content_type="application/json",
        )
        self.assertEqual(resp_bad.status_code, 400)

        # تجميد صحيح بسياسة grace_period
        resp_ok = self.client.post(
            f"/api/universities/admin/{self.uni.id}/suspend/",
            data=json.dumps({"reason": "صيانة إدارية", "session_policy": "grace_period"}),
            content_type="application/json",
        )
        self.assertEqual(resp_ok.status_code, 200)
        self.uni.refresh_from_db()
        self.assertEqual(self.uni.status, University.Status.SUSPENDED)

        # منع بدء جلسة مختبر جديدة للطالب أثناء التجميد
        lab = Lab.objects.create(name="Lab", status="PUBLISHED", created_by=self.admin)
        scen = LabScenario.objects.create(lab=lab, version=1, title="Scen")
        assign = LabAssignment.objects.create(university_course=self.uc, lab_scenario=scen, instructions="Go")

        self.client.force_login(self.student_user)
        sess_resp = self.client.post(
            "/api/lab-orchestrator/sessions/",
            data=json.dumps({"assignment_id": str(assign.id)}),
            content_type="application/json",
        )
        self.assertEqual(sess_resp.status_code, 403)

        # إعادة التفعيل
        self.client.force_login(self.admin)
        act_resp = self.client.post(f"/api/universities/admin/{self.uni.id}/activate/")
        self.assertEqual(act_resp.status_code, 200)
        self.uni.refresh_from_db()
        self.assertEqual(self.uni.status, University.Status.ACTIVE)

    def test_p04_archive_requires_suspended_and_aborts_if_session_purge_fails(self):
        self.client.force_login(self.admin)
        # EX-P04-01: رفض أرشفة جامعة نشطة
        resp_active = self.client.post(
            f"/api/universities/admin/{self.uni.id}/archive/",
            data=json.dumps({"reason": "أرشفة"}),
            content_type="application/json",
        )
        self.assertEqual(resp_active.status_code, 400)

        # تجميد بسياسة grace_period مع وجود جلسة نشطة
        lab = Lab.objects.create(name="Lab", status="PUBLISHED", created_by=self.admin)
        scen = LabScenario.objects.create(lab=lab, version=1, title="Scen")
        assign = LabAssignment.objects.create(university_course=self.uc, lab_scenario=scen, instructions="Go")
        LabSession.objects.create(
            enrollment=self.enr, lab_assignment=assign, lab_scenario=scen,
            status=LabSession.LifecycleStatus.RUNNING,
            expires_at=timezone.now() + timedelta(hours=1),
        )
        self.client.post(
            f"/api/universities/admin/{self.uni.id}/suspend/",
            data=json.dumps({"reason": "تمهيد للأرشفة", "session_policy": "grace_period"}),
            content_type="application/json",
        )

        # EX-P04-05: إذا فشل إنهاء الجلسة النشطة تُرفض الأرشفة وتبقى الجامعة Suspended
        with patch("apps.lab_orchestrator.service.LabOrchestrationService.purge_session", return_value=False):
            resp_fail = self.client.post(
                f"/api/universities/admin/{self.uni.id}/archive/",
                data=json.dumps({"reason": "انتهاء العقد"}),
                content_type="application/json",
            )
            self.assertEqual(resp_fail.status_code, 409)
            self.uni.refresh_from_db()
            self.assertEqual(self.uni.status, University.Status.SUSPENDED)

        # نجاح الأرشفة عند نجاح إنهاء الجلسة
        with patch("apps.lab_orchestrator.service.LabOrchestrationService.purge_session", return_value=True):
            resp_ok = self.client.post(
                f"/api/universities/admin/{self.uni.id}/archive/",
                data=json.dumps({"reason": "انتهاء العقد"}),
                content_type="application/json",
            )
            self.assertEqual(resp_ok.status_code, 200)
            self.uni.refresh_from_db()
            self.student_user.refresh_from_db()
            self.assertEqual(self.uni.status, University.Status.ARCHIVED)
            self.assertFalse(self.student_user.is_active)

        # الاستعادة: رفض عند نقص الشروط الأربعة
        resp_restore_bad = self.client.post(
            f"/api/universities/admin/{self.uni.id}/restore/",
            data=json.dumps({"administrative_approval": True}),
            content_type="application/json",
        )
        self.assertEqual(resp_restore_bad.status_code, 400)

        # الاستعادة: نجاح عند استيفاء الشروط الأربعة -> تعود إلى Suspended
        resp_restore_ok = self.client.post(
            f"/api/universities/admin/{self.uni.id}/restore/",
            data=json.dumps({
                "administrative_approval": True,
                "relationship_verified": True,
                "operational_readiness": True,
                "admin_account_verified": True,
                "approval_reference": "DEC-2026-09",
            }),
            content_type="application/json",
        )
        self.assertEqual(resp_restore_ok.status_code, 200)
        self.uni.refresh_from_db()
        self.student_user.refresh_from_db()
        self.assertEqual(self.uni.status, University.Status.SUSPENDED)
        self.assertTrue(self.student_user.is_active)

    def test_p06_reset_university_admin_password(self):
        self.client.force_login(self.admin)
        resp = self.client.post(f"/api/universities/admin/{self.uni.id}/reset-admin-password/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.uni_admin_user.refresh_from_db()
        self.assertTrue(self.uni_admin_user.check_password(data["new_password"]))

    def test_s01_general_settings_update_requires_reason_on_quota_and_logs_history(self):
        self.client.force_login(self.admin)
        detail_resp = self.client.get(f"/api/universities/admin/{self.uni.id}/")
        self.assertEqual(detail_resp.status_code, 200)
        detail = detail_resp.json()
        self.assertEqual(detail["university"]["quota_source"], "default")
        self.assertEqual(detail["university"]["default_student_quota"], 150)

        # تغيير الحد الأقصى بدون سبب يُرفض
        resp_no_reason = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": self.uni.name,
                "city": self.uni.city,
                "student_quota": 200,
                "expected_updated_at": detail["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        self.assertEqual(resp_no_reason.status_code, 400)

        # تحديث الاسم والمدينة والحد الأقصى مع السبب
        resp_ok = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": "جامعة تعز المطورة",
                "city": "عدن",
                "student_quota": 220,
                "quota_reason": "توسعة الدفعة الجديدة",
                "expected_updated_at": detail["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        self.assertEqual(resp_ok.status_code, 200)
        self.assertTrue(resp_ok.json()["ok"])

        updated_detail = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()
        self.assertEqual(updated_detail["university"]["name"], "جامعة تعز المطورة")
        self.assertEqual(updated_detail["university"]["city"], "عدن")
        self.assertEqual(updated_detail["university"]["student_quota"], 220)
        self.assertEqual(updated_detail["university"]["quota_source"], "customized")
        self.assertTrue(
            AuditLog.objects.filter(
                university=self.uni, action="UNIVERSITY_QUOTA_UPDATED"
            ).exists()
        )
        self.assertTrue(
            any(
                entry["setting_name"] == "الحد الأقصى للطلاب"
                for entry in updated_detail["general_settings_history"]
            )
        )

    def test_s01_reduce_quota_below_active_students_warns_without_deleting(self):
        # إنشاء طالب نشط ثانٍ ليصبح العدد 2
        u2 = User.objects.create_user(
            username="stu2", email="stu2@uni.edu", password="P1", is_active=True
        )
        mem2 = UniversityMembership.objects.create(
            user=u2,
            university=self.uni,
            membership_type=UniversityMembership.MembershipType.STUDENT,
            status=UniversityMembership.Status.ACTIVE,
        )
        StudentProfile.objects.create(membership=mem2, student_number="S-200")

        self.client.force_login(self.admin)
        detail = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()

        # خفض الحد الأقصى إلى 1 (أقل من 2 طلاب نشطين)
        resp = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": self.uni.name,
                "city": self.uni.city,
                "student_quota": 1,
                "quota_reason": "تقليص مؤقت",
                "expected_updated_at": detail["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertEqual(len(data["warnings"]), 1)
        self.uni.refresh_from_db()
        self.assertEqual(self.uni.student_quota, 1)
        self.assertTrue(self.uni.is_quota_exceeded)
        # بقاء الطلاب النشطين كما هم دون حذف أو تعطيل
        self.student_user.refresh_from_db()
        u2.refresh_from_db()
        self.assertTrue(self.student_user.is_active)
        self.assertTrue(u2.is_active)

    @override_settings(VCTP_MAX_UNIVERSITY_STUDENT_QUOTA=200)
    def test_s01_central_cap_blocks_excess_quota(self):
        self.client.force_login(self.admin)
        detail = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()
        self.assertEqual(detail["university"]["central_max_quota"], 200)

        resp = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": self.uni.name,
                "city": self.uni.city,
                "student_quota": 250,
                "quota_reason": "تجاوز السقف",
                "expected_updated_at": detail["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_s01_stale_data_conflict_and_restore_default_quota_and_rbac(self):
        # فحص الصلاحية لغير مدير المنصة
        self.client.force_login(self.uni_admin_user)
        resp_forbidden = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({"name": "X", "city": "Y", "student_quota": 160, "quota_reason": "R"}),
            content_type="application/json",
        )
        self.assertEqual(resp_forbidden.status_code, 403)

        self.client.force_login(self.admin)
        # بيانات قديمة -> 409 Conflict
        resp_stale = self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": self.uni.name,
                "city": self.uni.city,
                "student_quota": 180,
                "quota_reason": "تغيير",
                "expected_updated_at": "2000-01-01T00:00:00+00:00",
            }),
            content_type="application/json",
        )
        self.assertEqual(resp_stale.status_code, 409)
        self.assertTrue(resp_stale.json()["stale_data"])

        # تعديل الحد أولاً إلى 180 ثم استعادة الافتراضي (150)
        detail = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()
        self.client.post(
            f"/api/universities/admin/{self.uni.id}/general-settings/",
            data=json.dumps({
                "name": self.uni.name,
                "city": self.uni.city,
                "student_quota": 180,
                "quota_reason": "تغيير أولي",
                "expected_updated_at": detail["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        detail2 = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()
        resp_restore = self.client.post(
            f"/api/universities/admin/{self.uni.id}/restore-quota/",
            data=json.dumps({
                "reason": "العودة للافتراضي",
                "expected_updated_at": detail2["university"]["updated_at"],
            }),
            content_type="application/json",
        )
        self.assertEqual(resp_restore.status_code, 200)
        self.assertTrue(resp_restore.json()["ok"])

        restored_detail = self.client.get(f"/api/universities/admin/{self.uni.id}/").json()
        self.assertEqual(restored_detail["university"]["student_quota"], 150)
        self.assertEqual(restored_detail["university"]["quota_source"], "default")
        self.assertTrue(
            AuditLog.objects.filter(
                university=self.uni, action="UNIVERSITY_QUOTA_RESTORED"
            ).exists()
        )

    def test_s02_branding_draft_publish_restore_and_portal_application(self):
        png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4"
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                # مسؤول الجامعة يرفع صورة الجامعة المؤسسية
                self.client.force_login(self.uni_admin_user)
                img = SimpleUploadedFile("logo.png", png_bytes, content_type="image/png")
                resp_img = self.client.post(
                    "/api/universities/current/profile-image/",
                    data={"image": img},
                )
                self.assertEqual(resp_img.status_code, 200)
                self.assertIsNotNone(resp_img.json()["branding"]["profile_image_url"])

                # مدير المنصة يحفظ مسودة الهوية البصرية ثم ينشرها
                self.client.force_login(self.admin)
                b_logo = SimpleUploadedFile("brand.png", png_bytes, content_type="image/png")
                resp_draft = self.client.post(
                    f"/api/universities/{self.uni.id}/branding/draft/",
                    data={
                        "primary_color": "#1d4ed8",
                        "secondary_color": "#0f172a",
                        "accent_color": "#10b981",
                        "brand_logo": b_logo,
                    },
                )
                self.assertEqual(resp_draft.status_code, 200)
                self.assertEqual(resp_draft.json()["branding"]["status"], "draft")

                resp_pub = self.client.post(
                    f"/api/universities/{self.uni.id}/branding/publish/",
                    data=json.dumps({}),
                    content_type="application/json",
                )
                self.assertEqual(resp_pub.status_code, 200)
                self.assertEqual(resp_pub.json()["branding"]["status"], "published")

                # تطبيق الهوية على الطالب دون مدير المنصة (S02 §13)
                me_admin = self.client.get("/api/auth/me/").json()
                self.assertIsNone(me_admin["user"]["university_branding"])

                self.client.force_login(self.student_user)
                me_student = self.client.get("/api/auth/me/").json()
                self.assertEqual(
                    me_student["user"]["university_branding"]["primary_color"], "#1d4ed8"
                )

                # استعادة الهوية الافتراضية
                self.client.force_login(self.admin)
                resp_res = self.client.post(
                    f"/api/universities/{self.uni.id}/branding/restore/",
                    data=json.dumps({"reason": "العودة للافتراضي"}),
                    content_type="application/json",
                )
                self.assertEqual(resp_res.status_code, 200)
                self.assertEqual(resp_res.json()["branding"]["status"], "default")

    def test_s02_rejects_svg_and_invalid_hex_color(self):
        self.client.force_login(self.uni_admin_user)
        svg_file = SimpleUploadedFile(
            "evil.svg", b"<svg><script>alert(1)</script></svg>", content_type="image/svg+xml"
        )
        resp_svg = self.client.post("/api/universities/current/profile-image/", data={"image": svg_file})
        self.assertEqual(resp_svg.status_code, 400)

        resp_hex = self.client.post(
            "/api/universities/current/branding/draft/",
            data=json.dumps({"primary_color": "not-a-color"}),
            content_type="application/json",
        )
        self.assertEqual(resp_hex.status_code, 400)

    def test_s02_tenant_isolation_blocks_other_university_admin_and_student(self):
        other_uni = University.objects.create(
            name="جامعة أخرى", code="OTHER_U", country="اليمن", city="تعز"
        )
        # الطالب مرفوض
        self.client.force_login(self.student_user)
        self.assertEqual(self.client.get("/api/universities/current/branding/").status_code, 403)

        # مسؤول جامعة المستقبل مرفوض عند محاولة الوصول لجامعة أخرى
        self.client.force_login(self.uni_admin_user)
        self.assertEqual(
            self.client.get(f"/api/universities/{other_uni.id}/branding/").status_code, 403
        )
        self.assertEqual(
            self.client.post(
                f"/api/universities/{other_uni.id}/branding/draft/",
                data=json.dumps({"primary_color": "#111111"}),
                content_type="application/json",
            ).status_code,
            403,
        )
