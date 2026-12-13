from django.urls import path
from . import views

app_name = "universities"

urlpatterns = [
    # ======== P-01..P-06: إدارة الجامعات (مدير المنصة) ========
    # إنشاء جامعة جديدة
    path("create/", views.create_university_view, name="university_create"),
    # قائمة الجامعات الكاملة للمدير (تشمل التشغيلية والمؤرشفة)
    path("admin/", views.university_list_admin_view, name="university_list_admin"),
    path("admin/<uuid:university_id>/", views.university_admin_detail_view, name="university_admin_detail"),
    path("admin/<uuid:university_id>/history/", views.university_history_view, name="university_admin_history"),
    path("admin/<uuid:university_id>/update/", views.university_update_view, name="university_update"),
    path("admin/<uuid:university_id>/suspend/", views.university_suspend_view, name="university_suspend"),
    path("admin/<uuid:university_id>/activate/", views.university_activate_view, name="university_activate"),
    path("admin/<uuid:university_id>/archive/", views.university_archive_view, name="university_archive"),
    path("admin/<uuid:university_id>/restore/", views.university_restore_view, name="university_restore"),
    path("admin/<uuid:university_id>/reset-admin-password/", views.university_reset_admin_password_view, name="university_reset_admin_password"),
    path("admin/<uuid:university_id>/general-settings/", views.university_general_settings_view, name="university_general_settings"),
    path("admin/<uuid:university_id>/restore-quota/", views.university_restore_quota_view, name="university_restore_quota"),
    # إعادة إصدار دعوة التفعيل
    path("<uuid:university_id>/resend-invitation/", views.resend_invitation_view, name="resend_invitation"),
    # قبول دعوة التفعيل (عام)
    path("accept-invitation/", views.accept_invitation_view, name="accept_invitation"),

    # ======== Existing: قائمة ومعلومات الجامعة ========
    path("", views.university_list_view, name="university_list"),
    path("current/", views.university_detail_view, name="university_current"),
    path("current/profile-image/", views.university_profile_image_view, name="university_current_profile_image"),
    path("current/branding/", views.university_branding_detail_view, name="university_current_branding"),
    path("current/branding/draft/", views.university_branding_draft_view, name="university_current_branding_draft"),
    path("current/branding/publish/", views.university_branding_publish_view, name="university_current_branding_publish"),
    path("current/branding/restore/", views.university_branding_restore_view, name="university_current_branding_restore"),
    path("template/", views.download_student_template, name="student_template_global"),
    path("students/import/", views.bulk_import_students, name="bulk_import_current"),
    path("students/", views.university_students_list, name="students_list_current"),

    # University-specific endpoints
    path("<uuid:university_id>/", views.university_detail_view, name="university_detail"),
    path("<uuid:university_id>/profile-image/", views.university_profile_image_view, name="university_profile_image"),
    path("<uuid:university_id>/branding/", views.university_branding_detail_view, name="university_branding"),
    path("<uuid:university_id>/branding/draft/", views.university_branding_draft_view, name="university_branding_draft"),
    path("<uuid:university_id>/branding/publish/", views.university_branding_publish_view, name="university_branding_publish"),
    path("<uuid:university_id>/branding/restore/", views.university_branding_restore_view, name="university_branding_restore"),
    path("<uuid:university_id>/students/", views.university_students_list, name="university_students"),
    path("<uuid:university_id>/students/template/", views.download_student_template, name="student_template"),
    path("<uuid:university_id>/students/import/", views.bulk_import_students, name="bulk_import_students"),
]
