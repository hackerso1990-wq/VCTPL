from django.urls import path
from . import views

app_name = "authentication"

urlpatterns = [
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    path("me/", views.me_view, name="me"),
    path("csrf/", views.csrf_token_view, name="csrf_token"),
    path("notifications/", views.notifications_list_view, name="notifications_list"),
    path("notifications/<uuid:notification_id>/read/", views.notification_mark_read_view, name="notification_mark_read"),
    path("notifications/read-all/", views.notifications_mark_all_read_view, name="notifications_mark_all_read"),
]
