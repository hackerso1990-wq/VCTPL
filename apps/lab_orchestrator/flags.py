import hmac
import hashlib
import json
import logging
import time
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)

DEFAULT_FLAG_SECRET = getattr(
    settings, 
    'LAB_FLAG_SECRET_KEY', 
    'vctp-flag-sec401-dedicated-entropy-key-2026'
)

def generate_session_flag(session_id: str, task_key: str, salt: str = "vctp-sec401") -> str:
    """
    توليد علم ديناميكي مشفر مرتبط بمعرف جلسة الطالب ومفتاح المهمة وموقع بـ LAB_FLAG_SECRET_KEY.
    الصيغة: FLAG{vctp_<task_key>_<digest_16>}
    """
    key = DEFAULT_FLAG_SECRET.encode('utf-8')
    msg = f"{salt}:{str(session_id).lower()}:{task_key}".encode('utf-8')
    sig = hmac.new(key, msg, hashlib.sha256).hexdigest()[:16]
    clean_task = task_key.replace("-", "_").lower()
    return f"FLAG{{vctp_sec401_{clean_task}_{sig}}}"

def get_scenario_tasks(lab_scenario):
    """استخراج مواصفات المهام والأعلام من evaluation_spec للسيناريو."""
    spec = getattr(lab_scenario, 'evaluation_spec', {}) or {}
    tasks = spec.get('tasks', [])
    if not tasks:
        # افتراضي قياسي لمختبر كسر JWT
        tasks = [
            {
                "id": "task_1",
                "task_key": "jwt_none",
                "title": "كسر التحقق عبر ثغرة Algorithm: None",
                "description": "تعديل ترويسة الرمز المميز إلى none وتجاوز فحص المسؤول على مسار /api/admin/dashboard.",
                "xp": 35,
                "hint": "اضبط alg إلى 'none' واحذف التوقيع النهائي، وتأكد من تغيير role إلى admin."
            },
            {
                "id": "task_2",
                "task_key": "jwt_master",
                "title": "كسر المفتاح السري وتزوير توقيع HS256",
                "description": "استخراج المفتاح السري الضعيف وتزوير توقيع رقمي صالح للوصول إلى الخزنة المركزية /api/admin/vault.",
                "xp": 65,
                "hint": "المفتاح السري قصير وشائع (cybercorp2026). وقّع التوكن بخوارزمية HS256 بعد تعديل role إلى admin."
            }
        ]
    return tasks

def inject_session_flags(session, container, component):
    """
    الحقن الآمن للأعلام داخل الحاوية الهدف دون استخدام متغيرات البيئة العامة.
    يكتب الأعلام في /var/lab/flags.json و /var/lab/flag1.txt و /var/lab/flag2.txt.
    """
    try:
        session_id = str(session.id)
        tasks = get_scenario_tasks(session.lab_scenario)
        flags_data = {}
        for idx, task in enumerate(tasks, 1):
            key = task.get("task_key", f"flag{idx}")
            flag_val = generate_session_flag(session_id, key)
            flags_data[f"flag{idx}"] = flag_val
            flags_data[key] = flag_val

        # حقن عبر exec_run داخل مساحة الحاوية المعزولة
        json_payload = json.dumps(flags_data, ensure_ascii=False)
        cmd = f"""
mkdir -p /var/lab && \
cat << 'EOF' > /var/lab/flags.json
{json_payload}
EOF
echo "{flags_data.get('flag1', '')}" > /var/lab/flag1.txt
echo "{flags_data.get('flag2', '')}" > /var/lab/flag2.txt
chmod 644 /var/lab/flags.json /var/lab/flag*.txt
"""
        res = container.exec_run(["/bin/sh", "-c", cmd])
        if res.exit_code == 0:
            logger.info("تم حقن الأعلام الديناميكية بنجاح داخل الحاوية %s للجلسة %s", container.name, session_id)
            return True
        else:
            logger.warning("فشل حقن الأعلام داخل الحاوية: كود الخروج %s: %s", res.exit_code, res.output)
            return False
    except Exception as exc:
        logger.exception("استثناء أثناء حقن الأعلام للجلسة %s: %s", getattr(session, 'id', 'unknown'), exc)
        return False

def check_rate_limit(user_id: str, session_id: str, max_attempts: int = 5, window_seconds: int = 60) -> bool:
    """
    منع التخمين العشوائي (Anti-Bruteforce Rate Limiter):
    يسمح بـ max_attempts محاولات خلال window_seconds.
    """
    cache_key = f"flag_rl:{user_id}:{session_id}"
    attempts = cache.get(cache_key, 0)
    if attempts >= max_attempts:
        return False
    cache.set(cache_key, attempts + 1, timeout=window_seconds)
    return True

def verify_submitted_flag(session, submitted_flag: str, requested_task_id: str = None):
    """
    التحقق اللحظي المقاوم لهجمات التوقيت (Constant-Time Verification).
    """
    clean_sub = submitted_flag.strip()
    session_id = str(session.id)
    tasks = get_scenario_tasks(session.lab_scenario)

    for task in tasks:
        tid = task.get("id")
        tkey = task.get("task_key", tid)
        expected_flag = generate_session_flag(session_id, tkey)

        # مقارنة بزمن ثابت لمنع Timing Attacks
        if hmac.compare_digest(clean_sub, expected_flag):
            return True, {
                "task_id": tid,
                "task_key": tkey,
                "title": task.get("title"),
                "xp": task.get("xp", 10),
            }, "تم التحقق من صحة العلم بنجاح!"

    return False, None, "العلم غير صحيح أو لا يطابق هذه الجلسة التدريبية."
