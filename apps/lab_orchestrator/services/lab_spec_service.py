"""
بناء مواصفات المختبر المنظمة (Declarative Lab Specification) والتحقق منها وقوالب المختبرات.
- يفصل مدخلات المدرس المنظمة عن تنفيذ Docker الفعلي.
- يفرض سياسات الأمان والعزل وحدود الموارد.
"""
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from apps.lab_orchestrator.models import DockerHost, LabSpecification, LabTemplate

ALLOWED_IMAGE_PREFIXES = (
    "nginx:",
    "alpine:",
    "vulnerables/",
    "kalilinux/",
    "vctp/",
    "busybox:",
    "python:",
)

ALLOWED_ACCESS_METHODS = {"terminal", "desktop", "browser"}
FORBIDDEN_COMMANDS_PATTERNS = ("docker ", "sudo ", "rm -rf /", "/var/run/docker.sock", "--privileged")

DEFAULT_TEMPLATES = [
    {
        "name": "مختبر أمن تطبيقات الويب (DVWA)",
        "description": "بيئة تطبيق ويب مصابة بثغرات شائعة (SQLi, XSS, CSRF) للتدريب العملي المعزول.",
        "learning_objective": "اكتشاف واستغلال ثغرات الويب الأساسية وتطبيق الحلول الآمنة.",
        "topic": "أمن تطبيقات الويب",
        "difficulty": "beginner",
        "os_systems": ["Linux / Debian"],
        "components_spec": [
            {
                "component_name": "dvwa-target",
                "docker_image": "vulnerables/web-dvwa:latest",
                "cpu_limit": "0.50",
                "memory_limit": "256m",
                "internal_port": 80,
                "is_accessible_via_web": True,
                "capabilities": ["CHOWN", "SETUID", "SETGID", "DAC_OVERRIDE"],
            }
        ],
        "networks_spec": [{"name": "lab-isolated-net", "internal": True, "role": "isolated_bridge"}],
        "access_methods": ["browser", "terminal"],
        "lab_mode": "individual",
        "recommended_students": 30,
        "cpu_cores": Decimal("0.50"),
        "memory_mb": 256,
        "storage_mb": 512,
        "prerequisites": ["أساسيات HTTP وHTML"],
        "restrictions": ["معزول عن الإنترنت", "بدون وصول لمضيف المنصة"],
    },
    {
        "name": "مختبر الشبكات والهجوم والدفاع (Kali + Target)",
        "description": "بيئة ثنائية الحاويات تضم محطة اختبار اختراق (Kali) وهدفاً شبكياً معزولاً.",
        "learning_objective": "تنفيذ فحص الشبكات وتحليل الحزم واختبار الاختراق داخل شبكة معزولة.",
        "topic": "الشبكات والأمن السيبراني",
        "difficulty": "intermediate",
        "os_systems": ["Kali Linux", "Linux Target"],
        "components_spec": [
            {
                "component_name": "kali-attacker",
                "docker_image": "kalilinux/kali-rolling:latest",
                "cpu_limit": "1.00",
                "memory_limit": "1024m",
                "internal_port": 5900,
                "is_accessible_via_web": False,
                "capabilities": ["NET_RAW", "NET_ADMIN"],
            },
            {
                "component_name": "target-web",
                "docker_image": "nginx:alpine",
                "cpu_limit": "0.25",
                "memory_limit": "128m",
                "internal_port": 80,
                "is_accessible_via_web": True,
                "capabilities": [],
            },
        ],
        "networks_spec": [{"name": "lab-attack-net", "internal": True, "role": "isolated_bridge"}],
        "access_methods": ["desktop", "terminal", "browser"],
        "lab_mode": "individual",
        "recommended_students": 20,
        "cpu_cores": Decimal("1.25"),
        "memory_mb": 1152,
        "storage_mb": 2048,
        "prerequisites": ["أساسيات TCP/IP وLinux"],
        "restrictions": ["شبكة داخلية معزولة بالكامل"],
    },
    {
        "name": "مختبر التحليل الجماعي (Shared Team Lab)",
        "description": "بيئة مشتركة لمجموعة طلاب (2-4 طلاب) تحاكي خادماً متعدد الخدمات للعمل الجماعي.",
        "learning_objective": "العمل الجماعي في فحص الخدمات واكتشاف الثغرات وإعداد تقرير موحد.",
        "topic": "الاستجابة للحوادث والعمل الجماعي",
        "difficulty": "intermediate",
        "os_systems": ["Ubuntu / Alpine"],
        "components_spec": [
            {
                "component_name": "team-gateway",
                "docker_image": "nginx:alpine",
                "cpu_limit": "0.50",
                "memory_limit": "256m",
                "internal_port": 80,
                "is_accessible_via_web": True,
                "capabilities": [],
            },
            {
                "component_name": "team-app",
                "docker_image": "python:3.12-alpine",
                "cpu_limit": "0.50",
                "memory_limit": "256m",
                "internal_port": 8080,
                "is_accessible_via_web": True,
                "capabilities": [],
            },
        ],
        "networks_spec": [{"name": "team-shared-net", "internal": True, "role": "shared_group_bridge"}],
        "access_methods": ["terminal", "browser"],
        "lab_mode": "shared",
        "recommended_students": 30,
        "cpu_cores": Decimal("1.00"),
        "memory_mb": 512,
        "storage_mb": 1024,
        "prerequisites": ["أساسيات الشبكات"],
        "restrictions": ["معزول لكل مجموعة طلابية"],
    },
]


