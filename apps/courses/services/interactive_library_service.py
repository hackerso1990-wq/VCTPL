"""
خدمات مكتبة المحتوى التفاعلي والمجسمات والرسوم + محرك الاقتراحات السياقي.
- يفصل المحاكاة التعليمية داخل المتصفح عن مختبرات Docker التشغيلية.
- يقتصر العرض والاقتراح على العناصر المعتمدة (approved) فقط.
"""
from typing import Any, Dict, List
from django.db import transaction
from django.db.models import Q

from apps.authentication.models import AuditLog, User
from apps.courses.models import InteractiveContentCategory, InteractiveContentItem


DEFAULT_CATEGORIES = [
    {"slug": "networks-protocols", "name": "الشبكات والبروتوكولات", "icon": "Network", "description": "مخططات ومحاكاة بروتوكولات TCP/IP وARP وDNS وHTTP"},
    {"slug": "web-security", "name": "أمن تطبيقات الويب", "icon": "Globe", "description": "ثغرات SQLi وXSS وJWT وآليات الحماية"},
    {"slug": "operating-systems", "name": "أنظمة التشغيل", "icon": "Terminal", "description": "إدارة أنظمة Linux وWindows وصلاحيات النواة"},
    {"slug": "soc-forensics", "name": "الدفاع وSOC والتحليل الجنائي", "icon": "Shield", "description": "تحليل الحزم، جدران الحماية، الاستجابة للحوادث"},
    {"slug": "cryptography", "name": "التشفير وأمن المعلومات", "icon": "Lock", "description": "التشفير المتماثل وغير المتماثل والتوقيع الرقمي"},
]

