import os
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# تحميل متغيرات البيئة من ملف .env دون تجاوز متغيرات بيئة النظام
load_dotenv(BASE_DIR / '.env', override=False)

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY')
if not SECRET_KEY:
    raise ImproperlyConfigured("المتغير الأمني الإلزامي DJANGO_SECRET_KEY غير محدد.")

# المفتاح السري المستقل والمخصص لتوليد وتوقيع الأعلام الديناميكية (Sandbox Flag Engine)
LAB_FLAG_SECRET_KEY = os.environ.get('LAB_FLAG_SECRET_KEY', 'vctp-flag-sec401-dedicated-entropy-key-2026')

DEBUG = os.environ.get('DJANGO_DEBUG', 'False').lower() in ('true', '1', 'yes')

_allowed_hosts_raw = os.environ.get('DJANGO_ALLOWED_HOSTS', '127.0.0.1,localhost')
ALLOWED_HOSTS = [h.strip() for h in _allowed_hosts_raw.split(',') if h.strip()]

# منافذ التكامل: Django=8001، React/Vite=5174 (مع دعم منافذ التطوير البديلة)
_csrf_trusted_raw = os.environ.get(
    'DJANGO_CSRF_TRUSTED_ORIGINS',
    'http://localhost:5174,http://127.0.0.1:5174,http://localhost:5173,http://127.0.0.1:5173,http://localhost:8001,http://127.0.0.1:8001,http://localhost:8000,http://127.0.0.1:8000,http://0.0.0.0:5174,http://0.0.0.0:5173'
)
CSRF_TRUSTED_ORIGINS = [o.strip() for o in _csrf_trusted_raw.split(',') if o.strip()]

INSTALLED_APPS = [
    'daphne',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    'channels',

    # تطبيقات المنصة الأربعة
    'apps.universities.apps.UniversitiesConfig',
    'apps.authentication.apps.AuthenticationConfig',
    'apps.courses.apps.CoursesConfig',
    'apps.lab_orchestrator.apps.LabOrchestratorConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# ─── إعدادات الجلسات والـ Cookies (مطلوبة لعمل React Proxy بشكل صحيح) ───
# Vite يعمل على نفس الـ host (127.0.0.1) ويُوجّه /api إلى Django،
# لذا الكوكيز تُعامَل على أنها same-site من منظور المتصفح.
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SECURE = False   # HTTP في بيئة التطوير المحلية
SESSION_COOKIE_PATH = '/'

CSRF_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_HTTPONLY = False    # يجب أن يكون False حتى يقرأه JavaScript
CSRF_COOKIE_SECURE = False      # HTTP في بيئة التطوير المحلية
CSRF_COOKIE_PATH = '/'

ROOT_URLCONF = 'core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'core.wsgi.application'
ASGI_APPLICATION = 'core.asgi.application'

_db_password = os.environ.get('POSTGRES_PASSWORD')
if not _db_password:
    raise ImproperlyConfigured("المتغير الأمني الإلزامي POSTGRES_PASSWORD غير محدد.")

import sys
if 'test' in sys.argv:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': ':memory:',
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('POSTGRES_DB', 'vctp_db'),
            'USER': os.environ.get('POSTGRES_USER', 'vctp_admin'),
            'PASSWORD': _db_password,
            'HOST': os.environ.get('POSTGRES_HOST', '127.0.0.1'),
            'PORT': os.environ.get('POSTGRES_PORT', '5432'),
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATICFILES_DIRS = [BASE_DIR / 'static']
MEDIA_URL = 'media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

AUTH_USER_MODEL = 'authentication.User'
