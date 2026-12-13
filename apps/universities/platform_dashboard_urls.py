from django.urls import path
from . import platform_dashboard_views as views

app_name = "platform_dashboard"

urlpatterns = [
    path("overview/", views.overview_view, name="overview"),
    path("labs-resources/", views.labs_resources_view, name="labs_resources"),
    path("health/", views.health_view, name="health"),
    path("alerts/", views.alerts_view, name="alerts"),
    path("activities/", views.activities_view, name="activities"),
]
