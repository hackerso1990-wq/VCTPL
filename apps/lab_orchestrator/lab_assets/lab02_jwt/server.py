import http.server
import socketserver
import json
import base64
import hmac
import hashlib
import time
import os
import urllib.parse

PORT = 8000
JWT_SECRET = "cybercorp2026"
FLAGS_FILE = "/var/lab/flags.json"
FLAG1_FILE = "/var/lab/flag1.txt"
FLAG2_FILE = "/var/lab/flag2.txt"

def base64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def base64url_decode(data: str) -> bytes:
    padding = '=' * (4 - (len(data) % 4)) if len(data) % 4 != 0 else ''
    return base64.urlsafe_b64decode(data + padding)

def get_flags():
    flags = {
        "flag1": "FLAG{vctp_sec401_jwt_none_bypassed_demo}",
        "flag2": "FLAG{vctp_sec401_jwt_master_forged_demo}"
    }
    if os.path.exists(FLAGS_FILE):
        try:
            with open(FLAGS_FILE, "r") as f:
                loaded = json.load(f)
                flags.update(loaded)
        except Exception:
            pass
    if os.path.exists(FLAG1_FILE):
        try:
            with open(FLAG1_FILE, "r") as f:
                flags["flag1"] = f.read().strip()
        except Exception:
            pass
    if os.path.exists(FLAG2_FILE):
        try:
            with open(FLAG2_FILE, "r") as f:
                flags["flag2"] = f.read().strip()
        except Exception:
            pass
    return flags

def create_jwt(payload: dict, secret: str = JWT_SECRET, alg: str = "HS256") -> str:
    header = {"alg": alg, "typ": "JWT"}
    header_b64 = base64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    payload_b64 = base64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))
    signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
    if alg.lower() == "none":
        signature_b64 = ""
    else:
        signature = hmac.new(secret.encode('utf-8'), signing_input, hashlib.sha256).digest()
        signature_b64 = base64url_encode(signature)
    return f"{header_b64}.{payload_b64}.{signature_b64}"

def verify_jwt(token: str):
    """
    VULNERABLE JWT VERIFIER:
    - If alg == 'none' (or 'None'), bypasses signature verification!
    - If alg == 'HS256', verifies signature using JWT_SECRET.
    """
    try:
        parts = token.strip().split('.')
        if len(parts) < 2:
            return False, "تنسيق الرمز المميز غير صالح (أقل من قسمين)", None, None
        
        header_raw = base64url_decode(parts[0]).decode('utf-8')
        payload_raw = base64url_decode(parts[1]).decode('utf-8')
        header = json.loads(header_raw)
        payload = json.loads(payload_raw)
        signature_provided = parts[2] if len(parts) > 2 else ""

        alg = header.get("alg", "HS256")
        
        # VULNERABILITY 1: None algorithm flaw (CVE-2015-9235)
        if alg.lower() == "none":
            return True, "تم التحقق (None-Algorithm)", header, payload

        # HS256 signature verification
        if alg.upper() == "HS256":
            signing_input = f"{parts[0]}.{parts[1]}".encode('utf-8')
            expected_sig = base64url_encode(hmac.new(JWT_SECRET.encode('utf-8'), signing_input, hashlib.sha256).digest())
            if hmac.compare_digest(signature_provided, expected_sig):
                return True, "تم التحقق بنجاح عبر التوقيع الرقمي", header, payload
            return False, "فشل التحقق من التوقيع الرقمي (Signature Mismatch)", header, None

        return False, f"الخوارزمية غير مدعومة: {alg}", header, None
    except Exception as e:
        return False, f"خطأ أثناء فك تشفير الرمز المميز: {str(e)}", None, None