def ensure_default_lab_templates():
    """بذر قوالب المختبرات الافتراضية المعتمدة بشكل متكرر."""
    if LabTemplate.objects.exists():
        return
    for tpl in DEFAULT_TEMPLATES:
        LabTemplate.objects.create(
            name=tpl["name"],
            description=tpl["description"],
            learning_objective=tpl["learning_objective"],
            topic=tpl["topic"],
            difficulty=tpl["difficulty"],
            os_systems=tpl["os_systems"],
            components_spec=tpl["components_spec"],
            networks_spec=tpl["networks_spec"],
            access_methods=tpl["access_methods"],
            lab_mode=tpl["lab_mode"],
            recommended_students=tpl["recommended_students"],
            cpu_cores=tpl["cpu_cores"],
            memory_mb=tpl["memory_mb"],
            storage_mb=tpl["storage_mb"],
            prerequisites=tpl["prerequisites"],
            restrictions=tpl["restrictions"],
            is_active=True,
            is_tested=True,
        )


def serialize_lab_template(tpl: LabTemplate) -> Dict[str, Any]:
    return {
        "id": str(tpl.id),
        "name": tpl.name,
        "description": tpl.description,
        "learning_objective": tpl.learning_objective,
        "topic": tpl.topic,
        "difficulty": tpl.difficulty,
        "os_systems": tpl.os_systems or [],
        "components_spec": tpl.components_spec or [],
        "components_count": len(tpl.components_spec or []),
        "networks_spec": tpl.networks_spec or [],
        "access_methods": tpl.access_methods or [],
        "lab_mode": tpl.lab_mode,
        "recommended_students": tpl.recommended_students,
        "cpu_cores": float(tpl.cpu_cores),
        "memory_mb": tpl.memory_mb,
        "storage_mb": tpl.storage_mb,
        "prerequisites": tpl.prerequisites or [],
        "restrictions": tpl.restrictions or [],
        "version": tpl.version,
        "is_active": tpl.is_active,
        "is_tested": tpl.is_tested,
        "created_at": tpl.created_at.isoformat(),
    }


def _parse_mem_mb(mem_str: str) -> int:
    s = str(mem_str or "256m").strip().lower()
    if s.endswith("g"):
        return int(float(s[:-1]) * 1024)
    if s.endswith("m"):
        return int(float(s[:-1]))
    return int(s) if s.isdigit() else 256


def build_declarative_spec(
    *,
    title: str,
    description: str,
    category: str,
    difficulty: str,
    lab_mode: str = "individual",
    expected_students: int = 30,
    group_size: int = 1,
    max_duration_min: int = 120,
    docker_image: Optional[str] = None,
    structured_spec: Optional[Dict[str, Any]] = None,
    template: Optional[LabTemplate] = None,
) -> Dict[str, Any]:
    """تحويل طلب المدرس أو القالب المختار إلى مواصفات تنفيذية وصفية قابلة للتحقق."""
    raw = structured_spec or {}

    if template:
        components = list(template.components_spec or [])
        networks = list(template.networks_spec or [{"name": "lab-isolated-net", "internal": True}])
        access_methods = list(template.access_methods or ["terminal"])
        effective_mode = raw.get("lab_mode") or template.lab_mode or lab_mode
    else:
        components = list(raw.get("components") or [])
        if not components:
            img = (docker_image or raw.get("docker_image") or "vulnerables/web-dvwa:latest").strip()
            port = int(raw.get("internal_port") or 80)
            access = raw.get("access_methods") or ["browser", "terminal"]
            components = [
                {
                    "component_name": "lab-main",
                    "docker_image": img,
                    "cpu_limit": str(raw.get("cpu_limit") or "0.50"),
                    "memory_limit": str(raw.get("memory_limit") or "256m"),
                    "internal_port": port,
                    "is_accessible_via_web": "browser" in access or port in (80, 443, 8080, 8000, 3000),
                    "capabilities": list(raw.get("capabilities") or []),
                }
            ]
        networks = list(raw.get("networks") or [{"name": "lab-isolated-net", "internal": True}])
        access_methods = list(raw.get("access_methods") or ["terminal", "browser"])
        effective_mode = lab_mode

    return {
        "schema_version": "1.0",
        "title": title,
        "description": description,
        "category": category,
        "difficulty": difficulty,
        "lab_mode": effective_mode,
        "expected_students": int(expected_students or 30),
        "group_size": int(group_size or (4 if effective_mode == "shared" else 1)),
        "max_duration_min": int(max_duration_min or 120),
        "components": components,
        "networks": networks,
        "access_methods": access_methods,
        "isolation": {
            "internal_only": not bool(raw.get("internet_required", False)),
            "no_host_mounts": True,
            "no_privileged": True,
            "drop_all_caps": True,
        },
        "lifecycle": {
            "reset_policy": raw.get("reset_policy", "on_demand"),
            "persist_student_data": bool(raw.get("persist_student_data", False)),
            "auto_stop_on_expiry": True,
        },
        "readiness_checks": [
            {"type": "container_running", "component": c.get("component_name")}
            for c in components
        ],
    }