DEFAULT_ITEMS = [
    {
        "slug": "arp-spoofing-flow",
        "title": "محاكاة هجوم انتحال عنوان ARP (ARP Spoofing)",
        "description": "محاكاة تفاعلية توضح تبادل رسائل ARP وتسميم جدول ARP بين الضحية والبوابة والمهاجم.",
        "content_type": InteractiveContentItem.ContentType.SIMULATION,
        "category_slug": "networks-protocols",
        "topic": "ARP Spoofing",
        "concepts": ["ARP Cache Poisoning", "MITM", "MAC Address", "LAN"],
        "learning_objectives": ["فهم آلية عمل بروتوكول ARP", "تتبع تغير جدول ARP عند الانتحال", "اكتشاف مؤشرات الهجوم"],
        "level": "intermediate",
        "skills": ["تحليل الشبكات", "كشف الهجمات الداخلية"],
        "keywords": ["arp", "spoofing", "mitm", "mac", "gateway", "شبكات", "انتحال"],
        "technologies": ["ARP", "Ethernet", "Wireshark"],
        "render_mode": InteractiveContentItem.RenderMode.STEP_SIMULATOR,
        "component_key": "arp-spoof-sim",
        "payload": {
            "steps": [
                {"step": 1, "title": "الحالة الطبيعية للشبكة", "detail": "الضحية (192.168.1.10) تعرف عنوان MAC الحقيقي للبوابة (192.168.1.1 -> AA:AA).", "packet": "ARP Table: 192.168.1.1 => AA:AA:AA:01"},
                {"step": 2, "title": "إرسال رد ARP مزور للضحية", "detail": "يرسل المهاجم حزمة ARP Reply غير مطلوبة تدّعي أن البوابة 192.168.1.1 تملك عنوان MAC الخاص بالمهاجم (EE:EE).", "packet": "ARP Reply: 192.168.1.1 is-at EE:EE:EE:99 -> Victim"},
                {"step": 3, "title": "إرسال رد ARP مزور للبوابة", "detail": "يخبر المهاجم البوابة أن الضحية 192.168.1.10 موجودة عند عنوان MAC الخاص به (EE:EE).", "packet": "ARP Reply: 192.168.1.10 is-at EE:EE:EE:99 -> Gateway"},
                {"step": 4, "title": "اعتراض حركة المرور (MITM)", "detail": "تمر جميع حزم الضحية والبوابة عبر جهاز المهاجم مع تفعيل ip_forward.", "packet": "Victim -> [Attacker EE:EE] -> Gateway"},
            ]
        },
    },
    {
        "slug": "arp-topology-diagram",
        "title": "مخطط العلاقة بين الضحية والبوابة والمهاجم في ARP",
        "description": "مخطط شبكي يوضح مسار الحزم قبل وبعد تسميم جدول ARP.",
        "content_type": InteractiveContentItem.ContentType.DIAGRAM,
        "category_slug": "networks-protocols",
        "topic": "ARP Spoofing",
        "concepts": ["Layer 2", "ARP", "MITM"],
        "learning_objectives": ["تمييز مسار الحزم الطبيعي عن مسار الاعتراض"],
        "level": "beginner",
        "skills": ["قراءة مخططات الشبكة"],
        "keywords": ["arp", "spoofing", "diagram", "network", "مخطط", "شبكة"],
        "technologies": ["ARP", "Layer 2"],
        "render_mode": InteractiveContentItem.RenderMode.SVG_DIAGRAM,
        "component_key": "arp-diagram",
        "payload": {
            "nodes": ["الضحية (Victim)", "المهاجم (MITM)", "البوابة (Gateway)"],
            "edges": ["Victim -> Attacker (Spoofed ARP)", "Attacker -> Gateway (Forwarded)"],
        },
    },
    {
        "slug": "osi-3d-layers-model",
        "title": "مجسم ثلاثي الأبعاد لطبقات نموذج OSI والشبكات",
        "description": "عرض تفاعلي ثلاثي الأبعاد يوضح تغليف البيانات عبر طبقات OSI السبع.",
        "content_type": InteractiveContentItem.ContentType.MODEL_3D,
        "category_slug": "networks-protocols",
        "topic": "OSI & TCP/IP",
        "concepts": ["Encapsulation", "OSI Model", "TCP/IP"],
        "learning_objectives": ["تتبع تغليف الحزم عبر الطبقات"],
        "level": "beginner",
        "skills": ["أساسيات الشبكات"],
        "keywords": ["osi", "tcp", "3d", "layers", "arp", "مجسم", "طبقات"],
        "technologies": ["TCP/IP", "OSI"],
        "render_mode": InteractiveContentItem.RenderMode.CANVAS_3D,
        "component_key": "osi-3d-layers",
        "payload": {
            "layers": ["Application", "Presentation", "Session", "Transport", "Network", "Data Link (ARP/MAC)", "Physical"]
        },
    },
    {
        "slug": "sim-dns-flow",
        "title": "محاكاة رحلة استعلام DNS وحمايتها",
        "description": "محاكاة تفاعلية لعملية ترجمة أسماء النطاقات من المتصفح إلى الخادم الجذري مع خيار الذاكرة المخبأة.",
        "content_type": InteractiveContentItem.ContentType.SIMULATION,
        "category_slug": "networks-protocols",
        "topic": "DNS Resolution",
        "concepts": ["Recursive Resolver", "Root Server", "TTL", "DNS Spoofing"],
        "learning_objectives": ["تتبع مسار استعلام DNS", "فهم دور TTL والذاكرة المخبأة"],
        "level": "beginner",
        "skills": ["تحليل DNS"],
        "keywords": ["dns", "resolver", "domain", "نطاق", "محاكاة"],
        "technologies": ["DNS", "UDP/53"],
        "render_mode": InteractiveContentItem.RenderMode.NATIVE_COMPONENT,
        "component_key": "sim-dns-flow",
        "payload": {},
    },
    {
        "slug": "sim-tcp-http",
        "title": "محاكاة المصافحة الثلاثية TCP وبروتوكول HTTP",
        "description": "محاكاة خطوة بخطوة لتأسيس اتصال SYN / SYN-ACK / ACK وتبادل طلبات HTTP.",
        "content_type": InteractiveContentItem.ContentType.ANIMATION,
        "category_slug": "networks-protocols",
        "topic": "TCP Handshake & HTTP",
        "concepts": ["SYN", "SYN-ACK", "ACK", "HTTP GET"],
        "learning_objectives": ["فهم تأسيس اتصال TCP", "تمييز حالات المآخذ"],
        "level": "beginner",
        "skills": ["تحليل الحزم", "بروتوكولات الويب"],
        "keywords": ["tcp", "http", "handshake", "syn", "ack", "مصافحة"],
        "technologies": ["TCP", "HTTP"],
        "render_mode": InteractiveContentItem.RenderMode.NATIVE_COMPONENT,
        "component_key": "sim-tcp-http",
        "payload": {},
    },
    {
        "slug": "sqli-attack-diagram",
        "title": "مخطط آلية حقن قواعد البيانات SQL Injection",
        "description": "رسم توضيحي يقارن بين الاستعلام الآمن (Prepared Statements) والاستعلام المصاب بالحقن.",
        "content_type": InteractiveContentItem.ContentType.DIAGRAM,
        "category_slug": "web-security",
        "topic": "SQL Injection",
        "concepts": ["SQLi", "Prepared Statements", "Input Sanitization"],
        "learning_objectives": ["تحديد سبب ثغرة حقن SQL", "تطبيق الاستعلامات المعلمة"],
        "level": "intermediate",
        "skills": ["أمن الويب", "فحص الكود"],
        "keywords": ["sql", "sqli", "injection", "web", "database", "حقن", "ويب"],
        "technologies": ["SQL", "HTTP", "PostgreSQL"],
        "render_mode": InteractiveContentItem.RenderMode.STEP_SIMULATOR,
        "component_key": "sqli-sim",
        "payload": {
            "steps": [
                {"step": 1, "title": "إدخال المستخدم غير المفحوص", "detail": "يمرر المهاجم القيمة: ' OR '1'='1 في حقل اسم المستخدم.", "packet": "POST /login {user: \"' OR '1'='1\"}"},
                {"step": 2, "title": "دمج النص مباشرة في الاستعلام", "detail": "يصبح الاستعلام: SELECT * FROM users WHERE username='' OR '1'='1'", "packet": "Query returns first admin row"},
                {"step": 3, "title": "الحماية بالاستعلامات المعلمة", "detail": "استخدام Parameterized Queries يفصل البيانات عن بنية الأمر البرمجي.", "packet": "SELECT * FROM users WHERE username = %s"},
            ]
        },
    },
    {
        "slug": "linux-priv-esc-activity",
        "title": "نشاط تفاعلي: فحص صلاحيات SUID ورفع الصلاحيات في Linux",
        "description": "نشاط تحليلي لاكتشاف الملفات الحساسة ذات بت SUID وتقييم أثرها الأمني.",
        "content_type": InteractiveContentItem.ContentType.INTERACTIVE_ACTIVITY,
        "category_slug": "operating-systems",
        "topic": "Linux Privilege Escalation",
        "concepts": ["SUID", "sudo -l", "Least Privilege"],
        "learning_objectives": ["تحديد مخاطر SUID", "تطبيق مبدأ أقل الصلاحيات"],
        "level": "intermediate",
        "skills": ["أمن Linux", "تدقيق الصلاحيات"],
        "keywords": ["linux", "suid", "sudo", "privilege", "escalation", "لينكس", "صلاحيات"],
        "technologies": ["Linux", "Bash"],
        "render_mode": InteractiveContentItem.RenderMode.STEP_SIMULATOR,
        "component_key": "linux-suid-activity",
        "payload": {
            "steps": [
                {"step": 1, "title": "البحث عن ملفات SUID", "detail": "تنفيذ: find / -perm -4000 2>/dev/null لاكتشاف الثنائيات المرتفعة الصلاحية.", "packet": "-rwsr-xr-x 1 root root /usr/bin/vim.basic"},
                {"step": 2, "title": "تحليل الخطورة", "detail": "بعض الثنائيات تسمح بتشغيل أوامر shell بصلاحية المالك (root).", "packet": "Risk: High — Remove SUID bit via chmod u-s"},
            ]
        },
    },
]


