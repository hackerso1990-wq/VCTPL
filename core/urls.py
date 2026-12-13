"""
URL configuration for core project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

from apps.authentication import views as auth_views
from apps.courses import student_views

urlpatterns = [
    # واجهات الويب للمنصة
    path('', student_views.home_redirect, name='home'),
    path('login/', auth_views.login_page, name='login_page'),
    path('logout/', auth_views.logout_page, name='logout_page'),
    path('student/', include('apps.courses.student_urls')),

    # واجهات API
    path('api/auth/', include('apps.authentication.urls')),
    path('api/courses/', include('apps.courses.urls')),
    path('api/universities/', include('apps.universities.urls')),
    path('api/platform-dashboard/', include('apps.universities.platform_dashboard_urls')),
    path('api/lab-orchestrator/', include('apps.lab_orchestrator.urls')),
    path('admin/', admin.site.urls),
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]
