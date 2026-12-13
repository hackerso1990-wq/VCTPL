import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
CONFIG_PATH = BASE_DIR / ".local_test_creds.json"


def get_test_credentials():
    """استرجاع بيانات اعتماد اختبار بيئة التطوير المحلية بأمان.

    يتم جلب البيانات من متغيرات البيئة أو من ملف الإعدادات المحلي المعزول
    دون كتابة كلمات المرور داخل ملفات الشيفرة البرمجية.
    """
    username = os.environ.get("VCTP_TEST_USERNAME")
    password = os.environ.get("VCTP_TEST_PASSWORD")

    if username and password:
        return username, password

    if CONFIG_PATH.exists():
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                return data.get("username", "student_ali"), data.get("password")
        except Exception:
            pass

    return "student_ali", None