def ensure_default_library_items():
    """بذر التصنيفات والعناصر الافتراضية المعتمدة للمكتبة المركزية بشكل آمن ومتكرر (Idempotent)."""
    if InteractiveContentItem.objects.exists():
        return

    with transaction.atomic():
        cat_map = {}
        for c in DEFAULT_CATEGORIES:
            cat, _ = InteractiveContentCategory.objects.get_or_create(
                slug=c["slug"],
                defaults={
                    "name": c["name"],
                    "icon": c["icon"],
                    "description": c["description"],
                },
            )
            cat_map[c["slug"]] = cat

        for item in DEFAULT_ITEMS:
            InteractiveContentItem.objects.get_or_create(
                slug=item["slug"],
                defaults={
                    "title": item["title"],
                    "description": item["description"],
                    "content_type": item["content_type"],
                    "category": cat_map.get(item["category_slug"]),
                    "topic": item["topic"],
                    "concepts": item["concepts"],
                    "learning_objectives": item["learning_objectives"],
                    "level": item["level"],
                    "skills": item["skills"],
                    "keywords": item["keywords"],
                    "technologies": item["technologies"],
                    "render_mode": item["render_mode"],
                    "component_key": item["component_key"],
                    "payload": item["payload"],
                    "approval_status": InteractiveContentItem.ApprovalStatus.APPROVED,
                },
            )


