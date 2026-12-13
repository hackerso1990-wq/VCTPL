"""
اختبارات P-01 — إضافة جامعة جديدة
=====================================
تغطي: Service Layer + API Endpoints + نموذج الدعوة
"""
import json
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase, Client
from django.urls import reverse
from django.utils import timezone

from apps.universities.models import University, UniversityInvitation, _hash_token
from apps.universities.services.university_admin_service import (
    create_university_with_admin,
    resend_university_invitation,
    accept_university_invitation,
)
from apps.authentication.models import AuditLog, UniversityMembership

User = get_user_model()


# ---------------------------------------------------------------------------
# Fixtures helpers
# ---------------------------------------------------------------------------

def _make_platform_admin(**kwargs):
    defaults = dict(
        username="platform_admin",
        email="admin@vctp.test",
        is_staff=True,
        is_active=True,
    )
    defaults.update(kwargs)
    u = User(**{k: v for k, v in defaults.items() if k != "password"})
    u.set_password(defaults.get("password", "admin1234"))
    u.save()
    return u


def _valid_university_data(**overrides):
    data = {
        "name": "جامعة الاختبار",
        "code": "TEST_UNI",
        "country": "اليمن",
        "city": "صنعاء",
        "contact_email": "contact@test.edu.ye",
        "contact_phone": "+967-1-234567",
        "official_domain": "test.edu.ye",
        "website": "https://test.edu.ye",
        "description": "جامعة للاختبار",
    }
    data.update(overrides)
    return data


def _valid_admin_data(**overrides):
    data = {
        "first_name": "أحمد",
        "last_name": "محمد",
        "email": "admin.univ@test.edu.ye",
    }
    data.update(overrides)
    return data


def _valid_verification():
    return {
        "verified": True,
        "method": "مكالمة هاتفية رسمية",
        "notes": "تم التحقق من هوية الممثل",
    }


# ---------------------------------------------------------------------------
# 1. Service Layer Tests
# ---------------------------------------------------------------------------

