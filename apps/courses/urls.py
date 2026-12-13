from django.urls import path
from . import views

app_name = "courses"

urlpatterns = [
    path("public/", views.public_courses, name="public_courses"),
    path("enrollments/", views.student_enrollments, name="student_enrollments"),
    path("courses/", views.student_courses, name="student_courses"),
    path("instructor/courses/", views.instructor_courses, name="instructor_courses"),
    path("instructor/courses/<str:course_identifier>/", views.instructor_course_detail, name="instructor_course_detail"),
    path("instructor/courses/<str:course_identifier>/labs/library/", views.instructor_course_labs_library_api, name="instructor_course_labs_library_api"),
    path("instructor/courses/<str:course_identifier>/labs/add/", views.instructor_course_add_lab_api, name="instructor_course_add_lab_api"),
    path("instructor/courses/<str:course_identifier>/labs/status/", views.instructor_course_lab_status_api, name="instructor_course_lab_status_api"),
    path("instructor/courses/<str:course_identifier>/labs/bulk-action/", views.instructor_course_labs_bulk_api, name="instructor_course_labs_bulk_api"),
    path("courses/<str:course_identifier>/", views.student_course_detail, name="student_course_detail"),
    path("courses/<str:course_identifier>/labs/", views.course_labs_api, name="course_labs_api"),
    path("proposals/", views.proposals_list_create_api, name="proposals_list_create_api"),
    path("proposals/<uuid:proposal_id>/approve/", views.proposal_approve_api, name="proposal_approve_api"),
    path("proposals/<uuid:proposal_id>/reject/", views.proposal_reject_api, name="proposal_reject_api"),
    path("proposals/<uuid:proposal_id>/needs-info/", views.proposal_needs_info_api, name="proposal_needs_info_api"),

    # Admin: Course Instructor Assignment & Interactive Library
    path("admin/assign-instructor/", views.admin_assign_instructor_api, name="admin_assign_instructor"),
    path("admin/library/items/", views.admin_interactive_library_api, name="admin_interactive_library"),
    path("admin/library/items/<uuid:item_id>/", views.admin_interactive_library_item_api, name="admin_interactive_library_item"),

    # Instructor: Block-Based Lessons
    path("instructor/courses/<str:course_identifier>/lessons/", views.instructor_lessons_list_create_api, name="instructor_lessons_list_create"),
    path("instructor/lessons/<uuid:lesson_id>/", views.instructor_lesson_detail_api, name="instructor_lesson_detail"),
    path("instructor/lessons/<uuid:lesson_id>/publish/", views.instructor_lesson_publish_api, name="instructor_lesson_publish"),
    path("instructor/lessons/<uuid:lesson_id>/archive/", views.instructor_lesson_archive_api, name="instructor_lesson_archive"),
    path("instructor/lessons/<uuid:lesson_id>/media-upload/", views.instructor_lesson_media_upload_api, name="instructor_lesson_media_upload"),

    # Student: Published Lessons & Completion
    path("courses/<str:course_identifier>/lessons/", views.student_course_lessons_api, name="student_course_lessons"),
    path("lessons/<uuid:lesson_id>/complete/", views.student_lesson_complete_api, name="student_lesson_complete"),

    # Interactive Content Library & Recommendations
    path("library/items/", views.interactive_library_list_api, name="interactive_library_list"),
    path("library/recommend/", views.interactive_library_recommend_api, name="interactive_library_recommend"),
    path("assignments/", views.student_assignments, name="student_assignments"),
    path("assignments/<uuid:assignment_id>/", views.assignment_detail_api, name="assignment_detail_api"),
    path("assignments/<uuid:assignment_id>/evaluate/", views.assignment_evaluate_api, name="assignment_evaluate_api"),
    path("assignments/<uuid:assignment_id>/evaluation/", views.assignment_evaluation_detail_api, name="assignment_evaluation_detail_api"),
]