class CyberCorpHandler(http.server.SimpleHTTPRequestHandler):
    def _send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Server', 'CyberCorp-IDP/2.4 (Enterprise Linux)')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == '/api/health':
            self._send_json({"status": "ok", "service": "CyberCorp Identity Gateway", "version": "2.4.1"})
            return

        if path == '/' or path == '/index.html':
            index_path = os.path.join(os.path.dirname(__file__), 'index.html')
            if os.path.exists(index_path):
                with open(index_path, 'rb') as f:
                    content = f.read()
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(len(content)))
                self.send_header('Server', 'CyberCorp-IDP/2.4')
                self.end_headers()
                self.wfile.write(content)
                return

        # Extract Authorization header
        auth_header = self.headers.get('Authorization', '')
        token = ''
        if auth_header.startswith('Bearer '):
            token = auth_header[7:].strip()
        else:
            # Fallback to query param for quick browser testing
            params = urllib.parse.parse_qs(parsed.query)
            if 'token' in params:
                token = params['token'][0]

        if path == '/api/profile':
            if not token:
                self._send_json({"ok": False, "error": "مطلوب ترويسة Authorization: Bearer <token>"}, 401)
                return
            valid, msg, header, payload = verify_jwt(token)
            if not valid:
                self._send_json({"ok": False, "error": msg}, 403)
                return
            self._send_json({
                "ok": True,
                "message": msg,
                "header": header,
                "profile": payload
            })
            return

        if path == '/api/admin/dashboard':
            if not token:
                self._send_json({"ok": False, "error": "مطلوب مصادقة المسؤول عبر JWT"}, 401)
                return
            valid, msg, header, payload = verify_jwt(token)
            if not valid:
                self._send_json({"ok": False, "error": msg}, 403)
                return
            
            role = payload.get("role", "")
            if role != "admin":
                self._send_json({
                    "ok": False,
                    "error": f"تم رفض الوصول: دورك الحالي ({role}) غير مصرح له. مطلوب صلاحية 'admin'.",
                    "hint": "افحص كائن الـ Payload في الرمز المميز، هل يمكنك التلاعب بـ role؟ لا تنسَ تجاوز التحقق من التوقيع عبر خوارزمية 'none'!"
                }, 403)
                return

            flags = get_flags()
            self._send_json({
                "ok": True,
                "status": "ACCESS_GRANTED",
                "admin_user": payload.get("sub") or payload.get("username", "admin"),
                "verification_method": msg,
                "flag1": flags["flag1"],
                "message": "تهانينا! لقد تجاوزت التحقق من التوقيع باستخدام ثغرة Algorithm: None وحصلت على صلاحيات المسؤول.",
                "next_objective": "الهدف التالي: كسر المفتاح السري الضعيف لـ HS256 والوصول إلى /api/admin/vault لتوليد علم الجذر (Root Flag)!"
            })
            return

        if path == '/api/admin/vault':
            if not token:
                self._send_json({"ok": False, "error": "مطلوب مصادقة المسؤول المعززة"}, 401)
                return
            valid, msg, header, payload = verify_jwt(token)
            if not valid:
                self._send_json({"ok": False, "error": msg}, 403)
                return

            alg = (header or {}).get("alg", "")
            if alg.lower() == "none":
                self._send_json({
                    "ok": False,
                    "error": "الوصول إلى الخزنة المركزية يتطلب توقيعاً مشفراً حقيقياً بخوارزمية HS256! خوارزمية 'none' غير مقبولة هنا.",
                    "hint": "المفتاح السري المستخدم لتوقيع HS256 ضعيف وقصير. جرب استخدام قائمة كلمات شائعة أو أداة كسر التجزئة لاستخراج المفتاح السري ثم وقّع توكنك بنفسك."
                }, 403)
                return

            role = payload.get("role", "")
            if role != "admin":
                self._send_json({"ok": False, "error": "صلاحية admin مطلوبة للوصول إلى الخزنة."}, 403)
                return

            flags = get_flags()
            self._send_json({
                "ok": True,
                "status": "VAULT_UNLOCKED",
                "flag2": flags["flag2"],
                "secret_key_recovered": JWT_SECRET,
                "message": "إنجاز استثنائي! قمت بكسر المفتاح السري بنجاح وتزوير توقيع HS256 كامل كمسؤول للنظام."
            })
            return

        self._send_json({"ok": False, "error": "المسار غير موجود"}, 404)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        content_len = int(self.headers.get('Content-Length', 0))
        post_body = self.rfile.read(content_len).decode('utf-8') if content_len > 0 else '{}'
        
        try:
            body = json.loads(post_body)
        except Exception:
            body = {}

        if path == '/api/login':
            username = body.get('username', '').strip()
            password = body.get('password', '').strip()

            if not username or not password:
                self._send_json({"ok": False, "error": "يرجى إدخال اسم المستخدم وكلمة المرور"}, 400)
                return

            # Default demo credentials
            if username == "admin" and password != "SuperSecretMasterAdminPass2026!":
                self._send_json({
                    "ok": False, 
                    "error": "كلمة مرور المسؤول محمية بـ 32 حرفاً معقدة ولا يمكن تخمينها! تلميح: سجّل الدخول كـ guest وحاول كسر توكن الـ JWT لتصعيد صلاحياتك."
                }, 401)
                return

            # Demo user login or guest login
            role = "staff" if username == "employee" else "user"
            dept = "Technical Support" if username == "employee" else "Guest Portal"

            payload = {
                "sub": username,
                "username": username,
                "role": role,
                "dept": dept,
                "iss": "CyberCorp-IDP",
                "iat": int(time.time()),
                "exp": int(time.time()) + 7200
            }

            token = create_jwt(payload)
            self._send_json({
                "ok": True,
                "message": f"تم تسجيل الدخول بنجاح للمستخدم: {username}",
                "token": token,
                "user": payload,
                "instructions": {
                    "step1": "انسخ الرمز المميز (JWT) وقم بفك تشفيره لتحليل بنيته.",
                    "step2": "تلاعب بقيمة role إلى 'admin' واختبر استجابة /api/admin/dashboard.",
                    "step3": "جرب تجاوز التوقيع عبر تعديل خوارزمية الرأس alg إلى 'none'."
                }
            })
            return

        self._send_json({"ok": False, "error": "مسار غير معروف"}, 404)

def run():
    print(f"[*] Starting CyberCorp JWT Challenge Server on port {PORT}...")
    server = socketserver.TCPServer(("0.0.0.0", PORT), CyberCorpHandler)
    server.allow_reuse_address = True
    server.serve_forever()

if __name__ == '__main__':
    run()