def validate_declarative_spec(spec: Dict[str, Any]) -> Tuple[str, List[str], List[str]]:
    """
    التحقق من صحة المواصفات وسياسات الأمان وتوافر الموارد.
    يُرجع: (validation_status, errors, warnings)
    """
    errors: List[str] = []
    warnings: List[str] = []

    components = spec.get("components") or []
    if not components:
        errors.append("يجب أن تحتوي المواصفات على مكون تشغيلي واحد على الأقل.")

    access_methods = set(spec.get("access_methods") or [])
    if not access_methods or not access_methods.issubset(ALLOWED_ACCESS_METHODS):
        errors.append("طرق الوصول المحددة غير صالحة (المسموح: terminal, desktop, browser).")

    if not spec.get("isolation", {}).get("internal_only", True):
        warnings.append("يتطلب هذا المختبر مراجعة أمنية إضافية بسبب طلب اتصال خارجي.")

    # فحص النصوص ضد الأوامر الخطرة
    serialized_text = str(spec).lower()
    for pat in FORBIDDEN_COMMANDS_PATTERNS:
        if pat in serialized_text:
            errors.append(f"تم اكتشاف تعبير محظور أمنياً في المواصفات: {pat.strip()}")

    seen_names = set()
    total_cpu = Decimal("0.0")
    total_mem_mb = 0
    for idx, comp in enumerate(components, start=1):
        cname = (comp.get("component_name") or "").strip()
        img = (comp.get("docker_image") or "").strip()
        port = comp.get("internal_port")

        if not cname:
            errors.append(f"المكون رقم {idx} يفتقد اسم المكون (component_name).")
        elif cname in seen_names:
            errors.append(f"اسم المكون '{cname}' مكرر داخل نفس المختبر.")
        seen_names.add(cname)

        if not img or not img.startswith(ALLOWED_IMAGE_PREFIXES):
            errors.append(f"صورة Docker '{img}' في المكون '{cname or idx}' غير مدرجة في القائمة المعتمدة.")

        try:
            p = int(port or 80)
            if p < 1 or p > 65535:
                errors.append(f"رقم المنفذ ({p}) في '{cname}' خارج النطاق (1-65535).")
        except (TypeError, ValueError):
            errors.append(f"رقم المنفذ في '{cname}' غير صالح.")

        try:
            cpu = Decimal(str(comp.get("cpu_limit") or "0.50"))
            if cpu <= 0 or cpu > Decimal("4.00"):
                errors.append(f"حصة المعالج ({cpu}) للمكون '{cname}' خارج الحدود المسموحة (0.1 - 4.0).")
            total_cpu += cpu
        except Exception:
            errors.append(f"قيمة المعالج للمكون '{cname}' غير صالحة.")

        try:
            mem_mb = _parse_mem_mb(comp.get("memory_limit") or "256m")
            if mem_mb < 32 or mem_mb > 4096:
                errors.append(f"حجم الذاكرة ({mem_mb}MB) للمكون '{cname}' خارج الحدود المسموحة (32MB - 4096MB).")
            total_mem_mb += mem_mb
        except Exception:
            errors.append(f"قيمة الذاكرة للمكون '{cname}' غير صالحة.")

    # فحص الموارد المتاحة على خادم Docker
    host = DockerHost.objects.filter(is_active=True).first()
    expected_students = int(spec.get("expected_students") or 30)
    lab_mode = spec.get("lab_mode") or "individual"
    group_size = max(1, int(spec.get("group_size") or 1))
    concurrent_envs = expected_students if lab_mode == "individual" else max(1, (expected_students + group_size - 1) // group_size)

    if host and host.total_memory_bytes > 0:
        req_total_mem_bytes = concurrent_envs * total_mem_mb * 1024 * 1024
        if req_total_mem_bytes > host.effective_memory_budget:
            warnings.append(
                f"تنبيه سعة: تشغيل {concurrent_envs} بيئة متزامنة يتطلب {round(req_total_mem_bytes / (1024**3), 2)} GB RAM "
                f"بينما الميزانية المتاحة {round(host.effective_memory_budget / (1024**3), 2)} GB — سيعتمد التشغيل على طابور الانتظار."
            )
        req_containers = concurrent_envs * len(components)
        if req_containers > host.max_containers_limit:
            warnings.append(
                f"تنبيه حاويات: التشغيل المتزامن الكامل يحتاج {req_containers} حاوية (الحد الأقصى للخادم {host.max_containers_limit})."
            )

    status = LabSpecification.ValidationStatus.INVALID if errors else LabSpecification.ValidationStatus.VALID
    return status, errors, warnings