class TestCreateUniversityService(TestCase):
    """اختبار طبقة الخدمة: create_university_with_admin"""

    def setUp(self):
        self.admin = _make_platform_admin()

    # AC-01: إنشاء ناجح مع توليد بيانات الدخول تلقائياً
    def test_create_university_success(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertTrue(result["ok"], result.get("errors"))
        self.assertIn("university_id", result)
        self.assertIn("admin_username", result)
        self.assertIn("default_password", result)
        self.assertTrue(len(result["default_password"]) >= 8)

    # AC-02: University في DB
    def test_university_created_in_db(self):
        create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertTrue(University.objects.filter(code="TEST_UNI").exists())

    # AC-03: Quota الافتراضي 150
    def test_default_quota_is_150(self):
        create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        u = University.objects.get(code="TEST_UNI")
        self.assertEqual(u.student_quota, 150)

    # AC-04: حساب المسؤول نشط وتعمل كلمة المرور الافتراضية مباشرة
    def test_admin_account_active_with_default_password(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        user = User.objects.get(id=result["admin_user_id"])
        self.assertTrue(user.is_active, "حساب المسؤول يجب أن يكون نشطاً وجاهزاً للدخول")
        self.assertTrue(user.check_password(result["default_password"]))

    # AC-05: كلمة المرور الافتراضية لا تُخزن في AuditLog
    def test_default_password_not_in_audit_log(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        log = AuditLog.objects.get(action="UNIVERSITY_CREATED")
        self.assertNotIn(result["default_password"], json.dumps(log.metadata))

    # AC-06: اسم المستخدم يولَّد تلقائياً وفريداً
    def test_auto_generated_unique_username(self):
        res1 = create_university_with_admin(
            university_data=_valid_university_data(name="جامعة 1", code="UNI_1"),
            admin_data=_valid_admin_data(email="admin@uni1.edu"),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        res2 = create_university_with_admin(
            university_data=_valid_university_data(name="جامعة 2", code="UNI_2"),
            admin_data=_valid_admin_data(email="admin@uni2.edu"),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertNotEqual(res1["admin_username"], res2["admin_username"])

    # AC-07: AuditLog يُنشأ
    def test_audit_log_created(self):
        create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertTrue(
            AuditLog.objects.filter(action="UNIVERSITY_CREATED").exists()
        )

    # AC-08: UniversityMembership بنوع university_admin
    def test_admin_membership_created(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        mem = UniversityMembership.objects.filter(
            user_id=result["admin_user_id"],
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        )
        self.assertTrue(mem.exists())

    # BR-05: رفض رمز جامعة مكرر
    def test_duplicate_code_rejected(self):
        create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        result2 = create_university_with_admin(
            university_data=_valid_university_data(name="جامعة أخرى"),
            admin_data=_valid_admin_data(email="other@other.edu"),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertFalse(result2["ok"])
        self.assertTrue(any("TEST_UNI" in e for e in result2["errors"]))

    # OD-05 / BR-24: رفض البريد المكرر
    def test_duplicate_admin_email_rejected(self):
        create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        result2 = create_university_with_admin(
            university_data=_valid_university_data(name="جامعة ثانية", code="UNI2"),
            admin_data=_valid_admin_data(),  # نفس البريد
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertFalse(result2["ok"])
        self.assertTrue(any("مرتبط بحساب موجود" in e for e in result2["errors"]))

    # BR-22: رفض الإنشاء بدون تحقق
    def test_missing_verification_rejected(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(),
            admin_data=_valid_admin_data(),
            verification_data={"verified": False, "method": "", "notes": ""},
            created_by=self.admin,
        )
        self.assertFalse(result["ok"])

    # حقل إلزامي ناقص (name)
    def test_missing_required_field(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(name=""),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertFalse(result["ok"])

    # حقل إلزامي ناقص (country)
    def test_missing_country_rejected(self):
        result = create_university_with_admin(
            university_data=_valid_university_data(country=""),
            admin_data=_valid_admin_data(),
            verification_data=_valid_verification(),
            created_by=self.admin,
        )
        self.assertFalse(result["ok"])

    # Atomicity: لا جامعة بدون مسؤول
    def test_atomic_transaction_no_orphan_university(self):
        """إذا فشل إنشاء حساب المسؤول، لا تُنشأ الجامعة"""
        with patch(
            "apps.universities.services.university_admin_service.User.objects.create_user",
            side_effect=Exception("DB Error Simulation")
        ):
            result = create_university_with_admin(
                university_data=_valid_university_data(),
                admin_data=_valid_admin_data(),
                verification_data=_valid_verification(),
                created_by=self.admin,
            )
        self.assertFalse(result["ok"])
        self.assertFalse(University.objects.filter(code="TEST_UNI").exists())


# ---------------------------------------------------------------------------
# 2. Invitation Model Tests
# ---------------------------------------------------------------------------

def _create_pending_admin_and_invitation(issued_by):
    u = University.objects.create(
        name="جامعة دعوة",
        code="INV_UNI",
        country="اليمن",
        city="صنعاء",
        student_quota=150,
    )
    invited = User.objects.create_user(
        username="inv_admin",
        email="inv.admin@test.edu",
        first_name="خالد",
        last_name="علي",
        password=None,
        is_active=False,
    )
    UniversityMembership.objects.create(
        user=invited,
        university=u,
        membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        status=UniversityMembership.Status.PENDING,
    )
    inv, raw_token = UniversityInvitation.create_for_user(
        university=u, user=invited, issued_by=issued_by
    )
    return {
        "university_id": str(u.id),
        "admin_user_id": str(invited.id),
        "invitation_id": str(inv.id),
        "invitation_token": raw_token,
    }


class TestUniversityInvitation(TestCase):
    """اختبار نموذج UniversityInvitation"""

    def setUp(self):
        self.admin = _make_platform_admin()
        self.result = _create_pending_admin_and_invitation(self.admin)
        self.raw_token = self.result["invitation_token"]
        self.university = University.objects.get(id=self.result["university_id"])
        self.invited_user = User.objects.get(id=self.result["admin_user_id"])

    # BR-18: الرمز يستخدم مرة واحدة
    def test_token_single_use(self):
        inv, error = UniversityInvitation.verify_token(self.raw_token)
        self.assertIsNotNone(inv)
        self.assertIsNone(error)
        # استخدام الرمز
        inv.accept()
        # محاولة ثانية
        inv2, error2 = UniversityInvitation.verify_token(self.raw_token)
        self.assertIsNone(inv2)
        self.assertIsNotNone(error2)

    # BR-17: انتهاء الصلاحية بعد 72 ساعة
    def test_expired_token_rejected(self):
        inv = UniversityInvitation.objects.get(id=self.result["invitation_id"])
        inv.expires_at = timezone.now() - timedelta(hours=1)
        inv.save(update_fields=["expires_at"])

        result_inv, error = UniversityInvitation.verify_token(self.raw_token)
        self.assertIsNone(result_inv)
        self.assertIn("انتهت", error)

    # BR-19: إعادة الإصدار تلغي السابق
    def test_resend_revokes_previous_invitation(self):
        old_inv_id = self.result["invitation_id"]
        resend_university_invitation(
            university_id=str(self.university.id),
            issued_by=self.admin,
        )
        old_inv = UniversityInvitation.objects.get(id=old_inv_id)
        self.assertEqual(old_inv.status, UniversityInvitation.Status.REVOKED)

    # رمز غير صالح
    def test_invalid_token_rejected(self):
        inv, error = UniversityInvitation.verify_token("invalid_token_xyz")
        self.assertIsNone(inv)
        self.assertIsNotNone(error)


# ---------------------------------------------------------------------------
# 3. Accept Invitation Tests
# ---------------------------------------------------------------------------

class TestAcceptInvitation(TestCase):
    """اختبار قبول الدعوة وتفعيل الحساب"""

    def setUp(self):
        self.admin = _make_platform_admin()
        self.result = _create_pending_admin_and_invitation(self.admin)
        self.raw_token = self.result["invitation_token"]

    def test_accept_invitation_activates_user(self):
        result = accept_university_invitation(
            raw_token=self.raw_token,
            password="NewPass@2026"
        )
        self.assertTrue(result["ok"], result.get("errors"))
        user = User.objects.get(id=self.result["admin_user_id"])
        self.assertTrue(user.is_active)

    def test_accept_invitation_sets_password(self):
        accept_university_invitation(
            raw_token=self.raw_token,
            password="NewPass@2026"
        )
        user = User.objects.get(id=self.result["admin_user_id"])
        self.assertTrue(user.check_password("NewPass@2026"))

    def test_accept_invitation_activates_membership(self):
        accept_university_invitation(
            raw_token=self.raw_token,
            password="NewPass@2026"
        )
        mem = UniversityMembership.objects.get(
            user_id=self.result["admin_user_id"],
            membership_type=UniversityMembership.MembershipType.UNIVERSITY_ADMIN,
        )
        self.assertEqual(mem.status, UniversityMembership.Status.ACTIVE)

    def test_weak_password_rejected(self):
        result = accept_university_invitation(raw_token=self.raw_token, password="123")
        self.assertFalse(result["ok"])

    def test_empty_token_rejected(self):
        result = accept_university_invitation(raw_token="", password="ValidPass@2026")
        self.assertFalse(result["ok"])


# ---------------------------------------------------------------------------
# 4. API Endpoint Tests
# ---------------------------------------------------------------------------

class TestCreateUniversityAPI(TestCase):
    """اختبار endpoint: POST /api/universities/create/"""

    def setUp(self):
        self.client = Client()
        self.platform_admin = _make_platform_admin()
        self.regular_user = User.objects.create_user(
            username="regular", email="regular@test.com",
            password="pass1234", is_staff=False
        )
        self.url = "/api/universities/create/"

    def _post(self, payload, user=None):
        if user:
            self.client.force_login(user)
        return self.client.post(
            self.url,
            data=json.dumps(payload),
            content_type="application/json",
        )

    def test_create_university_201(self):
        resp = self._post({
            "university": _valid_university_data(),
            "admin": _valid_admin_data(),
            "verification": _valid_verification(),
        }, user=self.platform_admin)
        self.assertEqual(resp.status_code, 201)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertIn("university_id", data)
        self.assertIn("admin_username", data)
        self.assertIn("default_password", data)

    def test_non_staff_forbidden(self):
        resp = self._post({
            "university": _valid_university_data(),
            "admin": _valid_admin_data(),
            "verification": _valid_verification(),
        }, user=self.regular_user)
        self.assertEqual(resp.status_code, 403)

    def test_unauthenticated_forbidden(self):
        resp = self._post({
            "university": _valid_university_data(),
            "admin": _valid_admin_data(),
            "verification": _valid_verification(),
        })
        self.assertEqual(resp.status_code, 403)

    def test_missing_required_field_400(self):
        university_data = _valid_university_data()
        university_data.pop("name")
        resp = self._post({
            "university": university_data,
            "admin": _valid_admin_data(),
            "verification": _valid_verification(),
        }, user=self.platform_admin)
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(resp.json()["ok"])

    def test_duplicate_code_400(self):
        # إنشاء الأولى
        self._post({
            "university": _valid_university_data(),
            "admin": _valid_admin_data(),
            "verification": _valid_verification(),
        }, user=self.platform_admin)
        # إنشاء بنفس الرمز
        resp = self._post({
            "university": _valid_university_data(name="جامعة أخرى"),
            "admin": _valid_admin_data(email="other@other.edu"),
            "verification": _valid_verification(),
        }, user=self.platform_admin)
        self.assertEqual(resp.status_code, 400)

    def test_invalid_json_400(self):
        self.client.force_login(self.platform_admin)
        resp = self.client.post(
            self.url,
            data="not-json",
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)


class TestAcceptInvitationAPI(TestCase):
    """اختبار endpoint: POST /api/universities/accept-invitation/"""

    def setUp(self):
        self.client = Client()
        self.admin = _make_platform_admin()
        self.result = _create_pending_admin_and_invitation(self.admin)
        self.raw_token = self.result["invitation_token"]
        self.url = "/api/universities/accept-invitation/"

    def test_accept_invitation_200(self):
        resp = self.client.post(
            self.url,
            data=json.dumps({"token": self.raw_token, "password": "ValidPass@2026"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertIn("university_code", data)

    def test_invalid_token_400(self):
        resp = self.client.post(
            self.url,
            data=json.dumps({"token": "bogus_token_xyz", "password": "ValidPass@2026"}),
            content_type="application/json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(resp.json()["ok"])


class TestResendInvitationAPI(TestCase):
    """اختبار endpoint: POST /api/universities/<id>/resend-invitation/"""

    def setUp(self):
        self.client = Client()
        self.platform_admin = _make_platform_admin()
        self.result = _create_pending_admin_and_invitation(self.platform_admin)
        self.university_id = self.result["university_id"]

    def test_resend_invitation_success(self):
        self.client.force_login(self.platform_admin)
        url = f"/api/universities/{self.university_id}/resend-invitation/"
        resp = self.client.post(url, content_type="application/json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertIn("invitation_id", data)

    def test_resend_requires_staff(self):
        regular = User.objects.create_user(
            username="reg2", email="reg2@test.com", password="pass1234"
        )
        self.client.force_login(regular)
        url = f"/api/universities/{self.university_id}/resend-invitation/"
        resp = self.client.post(url, content_type="application/json")
        self.assertEqual(resp.status_code, 403)


class TestAdminListAPI(TestCase):
    """اختبار endpoint: GET /api/universities/admin/"""

    def setUp(self):
        self.client = Client()
        self.platform_admin = _make_platform_admin()

    def test_admin_list_returns_all(self):
        self.client.force_login(self.platform_admin)
        resp = self.client.get("/api/universities/admin/")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["ok"])
        self.assertIn("universities", data)

    def test_non_staff_forbidden(self):
        regular = User.objects.create_user(
            username="reg3", email="reg3@test.com", password="pass1234"
        )
        self.client.force_login(regular)
        resp = self.client.get("/api/universities/admin/")
        self.assertEqual(resp.status_code, 403)
