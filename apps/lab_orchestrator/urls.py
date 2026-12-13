from django.urls import path

from . import views

app_name = "lab_orchestrator"

urlpatterns = [
    path("sessions/", views.session_collection, name="session_collection"),
    path(
        "sessions/<uuid:session_id>/",
        views.session_detail,
        name="session_detail",
    ),
    path(
        "sessions/<uuid:session_id>/stop/",
        views.stop_session,
        name="stop_session",
    ),
    path(
        "sessions/<uuid:session_id>/cancel/",
        views.stop_session,
        name="cancel_session",
    ),
    path(
        "sessions/<uuid:session_id>/terminal/",
        views.lab_terminal_page,
        name="lab_terminal_page",
    ),
    path(
        "sessions/<uuid:session_id>/proxy/",
        views.session_proxy_view,
        {"subpath": ""},
        name="session_proxy_root",
    ),
    path(
        "sessions/<uuid:session_id>/proxy/<path:subpath>",
        views.session_proxy_view,
        name="session_proxy_view",
    ),
    path(
        "sessions/<uuid:session_id>/http-interceptor/",
        views.session_http_interceptor_api,
        name="session_http_interceptor_api",
    ),
    path(
        "sessions/<uuid:session_id>/verify-flag/",
        views.verify_session_flag_view,
        name="verify_session_flag",
    ),
    path("templates/", views.lab_templates_list_api, name="lab_templates_list"),
    path("admin/templates/", views.admin_lab_templates_api, name="admin_lab_templates"),
    path("admin/templates/<uuid:template_id>/", views.admin_lab_template_detail_api, name="admin_lab_template_detail"),
    path("admin/jobs/", views.admin_provisioning_jobs_api, name="admin_provisioning_jobs"),
    path("admin/jobs/<uuid:job_id>/retry/", views.admin_provisioning_job_retry_api, name="admin_provisioning_job_retry"),
    path("assignments/<uuid:assignment_id>/groups/", views.assignment_groups_api, name="assignment_groups"),
]
