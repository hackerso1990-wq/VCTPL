from django.urls import path
from . import student_views

app_name = "student"

urlpatterns = [
    path("", student_views.student_dashboard, name="dashboard"),
    path("courses/", student_views.student_courses_page, name="courses"),
    path("assignments/", student_views.student_assignments_page, name="assignments"),
    path(
        "assignments/<uuid:assignment_id>/",
        student_views.student_assignment_detail_page,
        name="assignment_detail",
    ),
    path("labs/", student_views.student_labs_page, name="labs"),
    path(
        "labs/<uuid:session_id>/terminal/",
        student_views.student_lab_terminal_page,
        name="lab_terminal",
    ),
]
