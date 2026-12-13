"""
Bulk Student Provisioning Service via Excel / CSV.
Follows VCTPL Graduation Project Book Specifications:
- FR-STU-02 (Bulk Student Import)
- Sequence Diagram 3-4 (مخطط تسلسل استيراد بيانات الطلاب مجمّعاً عبر ملف Excel)
- Table 4-4 (Universities & Users Relational Schema)
"""

import io
import re
import secrets
import string
import csv
import openpyxl
from typing import Dict, Any, List, Tuple
from django.db import transaction
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.authentication.models import User, UniversityMembership, StudentProfile
from apps.universities.models import University


class ExcelStudentImporter:
    """
    Parses and validates Excel (.xlsx) and CSV files for bulk student account creation,
    enforcing university student quotas, validating academic numbers, and returning
    immediate summary reports and temporary credentials.
    """

    HEADER_MAP = {
        # Academic Number
        "academic_number": "academic_number",
        "student_number": "academic_number",
        "student_id": "academic_number",
        "الرقم الأكاديمي": "academic_number",
        "الرقم_الأكاديمي": "academic_number",
        "رقم القيد": "academic_number",
        "رقم الطالب": "academic_number",

        # Full Name
        "full_name": "full_name",
        "name": "full_name",
        "اسم الطالب": "full_name",
        "الاسم الكامل": "full_name",
        "الاسم الرباعي": "full_name",
        "الاسم": "full_name",

        # Email
        "email": "email",
        "البريد الإلكتروني": "email",
        "البريد_الإلكتروني": "email",
        "الإيميل": "email",

        # Department
        "department": "department",
        "القسم": "department",
        "القسم الأكاديمي": "department",
        "القسم_الأكاديمي": "department",

        # Major
        "major": "major",
        "التخصص": "major",
        "التخصص الأكاديمي": "major",
        "التخصص_الأكاديمي": "major",

        # Academic Level
        "academic_level": "academic_level",
        "level": "academic_level",
        "المستوى": "academic_level",
        "المستوى الدراسي": "academic_level",
        "المستوى_الدراسي": "academic_level",
    }

    def __init__(self, university: University):
        self.university = university

    @staticmethod
    def generate_temp_password(length: int = 10) -> str:
        """Generates a memorable and secure temporary password e.g. VCTP#9aK7!x"""
        prefix = "VCTP@"
        chars = string.ascii_letters + string.digits
        return prefix + "".join(secrets.choice(chars) for _ in range(length - len(prefix)))

    @classmethod
    def generate_template(cls) -> io.BytesIO:
        """
        Creates a pre-formatted Excel template (.xlsx) with Arabic & English headers,
        field hints, and sample data.
        """
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "VCTP Students Template"
        ws.views.sheetView[0].rightToLeft = True

        headers = [
            ("الرقم الأكاديمي *", "academic_number (مطلوب - فريد)"),
            ("اسم الطالب الكامل *", "full_name (مطلوب)"),
            ("البريد الإلكتروني *", "email (مطلوب - فريد)"),
            ("القسم الأكاديمي", "department (اختياري)"),
            ("التخصص", "major (اختياري)"),
            ("المستوى الدراسي", "academic_level (مثل: المستوى الثالث)"),
        ]

        # Header Row
        for col_idx, (ar_hdr, _) in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col_idx, value=ar_hdr)
            cell.font = openpyxl.styles.Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
            cell.fill = openpyxl.styles.PatternFill("solid", fgColor="0B192C")
            cell.alignment = openpyxl.styles.Alignment(horizontal="center", vertical="center")

        # Subtitle / Hint Row
        for col_idx, (_, en_hdr) in enumerate(headers, 1):
            cell = ws.cell(row=2, column=col_idx, value=en_hdr)
            cell.font = openpyxl.styles.Font(name="Segoe UI", size=9, italic=True, color="64748B")
            cell.fill = openpyxl.styles.PatternFill("solid", fgColor="F1F5F9")
            cell.alignment = openpyxl.styles.Alignment(horizontal="center", vertical="center")

        # Sample Rows
        samples = [
            ("44102001", "أحمد محمد عبد الله المنتصر", "ahmed.m@student.yemen.edu", "علوم الحاسوب", "الأمن السيبراني", "المستوى الرابع"),
            ("44102002", "سارة خالد علي البعداني", "sara.k@student.yemen.edu", "هندسة البرمجيات", "شبكات وأمن معلومات", "المستوى الثالث"),
            ("44102003", "محمد عادل سالم الوصابي", "mohammed.a@student.yemen.edu", "تكنولوجيا المعلومات", "الأمن السيبراني", "المستوى الرابع"),
        ]

        for row_idx, sample in enumerate(samples, 3):
            for col_idx, val in enumerate(sample, 1):
                cell = ws.cell(row=row_idx, column=col_idx, value=val)
                cell.font = openpyxl.styles.Font(name="Segoe UI", size=10)
                cell.alignment = openpyxl.styles.Alignment(horizontal="right", vertical="center")

        # Adjust column widths
        col_widths = [22, 32, 32, 22, 24, 20]
        for col_idx, width in enumerate(col_widths, 1):
            col_letter = openpyxl.utils.get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = width

        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        return output

    def _parse_file(self, file_obj) -> Tuple[List[str], List[Dict[str, Any]]]:
        """Reads rows from either Excel (.xlsx) or CSV format into standard dicts."""
        filename = getattr(file_obj, "name", "").lower()
        rows = []
        headers = []

        if filename.endswith(".csv"):
            content = file_obj.read()
            if isinstance(content, bytes):
                try:
                    text = content.decode("utf-8-sig")
                except UnicodeDecodeError:
                    text = content.decode("windows-1256", errors="replace")
            else:
                text = str(content)

            reader = csv.reader(io.StringIO(text))
            raw_headers = next(reader, None)
            if not raw_headers:
                return [], []
            headers = [h.strip() for h in raw_headers]
            for row in reader:
                if any(field.strip() for field in row):
                    row_dict = {}
                    for i, h in enumerate(headers):
                        row_dict[h] = row[i].strip() if i < len(row) else ""
                    rows.append(row_dict)

        else:
            # Excel workbook (.xlsx)
            wb = openpyxl.load_workbook(file_obj, data_only=True)
            ws = wb.active
            iter_rows = ws.iter_rows(values_only=True)
            raw_headers = next(iter_rows, None)
            if not raw_headers:
                return [], []
            headers = [str(h).strip() if h is not None else "" for h in raw_headers]

            # If row 2 is a subtitle/hint row containing parentheses or English hints, check if we should skip
            first_data_row = next(iter_rows, None)
            if first_data_row:
                vals_str = " ".join([str(v) for v in first_data_row if v is not None])
                if "(مطلوب)" in vals_str or "(اختياري)" in vals_str:
                    # It's our hint row, skip it
                    pass
                else:
                    # Valid data row
                    if any(v is not None and str(v).strip() for v in first_data_row):
                        row_dict = {headers[i]: str(first_data_row[i]).strip() if i < len(first_data_row) and first_data_row[i] is not None else "" for i in range(len(headers))}
                        rows.append(row_dict)

            for r in iter_rows:
                if any(v is not None and str(v).strip() for v in r):
                    row_dict = {headers[i]: str(r[i]).strip() if i < len(r) and r[i] is not None else "" for i in range(len(headers))}
                    rows.append(row_dict)

        return headers, rows

    def _normalize_row(self, row: Dict[str, Any]) -> Dict[str, str]:
        """Maps varying column titles to canonical field keys using dictionary & fuzzy matching."""
        normalized = {}
        for key, value in row.items():
            if value is None:
                continue
            val_str = str(value).strip()
            clean_key = re.sub(r'[*_#\s]+', ' ', key).strip().lower()

            # 1. Direct or mapped match
            mapped = self.HEADER_MAP.get(clean_key) or self.HEADER_MAP.get(key.strip())
            
            # 2. Fuzzy fallback match if not in dictionary
            if not mapped:
                if any(w in clean_key for w in ["رقم", "academic", "student_id", "matricule"]):
                    mapped = "academic_number"
                elif any(w in clean_key for w in ["اسم", "name"]):
                    mapped = "full_name"
                elif any(w in clean_key for w in ["بريد", "email", "ايميل", "إيميل", "mail"]):
                    mapped = "email"
                elif any(w in clean_key for w in ["قسم", "department", "dept"]):
                    mapped = "department"
                elif any(w in clean_key for w in ["تخصص", "major", "specialty"]):
                    mapped = "major"
                elif any(w in clean_key for w in ["مستوى", "level", "grade", "year"]):
                    mapped = "academic_level"

            if mapped:
                normalized[mapped] = val_str
        return normalized

    def process(self, file_obj) -> Dict[str, Any]:
        """
        Executes the full bulk import pipeline:
        1. Parse file structure
        2. Validate headers
        3. Enforce university quota
        4. Validate each record (unique academic number, valid and unique email)
        5. Atomically provision accounts
        6. Return detailed report
        """
        report: Dict[str, Any] = {
            "success": False,
            "total_rows": 0,
            "imported_count": 0,
            "skipped_count": 0,
            "quota_exceeded": False,
            "remaining_quota_before": self.university.remaining_quota,
            "remaining_quota_after": self.university.remaining_quota,
            "errors": [],
            "created_students": [],
        }

        try:
            headers, raw_rows = self._parse_file(file_obj)
        except Exception as e:
            report["errors"].append({
                "row_index": 0,
                "field": "file",
                "error": f"تعذر قراءة محتوى الملف: {str(e)}"
            })
            return report

        if not raw_rows:
            report["errors"].append({
                "row_index": 0,
                "field": "file",
                "error": "الملف فارغ أو لا يحتوي على صفوف بيانات صالحة."
            })
            return report

        report["total_rows"] = len(raw_rows)
        remaining_quota = self.university.remaining_quota

        # Pre-fetch existing emails and academic numbers to optimize checking
        existing_emails = set(User.objects.values_list("email", flat=True))
        existing_usernames = set(User.objects.values_list("username", flat=True))
        existing_student_numbers = set(
            StudentProfile.objects.filter(membership__university=self.university)
            .values_list("student_number", flat=True)
        )

        seen_file_academic_numbers = set()
        seen_file_emails = set()

        valid_rows_to_create = []

        for idx, raw_row in enumerate(raw_rows, start=1):
            data = self._normalize_row(raw_row)
            acad_num = data.get("academic_number", "")
            full_name = data.get("full_name", "")
            email = data.get("email", "").lower()
            dept = data.get("department", "")
            major = data.get("major", "")
            level = data.get("academic_level", "")

            # Validation: Academic Number
            if not acad_num:
                report["errors"].append({
                    "row_index": idx,
                    "field": "academic_number",
                    "error": "الرقم الأكاديمي حقل إلزامي مفقود في هذا الصف.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            if acad_num in seen_file_academic_numbers:
                report["errors"].append({
                    "row_index": idx,
                    "field": "academic_number",
                    "error": f"الرقم الأكاديمي '{acad_num}' مكرر داخل هذا الملف.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            if acad_num in existing_student_numbers:
                report["errors"].append({
                    "row_index": idx,
                    "field": "academic_number",
                    "error": f"الرقم الأكاديمي '{acad_num}' مسجل مسبقاً لدى هذه الجامعة.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            # Validation: Full Name
            if not full_name:
                report["errors"].append({
                    "row_index": idx,
                    "field": "full_name",
                    "error": "اسم الطالب الكامل حقل إلزامي مفقود.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            # Validation: Email
            if not email:
                report["errors"].append({
                    "row_index": idx,
                    "field": "email",
                    "error": "البريد الإلكتروني حقل إلزامي مفقود.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            try:
                validate_email(email)
            except ValidationError:
                report["errors"].append({
                    "row_index": idx,
                    "field": "email",
                    "error": f"صيغة البريد الإلكتروني غير صحيحة: '{email}'.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            if email in seen_file_emails:
                report["errors"].append({
                    "row_index": idx,
                    "field": "email",
                    "error": f"البريد الإلكتروني '{email}' مكرر داخل هذا الملف.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            if email in existing_emails:
                report["errors"].append({
                    "row_index": idx,
                    "field": "email",
                    "error": f"البريد الإلكتروني '{email}' مسجل بالفعل لمستخدم آخر في المنصة.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            # Check Quota Limits
            if len(valid_rows_to_create) >= remaining_quota:
                report["quota_exceeded"] = True
                report["errors"].append({
                    "row_index": idx,
                    "field": "quota",
                    "error": f"تم استنفاد الحصة الاستيعابية للجامعة ({self.university.student_quota} مقعد). لا يمكن إضافة المزيد من الطلاب.",
                    "data": raw_row
                })
                report["skipped_count"] += 1
                continue

            # Prepare username
            base_username = f"stu_{acad_num}"
            username = base_username
            c = 1
            while username in existing_usernames or username in [r["username"] for r in valid_rows_to_create]:
                username = f"{base_username}_{c}"
                c += 1

            # Split name
            parts = full_name.split()
            first_name = parts[0] if parts else ""
            last_name = " ".join(parts[1:]) if len(parts) > 1 else ""

            temp_password = self.generate_temp_password()

            valid_rows_to_create.append({
                "row_index": idx,
                "academic_number": acad_num,
                "full_name": full_name,
                "first_name": first_name,
                "last_name": last_name,
                "email": email,
                "username": username,
                "department": dept,
                "major": major,
                "academic_level": level,
                "temp_password": temp_password,
            })

            seen_file_academic_numbers.add(acad_num)
            seen_file_emails.add(email)

        # Batch create users and memberships in transaction
        if valid_rows_to_create:
            with transaction.atomic():
                now = timezone.now()
                for item in valid_rows_to_create:
                    user = User.objects.create(
                        username=item["username"],
                        email=item["email"],
                        first_name=item["first_name"],
                        last_name=item["last_name"],
                        is_active=True,
                    )
                    user.set_password(item["temp_password"])
                    user.save()

                    membership = UniversityMembership.objects.create(
                        user=user,
                        university=self.university,
                        membership_type=UniversityMembership.MembershipType.STUDENT,
                        status=UniversityMembership.Status.ACTIVE,
                        joined_at=now,
                    )

                    StudentProfile.objects.create(
                        membership=membership,
                        student_number=item["academic_number"],
                        department=item["department"],
                        major=item["major"],
                        academic_level=item["academic_level"],
                    )

                    report["created_students"].append({
                        "academic_number": item["academic_number"],
                        "full_name": item["full_name"],
                        "email": item["email"],
                        "username": item["username"],
                        "temp_password": item["temp_password"],
                        "department": item["department"],
                        "major": item["major"],
                        "academic_level": item["academic_level"],
                    })

                report["imported_count"] = len(valid_rows_to_create)
                report["success"] = True

        report["remaining_quota_after"] = self.university.remaining_quota
        return report