def serialize_library_item(item: InteractiveContentItem) -> Dict[str, Any]:
    return {
        "id": str(item.id),
        "slug": item.slug,
        "title": item.title,
        "description": item.description,
        "content_type": item.content_type,
        "category": {
            "id": str(item.category.id),
            "slug": item.category.slug,
            "name": item.category.name,
        } if item.category_id else None,
        "topic": item.topic,
        "concepts": item.concepts or [],
        "learning_objectives": item.learning_objectives or [],
        "level": item.level,
        "skills": item.skills or [],
        "keywords": item.keywords or [],
        "technologies": item.technologies or [],
        "language": item.language,
        "runtime_requirements": item.runtime_requirements,
        "render_mode": item.render_mode,
        "component_key": item.component_key,
        "media_url": item.media_url,
        "payload": item.payload or {},
        "version": item.version,
        "approval_status": item.approval_status,
        "source_attribution": item.source_attribution,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


def search_library_items(
    *,
    query: str = "",
    content_type: str = "",
    category_slug: str = "",
    level: str = "",
    include_unapproved: bool = False,
) -> List[Dict[str, Any]]:
    ensure_default_library_items()
    qs = InteractiveContentItem.objects.select_related("category").all()
    if not include_unapproved:
        qs = qs.filter(approval_status=InteractiveContentItem.ApprovalStatus.APPROVED)
    if content_type:
        qs = qs.filter(content_type=content_type)
    if category_slug:
        qs = qs.filter(category__slug=category_slug)
    if level:
        qs = qs.filter(level=level)
    if query:
        q = query.strip()
        qs = qs.filter(
            Q(title__icontains=q)
            | Q(description__icontains=q)
            | Q(topic__icontains=q)
        )
    return [serialize_library_item(i) for i in qs.order_by("title")]


def recommend_items_for_lesson(
    *,
    title: str = "",
    description: str = "",
    topic: str = "",
    objectives: Optional[List[str]] = None,
    skills: Optional[List[str]] = None,
    keywords: Optional[List[str]] = None,
    level: str = "",
    limit: int = 8,
) -> List[Dict[str, Any]]:
    """
    محرك اقتراحات حتمي مبني على التوافق التعليمي وبيانات التصنيف (دون ذكاء اصطناعي خارجي).
    يعيد العناصر المعتمدة فقط مرتبة حسب درجة التطابق مع أسباب الاقتراح.
    """
    ensure_default_library_items()
    tokens_text = " ".join([
        title or "",
        description or "",
        topic or "",
        " ".join(objectives or []),
        " ".join(skills or []),
        " ".join(keywords or []),
    ]).lower()
    tokens = {t.strip(".,،؛:()[]{}\"'") for t in tokens_text.split() if len(t.strip(".,،؛:()[]{}\"'")) >= 2}

    items = InteractiveContentItem.objects.select_related("category").filter(
        approval_status=InteractiveContentItem.ApprovalStatus.APPROVED
    )
    scored: List[tuple] = []
    for item in items:
        score = 0
        reasons: List[str] = []

        if topic and item.topic and (topic.lower() in item.topic.lower() or item.topic.lower() in topic.lower()):
            score += 40
            reasons.append(f"تطابق الموضوع: {item.topic}")

        if level and item.level == level:
            score += 10
            reasons.append("توافق المستوى التعليمي")

        item_keywords = {str(k).lower() for k in (item.keywords or [])}
        item_concepts = {str(c).lower() for c in (item.concepts or [])}
        item_techs = {str(t).lower() for t in (item.technologies or [])}
        item_skills = {str(s).lower() for s in (item.skills or [])}

        kw_hits = [k for k in item_keywords if k in tokens_text or k in tokens]
        if kw_hits:
            score += 15 * len(kw_hits)
            reasons.append(f"كلمات مفتاحية متطابقة: {', '.join(kw_hits[:3])}")

        concept_hits = [c for c in item_concepts if c in tokens_text]
        if concept_hits:
            score += 12 * len(concept_hits)
            reasons.append(f"مفاهيم مرتبطة: {', '.join(concept_hits[:2])}")

        tech_hits = [t for t in item_techs if t in tokens_text]
        if tech_hits:
            score += 10 * len(tech_hits)
            reasons.append(f"تقنيات متطابقة: {', '.join(tech_hits[:2])}")

        skill_hits = [s for s in item_skills if s in tokens_text]
        if skill_hits:
            score += 8 * len(skill_hits)

        title_words = {w.lower() for w in item.title.split() if len(w) >= 3}
        title_overlap = tokens & title_words
        if title_overlap:
            score += 6 * len(title_overlap)

        if score > 0:
            data = serialize_library_item(item)
            data["match_score"] = score
            data["match_reasons"] = reasons or ["توافق سياقي عام مع بيانات الدرس"]
            scored.append((score, data))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [row[1] for row in scored[:limit]]


def admin_upsert_library_item(
    *,
    item_id: Optional[str] = None,
    payload: Dict[str, Any],
    actor: User,
) -> Dict[str, Any]:
    title = (payload.get("title") or "").strip()
    if not title:
        return {"ok": False, "status_code": 400, "errors": ["اسم العنصر مطلوب."]}

    # منع أي سكربتات خام في payload
    raw_payload = payload.get("payload") or {}
    if isinstance(raw_payload, dict) and any(k in raw_payload for k in ("html", "script", "js")):
        return {"ok": False, "status_code": 400, "errors": ["محتوى JavaScript/HTML غير مسموح به أمنياً في المكتبة."]}

    cat = None
    if payload.get("category_slug"):
        cat = InteractiveContentCategory.objects.filter(slug=payload["category_slug"]).first()

    with transaction.atomic():
        if item_id:
            item = InteractiveContentItem.objects.filter(id=item_id).first()
            if not item:
                return {"ok": False, "status_code": 404, "errors": ["العنصر غير موجود."]}
            item.version += 1
        else:
            slug = (payload.get("slug") or f"item-{InteractiveContentItem.objects.count() + 1}").strip()
            if InteractiveContentItem.objects.filter(slug=slug).exists():
                return {"ok": False, "status_code": 400, "errors": ["المعرف (slug) مستخدم مسبقاً."]}
            item = InteractiveContentItem(slug=slug, created_by=actor)

        item.title = title
        item.description = (payload.get("description") or "").strip()
        item.content_type = payload.get("content_type") or InteractiveContentItem.ContentType.DIAGRAM
        item.category = cat
        item.topic = (payload.get("topic") or "").strip()
        item.concepts = payload.get("concepts") or []
        item.learning_objectives = payload.get("learning_objectives") or []
        item.level = payload.get("level") or "intermediate"
        item.skills = payload.get("skills") or []
        item.keywords = payload.get("keywords") or []
        item.technologies = payload.get("technologies") or []
        item.language = payload.get("language") or "both"
        item.runtime_requirements = payload.get("runtime_requirements") or "متصفح حديث فقط"
        item.render_mode = payload.get("render_mode") or InteractiveContentItem.RenderMode.STEP_SIMULATOR
        item.component_key = (payload.get("component_key") or "").strip()
        item.media_url = (payload.get("media_url") or "").strip()
        item.payload = raw_payload
        item.source_attribution = (payload.get("source_attribution") or "مكتبة VCTPL المركزية").strip()
        if payload.get("approval_status") in dict(InteractiveContentItem.ApprovalStatus.choices):
            item.approval_status = payload["approval_status"]
            if item.approval_status == InteractiveContentItem.ApprovalStatus.APPROVED:
                item.approved_by = actor
        item.save()

        AuditLog.objects.create(
            actor=actor,
            action="INTERACTIVE_LIBRARY_ITEM_SAVED",
            entity_type="InteractiveContentItem",
            entity_id=str(item.id),
            outcome="SUCCESS",
            metadata={"slug": item.slug, "version": item.version, "status": item.approval_status},
        )

    return {"ok": True, "item": serialize_library_item(item), "errors": []}
