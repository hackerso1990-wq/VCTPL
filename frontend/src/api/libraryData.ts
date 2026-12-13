import {
  LibraryItem,
  SecurityDomain,
  LibraryContentType,
  ContentProposal,
  Exam,
  Exercise,
  CourseUnit,
  Course,
} from '../types';

export const SECURITY_DOMAINS: {
  key: SecurityDomain;
  label: string;
  description: string;
  iconName: string;
}[] = [
  {
    key: 'network',
    label: 'أمن الشبكات',
    description: 'بروتوكولات التوجيه، جدران الحماية، فحص المنافذ، وتحليل الحزم.',
    iconName: 'Network',
  },
  {
    key: 'web',
    label: 'أمن تطبيقات الويب',
    description: 'ثغرات OWASP Top 10، حقن SQL، XSS، وحماية واجهات البرمجة.',
    iconName: 'Globe',
  },
  {
    key: 'linux',
    label: 'Linux وأمن الأنظمة',
    description: 'إدارة الصلاحيات، تدقيق سجلات الكيرنل، وحماية الخوادم والخدمات.',
    iconName: 'Terminal',
  },
  {
    key: 'forensics',
    label: 'التحقيق الجنائي الرقمي',
    description: 'تحليل الذاكرة الحية، فحص الأدلة الرقمية، وتتبع تسلل المهاجمين.',
    iconName: 'Search',
  },
  {
    key: 'soc',
    label: 'الدفاع السيبراني وSOC',
    description: 'رصد الحوادث الأمنية، إدارة أنظمة SIEM، والاستجابة للاختراق.',
    iconName: 'ShieldAlert',
  },
  {
    key: 'crypto',
    label: 'التشفير وحماية البيانات',
    description: 'خوارزميات التشفير المتناظر وغير المتناظر، الشهادات الرقمية، والتجزئة.',
    iconName: 'Key',
  },
];

export const CONTENT_TYPES: {
  key: LibraryContentType;
  label: string;
  description: string;
  iconName: string;
}[] = [
  {
    key: 'lesson',
    label: 'دروس تفاعلية',
    description: 'شروحات بصرية تفاعلية للمفاهيم الأمنية العميقة.',
    iconName: 'BookOpen',
  },
  {
    key: 'simulation',
    label: 'محاكاة داخل المتصفح',
    description: 'بيئة تدريب محاكاة خفيفة لا تتطلب حاويات Docker.',
    iconName: 'Cpu',
  },
  {
    key: 'lab',
    label: 'لابات عملية (Docker)',
    description: 'بيئات حية معزولة بأجهزة طرفية وشبكات حقيقية.',
    iconName: 'Server',
  },
  {
    key: 'exercise',
    label: 'تمارين تطبيقية',
    description: 'تحديات مهارية مركزة لتثبيت المعارف والخطوات.',
    iconName: 'FileCode',
  },
  {
    key: 'quiz',
    label: 'اختبارات وتقييمات',
    description: 'نماذج تقييم لقياس الفهم النظري والتطبيقي.',
    iconName: 'CheckSquare',
  },
];

// Base items for the Central Library
export const INITIAL_LIBRARY_ITEMS: LibraryItem[] = [
  // 1. Hands-on Docker Lab from CSEC101
  {
    id: 'lab-sql-injection',
    title: 'سيناريو استخراج قواعد البيانات غير المصرح بها (SQL Injection)',
    description:
      'تطبيق عملي على اكتشاف ثغرات حقن قواعد البيانات SQL واستغلالها واستخراج الجداول والبيانات الحساسة ثم معالجة الكود وتأمينه.',
    domain: 'web',
    content_type: 'lab',
    difficulty: 'intermediate',
    educational_objectives: [
      'فهم مبادئ بناء استعلامات SQL الديناميكية ومخاطرها.',
      'تنفيذ هجمات UNION-based وError-based في بيئة معزولة.',
      'تطبيق استعلامات Prepared Statements في خادم الويب لحماية قاعدة البيانات.',
    ],
    prerequisites: ['أساسيات لغة SQL', 'أساسيات بروتوكول HTTP'],
    estimated_duration_minutes: 60,
    access_status: 'enrolled_only',
    is_playable_in_browser: false,
    requires_docker: true,
    docker_assignment_id: '0fb8a569-bb60-4d99-9ed0-2599a97ee4d2',
    published_at: '2026-10-20T10:00:00Z',
    course_code: 'CSEC101',
  },

  // 2. Hands-on Docker Lab from CSEC201
  {
    id: 'lab-web-recon',
    title: 'سيناريو فحص واختراق خوادم الويب وتأمينها (Web Server Penetration Testing)',
    description:
      'مختبر متقدم يتضمن طرفية Kali/Pentest للقيام بعمليات الاستطلاع، وفحص المنافذ والخدمات، واكتشاف الثغرات وتطبيق خطوات التعطيل الدفاعية.',
    domain: 'web',
    content_type: 'lab',
    difficulty: 'advanced',
    educational_objectives: [
      'استخدام أداة Nmap لفحص المنافذ والخدمات المشغلة على الخادم المستهدف.',
      'تحليل ترويسات أمان HTTP واكتشاف المجلدات المكشوفة.',
      'تطبيق قواعد الجدار الناري iptables لتقييد الوصول.',
    ],
    prerequisites: ['أساسيات شبكات الحاسب', 'سطر أوامر Linux'],
    estimated_duration_minutes: 90,
    access_status: 'enrolled_only',
    is_playable_in_browser: false,
    requires_docker: true,
    docker_assignment_id: '1599d5b8-9b0d-4d01-8ebc-f79787d85c56',
    published_at: '2026-10-22T12:00:00Z',
    course_code: 'CSEC201',
  },

  // 3. In-Browser Simulation: DNS Resolution Flow
  {
    id: 'sim-dns-flow',
    title: 'محاكاة تفاعلية: تدفق استعلامات نظام أسماء النطاقات (DNS Resolution Flow)',
    description:
      'محاكاة مرئية تعمل مباشرة في المتصفح توضح بالتفصيل كيف يتم حل أسماء النطاقات خطوة بخطوة من العميل إلى الخوادم الجذرية وخوادم TLD والخادم الموثوق مع إيضاح آلية الكاش.',
    domain: 'network',
    content_type: 'simulation',
    difficulty: 'beginner',
    educational_objectives: [
      'فهم الفرق بين الاستعلام المتكرر (Recursive) والاستعلام التكراري (Iterative).',
      'تتبع حزم DNS ورؤية محتويات كل طلب واستجابة.',
      'استيعاب دور الذاكرة المؤقتة (DNS Cache) ومخاطر تسميم الكاش (DNS Spoofing).',
    ],
    prerequisites: ['مفاهيم عناوين IP', 'أساسيات عمل المتصفح'],
    estimated_duration_minutes: 25,
    access_status: 'public',
    is_playable_in_browser: true,
    requires_docker: false,
    published_at: '2026-10-24T08:00:00Z',
  },

  // 4. In-Browser Simulation: TCP Handshake & HTTP Request
  {
    id: 'sim-tcp-http',
    title: 'محاكاة تفاعلية: مصافحة TCP الثلاثية ورحلة طلب HTTP (TCP 3-Way Handshake & HTTP)',
    description:
      'محاكاة خطوة بخطوة لمصافحة SYN، SYN-ACK، ACK، متبوعة بتبادل بيانات طلب HTTP GET وتحليل حقول الترويسات والاستجابة برمز 200 OK.',
    domain: 'network',
    content_type: 'simulation',
    difficulty: 'beginner',
    educational_objectives: [
      'تتبع انتقال الحزم وأرقام التسلسل (Sequence Numbers) وحقول التأكيد (ACK Numbers).',
      'فهم حالة المقابس (Sockets) أثناء فتح الاتصال وإغلاقه (ESTABLISHED, FIN-WAIT).',
      'الربط العملي بين طبقة النقل (Transport) وطبقة التطبيق (Application).',
    ],
    prerequisites: ['نموذج OSI وطبقات TCP/IP'],
    estimated_duration_minutes: 30,
    access_status: 'public',
    is_playable_in_browser: true,
    requires_docker: false,
    published_at: '2026-10-24T09:30:00Z',
  },

  // 5. Interactive Lesson: Linux Permissions & Privilege Escalation Concepts
  {
    id: 'lesson-linux-privs',
    title: 'درس تفاعلي: هيكلية الصلاحيات في Linux وسبل تصعيد الامتيازات (Privilege Escalation)',
    description:
      'شرح بصري وتفاعلي لمفاهيم ملفات SUID/SGID، وصلاحيات Sudoers، واستغلال الثغرات التكوينية لتصعيد صلاحيات المستخدم العادي إلى Root.',
    domain: 'linux',
    content_type: 'lesson',
    difficulty: 'intermediate',
    educational_objectives: [
      'فهم أذونات الملفات rwx والبتات الخاصة SUID/SGID.',
      'التعرف على أخطاء تكوين ملف /etc/sudoers وكيفية فحصها بأمان.',
      'تعلم أفضل الممارسات لسد ثغرات التصعيد الداخلي.',
    ],
    prerequisites: ['أوامر Linux الأساسية (ls, chmod, chown)'],
    estimated_duration_minutes: 40,
    access_status: 'public',
    is_playable_in_browser: true,
    requires_docker: false,
    published_at: '2026-10-23T14:00:00Z',
  },

  // 6. Practical Exercise: Packet Analysis & ARP Spoofing
  {
    id: 'exercise-arp-spoof',
    title: 'تمرين تطبيقي: تحليل حزم ARP وهجمات رجل في المنتصف (ARP Spoofing & MITM)',
    description:
      'تمرين موجه يركز على فحص سجلات Wireshark/pcap واستخراج الأدلة الرقمية لعمليات تزييف عناوين MAC وتسميم جدول ARP.',
    domain: 'forensics',
    content_type: 'exercise',
    difficulty: 'intermediate',
    educational_objectives: [
      'تمييز حزم ARP Gratuitous غير المصرح بها داخل الشبكة المحلية.',
      'استنتاج عنوان IP وعنوان MAC للمهاجم والضحية.',
      'تطبيق حلول Dynamic ARP Inspection (DAI) لمنع الهجوم.',
    ],
    prerequisites: ['فهم بروتوكول ARP وعناوين MAC'],
    estimated_duration_minutes: 45,
    access_status: 'login_required',
    is_playable_in_browser: true,
    requires_docker: false,
    published_at: '2026-10-21T11:00:00Z',
  },

  // 7. Quiz: Web & Network Security Core Concepts
  {
    id: 'quiz-csec-fundamentals',
    title: 'تقييم مفاهيمي: أساسيات أمن الشبكات والدفاع السيبراني',
    description:
      'اختبار قياسي يغطي بروتوكولات الأمان، فحص الثغرات، ومفاهيم التشفير المعتمدة في الإطار الأكاديمي.',
    domain: 'soc',
    content_type: 'quiz',
    difficulty: 'beginner',
    educational_objectives: [
      'قياس الاستيعاب النظري لمعايير CIA Triad.',
      'التحقق من فهم مفاهيم الجدران النارية وأنظمة IDS/IPS.',
    ],
    prerequisites: ['مقرر أمن الشبكات التأسيسي'],
    estimated_duration_minutes: 20,
    access_status: 'login_required',
    is_playable_in_browser: true,
    requires_docker: false,
    published_at: '2026-10-22T16:00:00Z',
  },
];

// Sample Course Modules & Units
export const SAMPLE_COURSE_UNITS: Record<string, CourseUnit[]> = {
  CSEC101: [
    {
      id: 'unit-1',
      unit_number: 1,
      title: 'الوحدة الأولى: البنية التحتية لتطبيقات الويب ونموذج العميل/الخادم',
      description: 'مراجعة بروتوكول HTTP/HTTPS، وهيكلية الطلب والاستجابة، وطبقات البيانات.',
      topics: [
        {
          id: 'topic-1-1',
          topic_number: 1,
          title: 'أساسيات بروتوكول HTTP ورؤوس التحكم (Headers)',
          type: 'lecture',
          duration_minutes: 45,
          is_completed: true,
        },
        {
          id: 'topic-1-2',
          topic_number: 2,
          title: 'محاكاة رحلة طلب الويب ومصافحة TCP التفاعلية',
          type: 'lab',
          duration_minutes: 30,
          is_completed: true,
          linked_item_id: 'sim-tcp-http',
        },
      ],
    },
    {
      id: 'unit-2',
      unit_number: 2,
      title: 'الوحدة الثانية: ثغرات حقن قواعد البيانات (SQL Injection)',
      description: 'تحليل بنية الاستعلامات غير الآمنة وطرق التحقق من المدخلات واستخدام المعاملات المجهزة.',
      topics: [
        {
          id: 'topic-2-1',
          topic_number: 3,
          title: 'مفاهيم هجمات SQL Injection الكلاسيكية والعمياء',
          type: 'lecture',
          duration_minutes: 50,
          is_completed: true,
        },
        {
          id: 'topic-2-2',
          topic_number: 4,
          title: 'مختبر تطبيقي عملي: استخراج البيانات وتأمين الخادم (Docker)',
          type: 'lab',
          duration_minutes: 60,
          is_completed: false,
          linked_item_id: 'lab-sql-injection',
        },
      ],
    },
  ],
  CSEC201: [
    {
      id: 'unit-201-1',
      unit_number: 1,
      title: 'الوحدة الأولى: منهجيات فحص الشبكات واستطلاع الأنظمة',
      description: 'استخدام أدوات Nmap وNetcat لفحص المنافذ والخدمات المشغلة ورسم طوبولوجيا الهدف.',
      topics: [
        {
          id: 'topic-201-1',
          topic_number: 1,
          title: 'منهجيات الفحص النشط والسلبي (Active vs Passive Recon)',
          type: 'lecture',
          duration_minutes: 40,
          is_completed: true,
        },
        {
          id: 'topic-201-2',
          topic_number: 2,
          title: 'مختبر تطبيقي عملي: فحص واختراق خوادم الويب وتأمينها (Docker)',
          type: 'lab',
          duration_minutes: 90,
          is_completed: false,
          linked_item_id: 'lab-web-recon',
        },
      ],
    },
    {
      id: 'unit-201-2',
      unit_number: 2,
      title: 'الوحدة الثانية: تحليل حركة الحزم وكشف هجمات الاستغلال',
      description: 'اعتراض وتحليل الحزم الشبكية ومتابعة مسارات الاتصال واكتشاف الترويسات المزورة.',
      topics: [
        {
          id: 'topic-201-3',
          topic_number: 3,
          title: 'استخدام أداة Wireshark لتشريح حزم TCP/IP',
          type: 'lecture',
          duration_minutes: 45,
          is_completed: false,
        },
        {
          id: 'topic-201-4',
          topic_number: 4,
          title: 'محاكاة تفاعلية: تدفق حزم DNS ومصافحة TCP في المتصفح',
          type: 'lab',
          duration_minutes: 35,
          is_completed: false,
          linked_item_id: 'sim-dns-flow',
        },
      ],
    },
  ],
  CSEC301: [
    {
      id: 'unit-301-1',
      unit_number: 1,
      title: 'الوحدة الأولى: أساسيات التحقيق الرقمي وحفظ سلسلة الحيازة',
      description: 'المعايير القانونية والتقنية لتحريز الأدلة الرقمية وأخذ النسخ المطابقة (Bit-stream Image).',
      topics: [
        {
          id: 'topic-301-1',
          topic_number: 1,
          title: 'سلسلة الحيازة وإجراءات الاستجابة للحوادث وفق معايير NIST',
          type: 'lecture',
          duration_minutes: 50,
          is_completed: true,
        },
        {
          id: 'topic-301-2',
          topic_number: 2,
          title: 'فحص تجزئة الأدلة (Hashing MD5/SHA256) والتحقق من النزاهة',
          type: 'exercise',
          duration_minutes: 30,
          is_completed: false,
        },
      ],
    },
    {
      id: 'unit-301-2',
      unit_number: 2,
      title: 'الوحدة الثانية: تحليل الذاكرة الحية (RAM Forensics) وكشف البرمجيات الخبيثة',
      description: 'استخراج العمليات المخفية واتصالات الشبكة المحقونة باستخدام Volatility Framework.',
      topics: [
        {
          id: 'topic-301-3',
          topic_number: 3,
          title: 'درس تفاعلي: تحليل الذاكرة الحية باستخدام Volatility 3',
          type: 'lab',
          duration_minutes: 75,
          is_completed: false,
          linked_item_id: 'lesson-memory-forensics',
        },
      ],
    },
  ],
  'SELF-LINUX': [
    {
      id: 'unit-sl-1',
      unit_number: 1,
      title: 'الوحدة الأولى: احتراف سطر أوامر Linux وإدارة صلاحيات النظام',
      description: 'التحكم بالملفات الحساسة، مستخدمي النظام، وملفات Sudoers وضبط تصاريح SUID.',
      topics: [
        {
          id: 'topic-sl-1',
          topic_number: 1,
          title: 'هيكلية نظام ملفات Linux وصلاحيات المستخدمين المتقدمة (DAC & SUID)',
          type: 'lecture',
          duration_minutes: 40,
          is_completed: true,
        },
        {
          id: 'topic-sl-2',
          topic_number: 2,
          title: 'تمرين عملي: فحص وتصعيد الصلاحيات الناتجة عن أخطاء التكوين',
          type: 'exercise',
          duration_minutes: 45,
          is_completed: false,
        },
      ],
    },
    {
      id: 'unit-sl-2',
      unit_number: 2,
      title: 'الوحدة الثانية: تصليد الخوادم السحابية وإعداد جدران الحماية iptables',
      description: 'تأمين خدمة SSH، ضبط قواعد جدار الناري لمنع هجمات الاستطلاع، وإدارة سجلات النواة.',
      topics: [
        {
          id: 'topic-sl-3',
          topic_number: 3,
          title: 'تمرين عملي: كتابة قواعد iptables للحد من معدل الاتصالات (Rate Limiting)',
          type: 'lab',
          duration_minutes: 40,
          is_completed: false,
        },
      ],
    },
  ],
  'SELF-NETDEF': [
    {
      id: 'unit-snd-1',
      unit_number: 1,
      title: 'الوحدة الأولى: تشريح حزمة بروتوكولات TCP/IP ورصد الاختراقات',
      description: 'فهم دورة حياة الحزم والترويسات وحالات الاتصال، واكتشاف محاولات التسلل.',
      topics: [
        {
          id: 'topic-snd-1',
          topic_number: 1,
          title: 'تشريح طبقات TCP/IP ومراقبة الأرقام التسلسلية والإقرارات',
          type: 'lecture',
          duration_minutes: 45,
          is_completed: true,
        },
        {
          id: 'topic-snd-2',
          topic_number: 2,
          title: 'محاكاة بصرية لمصافحة TCP الثلاثية وهجمات SYN Flood',
          type: 'lab',
          duration_minutes: 30,
          is_completed: true,
          linked_item_id: 'sim-tcp-http',
        },
      ],
    },
  ],
  'SELF-CRYPTO': [
    {
      id: 'unit-sc-1',
      unit_number: 1,
      title: 'الوحدة الأولى: خوارزميات التشفير المتناظر وغير المتناظر والبنية PKI',
      description: 'فهم خوارزميات AES وRSA وتوليد وإدارة الشهادات الرقمية X.509 عبر OpenSSL.',
      topics: [
        {
          id: 'topic-sc-1',
          topic_number: 1,
          title: 'المبادئ الرياضية لتشفير البيانات وتبادل المفاتيح Diffie-Hellman',
          type: 'lecture',
          duration_minutes: 50,
          is_completed: false,
        },
        {
          id: 'topic-sc-2',
          topic_number: 2,
          title: 'تطبيق عملي: توليد الشهادات وتأمين خادم ويب باستخدام OpenSSL',
          type: 'lab',
          duration_minutes: 45,
          is_completed: false,
        },
      ],
    },
  ],
};

// ----------------- All Available Courses Directory -----------------
export const AVAILABLE_COURSES: Course[] = [
  {
    id: 'course-csec101',
    code: 'CSEC101',
    title: 'أساسيات أمن تطبيقات الويب وقواعد البيانات',
    enrollment_type: 'university_assigned',
    domain: 'web',
    difficulty: 'intermediate',
    credit_hours: 3,
    duration_weeks: 14,
    department: 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب',
    university: {
      id: '1',
      code: 'YEM-UNIV',
      name: 'الجامعة اليمنية',
    },
    academic_year: '2026-2027',
    term: 'الفصل الأول',
    section_code: 'SEC-A1',
    description:
      'دراسة وتطبيق ثغرات تطبيقات الويب العشر الكبرى (OWASP Top 10)، استغلال ومعالجة ثغرات SQLi وXSS، وتأمين قنوات النقل وإدارة الجلسات في بيئات Docker معزولة.',
    educational_objectives: [
      'استيعاب فلسفة ومنطق ثغرات طبقة الويب العشر الكبرى (OWASP Top 10)',
      'تنفيذ وتوثيق عمليات فحص حقن SQL وتجاوز المصادقة بطرق يدوية وآلية',
      'تطبيق آليات الدفاع في العمق وتطهير المدخلات والمعاملات المجهزة (Parameterized Queries)',
      'فحص وتأمين ترويسات أمان HTTP وجلسات المستخدمين ضد هجمات XSS وCSRF',
    ],
    prerequisites: [
      'مفاهيم بروتوكول HTTP والنموذج المعياري لصفحات الويب',
      'أساسيات لغة SQL واستعلامات قواعد البيانات العلائقية',
      'معرفة مبدئية بلغة PHP أو Python في بيئات الخادم',
    ],
    labs_count: 5,
    units_count: 4,
    banner_gradient: 'from-amber-600/30 via-navy-900 to-navy-950',
  },
  {
    id: 'course-csec201',
    code: 'CSEC201',
    title: 'الأمن السيبراني العملي واختبار الاختراق المتقدم',
    enrollment_type: 'university_assigned',
    domain: 'network',
    difficulty: 'advanced',
    credit_hours: 3,
    duration_weeks: 14,
    department: 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب',
    university: {
      id: '1',
      code: 'YEM-UNIV',
      name: 'الجامعة اليمنية',
    },
    academic_year: '2026-2027',
    term: 'الفصل الأول',
    section_code: 'SEC-B1',
    description:
      'منهجيات فحص واستطلاع الشبكات النشط والسلبي، فحص المنافذ والخدمات بأدوات Nmap وWireshark، فحص ثغرات الخوادم واستغلالها، وصياغة تقارير التقييم الأمني.',
    educational_objectives: [
      'إتقان فحص المنافذ والخدمات ورسم طوبولوجيا الشبكات المستهدفة',
      'التعرف على مؤشرات الثغرات في الخدمات الشبكية الشائعة (FTP, SSH, SMB, HTTP)',
      'تنفيذ سيناريوهات استغلال منضبطة داخل حاويات Docker دون الإضرار بالأنظمة',
      'كتابة تقارير احترافية لتقييم الثغرات موجهة للجهات الأكاديمية والمهنية',
    ],
    prerequisites: [
      'مقرر أساسيات شبكات الحاسب وحزمة بروتوكولات TCP/IP',
      'إتقان التعامل مع سطر أوامر Linux وأدوات الشبكات الأساسية',
    ],
    labs_count: 6,
    units_count: 3,
    banner_gradient: 'from-blue-600/30 via-navy-900 to-navy-950',
  },
  {
    id: 'course-csec301',
    code: 'CSEC301',
    title: 'التحقيق الجنائي الرقمي والاستجابة للحوادث (DFIR)',
    enrollment_type: 'university_assigned',
    domain: 'forensics',
    difficulty: 'advanced',
    credit_hours: 3,
    duration_weeks: 14,
    department: 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب',
    university: {
      id: '1',
      code: 'YEM-UNIV',
      name: 'الجامعة اليمنية',
    },
    academic_year: '2026-2027',
    term: 'الفصل الأول',
    section_code: 'SEC-C1',
    description:
      'منهجيات استخراج وفحص الأدلة الرقمية الجنائية وحفظ سلسلة الحيازة، تحليل الذاكرة الحية (RAM) بأداة Volatility 3، وتتبع مسار المهاجم وإعادة بناء الخط الزمني للحادثة.',
    educational_objectives: [
      'حفظ وتوثيق الأدلة الرقمية وفق معايير سلسلة الحيازة القانونية والتقنية',
      'أخذ وتحليل الصور الجنائية للذاكرة العشوائية RAM وكشف العمليات المحقونة',
      'فحص سجلات أنظمة التشغيل (Windows Event Logs & Linux Syslog) واستخراج الأدلة',
      'إعادة بناء الخط الزمني للهجمة (Timeline Reconstruction) وتحديد نقطة الدخول الأولى',
    ],
    prerequisites: [
      'فهم عميق لبنية أنظمة التشغيل وإدارة الذاكرة الافتراضية',
      'مقرر أمن الشبكات والأنظمة التشغيلية',
    ],
    labs_count: 4,
    units_count: 3,
    banner_gradient: 'from-purple-600/30 via-navy-900 to-navy-950',
  },
  {
    id: 'course-self-linux',
    code: 'SELF-LINUX',
    title: 'إتقان Linux وتصليد الخوادم السحابية للمهندسين',
    enrollment_type: 'self_paced',
    domain: 'linux',
    difficulty: 'beginner',
    credit_hours: 0,
    duration_weeks: 4,
    department: 'مسارات التعلم الذاتي المفتوح • VCTP Academy',
    university: {
      id: 'open',
      code: 'VCTP-OPEN',
      name: 'منصة التدريب المفتوح',
    },
    description:
      'مسار تدريب ذاتي مفتوح يركز على احتراف سطر أوامر Linux، إدارة المستخدمين والمجموعات وصلاحيات Sudoers، إعداد جدران الحماية وتأمين خوادم SSH وNginx وحاويات Docker.',
    educational_objectives: [
      'السيطرة الكاملة على بيئة Bash Scripting وإدارة ملفات النظام الحساسة',
      'إدارة وتدقيق صلاحيات المستخدمين والملفات التنفيذية SUID',
      'تصليد خدمة SSH وتعطيل الدخول بكلمات المرور واستخدام المفاتيح الرقمية',
      'تكوين جدران الحماية iptables لمراقبة وحظر المنافذ غير الضرورية',
    ],
    prerequisites: ['الرغبة في تعلم بيئات المصادر المفتوحة وأمن الأنظمة السحابية'],
    labs_count: 5,
    units_count: 4,
    banner_gradient: 'from-emerald-600/30 via-navy-900 to-navy-950',
  },
  {
    id: 'course-self-netdef',
    code: 'SELF-NETDEF',
    title: 'الدفاع الشبكي المتقدم وتحليل الحزم (Wireshark & Firewalls)',
    enrollment_type: 'self_paced',
    domain: 'network',
    difficulty: 'intermediate',
    credit_hours: 0,
    duration_weeks: 5,
    department: 'مسارات التعلم الذاتي المفتوح • VCTP Academy',
    university: {
      id: 'open',
      code: 'VCTP-OPEN',
      name: 'منصة التدريب المفتوح',
    },
    description:
      'مسار تدريبي ذاتي يغطي تفكيك ترويسات بروتوكولات حزمة TCP/IP، رصد حركة الحزم غير الطبيعية، التصدي لهجمات حجب الخدمة DoS/DDoS، وإعداد جدران الحماية التتبعية.',
    educational_objectives: [
      'قراءة وتفكيك ملفات التقاط الحزم (PCAP) عبر Wireshark وtcpdump',
      'كشف محاولات استطلاع الشبكة وفحص المنافذ غير المصرح بها',
      'استيعاب آليات عمل هجمات الطبقة الثانية (Data Link Layer) وكيفية التصدي لها',
      'بناء قواعد كشف تسلل مخصصة عبر أنظمة Suricata / Snort',
    ],
    prerequisites: ['فهم نموذج OSI المكون من 7 طبقات وحزمة TCP/IP'],
    labs_count: 4,
    units_count: 3,
    banner_gradient: 'from-cyan-600/30 via-navy-900 to-navy-950',
  },
  {
    id: 'course-self-crypto',
    code: 'SELF-CRYPTO',
    title: 'التشفير التطبيقي وحماية البيانات الحساسة والبنية PKI',
    enrollment_type: 'self_paced',
    domain: 'crypto',
    difficulty: 'intermediate',
    credit_hours: 0,
    duration_weeks: 3,
    department: 'مسارات التعلم الذاتي المفتوح • VCTP Academy',
    university: {
      id: 'open',
      code: 'VCTP-OPEN',
      name: 'منصة التدريب المفتوح',
    },
    description:
      'استيعاب المبادئ الرياضية والهندسية لخوارزميات التشفير المتناظر وغير المتناظر (AES, RSA, ECC)، إنشاء وإدارة الشهادات الرقمية X.509، وتطبيق بروتوكولات TLS 1.3.',
    educational_objectives: [
      'المقارنة الدقيقة بين خوارزميات التشفير المتناظر وغير المتناظر ومواضع استخدامها',
      'توليد شهادات رقمية وتكوين البنية التحتية للمفاتيح العامة PKI باستخدام OpenSSL',
      'فحص سلامة الملفات الرقمية والتحقق من بصمات الهاش الرقمي والتوقيعات الإلكترونية',
      'كشف عيوب التشفير القديمة وحماية البيانات أثناء التخزين والنقل',
    ],
    prerequisites: ['أساسيات الرياضيات المتقطعة ومفاهيم الحوسبة'],
    labs_count: 3,
    units_count: 3,
    banner_gradient: 'from-gold-600/30 via-navy-900 to-navy-950',
  },
];

// Sample Academic Exams
export const SAMPLE_EXAMS: Exam[] = [
  {
    id: 'exam-csec101-midterm',
    title: 'الاختبار العملي الفصلي: أمن تطبيقات الويب وقواعد البيانات',
    description:
      'تقييم أكاديمي رسمي يتضمن أسئلة تحليلية وتطبيقية حول اكتشاف ثغرات الويب وحماية الأنظمة.',
    course_code: 'CSEC101',
    course_title: 'أساسيات أمن تطبيقات الويب',
    duration_seconds: 3600, // 60 دقيقة
    available_from: '2026-10-24T08:00:00Z',
    available_until: '2026-10-30T23:59:59Z',
    max_attempts: 1,
    attempts_count: 0,
    max_score: 20,
    passing_score: 12,
    status: 'OPEN',
    questions_count: 15,
  },
  {
    id: 'exam-csec201-quiz1',
    title: 'اختبار قصير (Quiz 1): تقنيات فحص المنافذ وتحليل الترويسات',
    description: 'اختبار تقييمي سريع موجه للتحقق من إتقان مفاهيم فحص الخدمات واستخدام nmap.',
    course_code: 'CSEC201',
    course_title: 'الأمن السيبراني العملي واختبار الاختراق',
    duration_seconds: 1800, // 30 دقيقة
    available_from: '2026-10-26T00:00:00Z',
    available_until: '2026-11-01T23:59:59Z',
    max_attempts: 2,
    attempts_count: 0,
    max_score: 10,
    passing_score: 6,
    status: 'SCHEDULED',
    questions_count: 10,
  },
];

// Sample Exercises
export const SAMPLE_EXERCISES: Exercise[] = [
  {
    id: 'ex-1',
    title: 'تمرين استكشاف ترويسات أمان HTTP (Security Headers Audit)',
    description: 'فحص الترويسات الأساسية مثل CSP وX-Frame-Options وHSTS والتحقق من تطبيقها الصحيح.',
    domain: 'web',
    difficulty: 'beginner',
    recommended_duration_minutes: 25,
    instructions: [
      'استعرض مخرجات فحص curl -I للخادم الهدف.',
      'حدد الترويسات المفقودة التي تسمح بهجمات Clickjacking وXSS.',
      'اكتب تكوين Apache المناسب لتضمين الترويسات الناقصة.',
    ],
    hints: [
      'ابحث عن ترويسة Content-Security-Policy وتأثير غيابها.',
      'استخدم التوجيه Header set X-Frame-Options "DENY" في بيئات Apache.',
    ],
    max_score: 5,
    is_completed: false,
  },
  {
    id: 'ex-2',
    title: 'تمرين كتابة قواعد جدار ناري iptables لحظر الفحص العشوائي',
    description: 'صياغة قواعد دفاعية تعتمد على معدل الحزم (Rate Limiting) لمنع هجمات حجب الخدمة والفحص المكثف.',
    domain: 'network',
    difficulty: 'intermediate',
    recommended_duration_minutes: 35,
    mandatory_time_limit_minutes: 45,
    instructions: [
      'إنشاء قاعدة تسمح بالاتصالات القائمة والمترابطة ESTABLISHED,RELATED.',
      'إسقاط اتصالات TCP الجديدة التي تتجاوز معدل 10 اتصالات بالدقيقة لكل IP.',
      'التحقق من عمل القواعد بحفظها واستعراض iptables -L -v.',
    ],
    hints: [
      'استخدم الوحدة النمطية -m limit --limit 10/minute.',
    ],
    max_score: 10,
    is_completed: false,
  },
];

// Content Proposals Initial State (for Instructors and Admins)
export const INITIAL_PROPOSALS: ContentProposal[] = [
  {
    id: 'prop-001',
    requester_id: 'inst-1',
    requester_name: 'د. خالد العمري',
    requester_role: 'مدرس مقرر أمن الشبكات',
    title: 'مختبر محاكاة اختراق شبكات Wi-Fi وبروتوكول WPA2/WPA3',
    domain: 'network',
    content_type: 'lab',
    description:
      'تجهيز بيئة حاوية تحتوي على واجهة شبكة لاسلكية افتراضية mac80211_hwsim لتطبيق مصافحة 4-Way Handshake وفحص تشفير WPA2.',
    educational_objectives:
      'إكساب الطلاب مهارات فحص أمن الشبكات اللاسلكية واستيعاب ثغرات التشفير الشائعة في البيئات الجامعية.',
    difficulty: 'advanced',
    prerequisites: 'مقرر أمن الشبكات، وفهم حزم 802.11 الإطارية.',
    linked_course_code: 'CSEC201',
    justification:
      'موضوع متكرر في متطلبات سوق العمل ومعايير الاعتماد الأكاديمي، ولا يتوفر له تمرين عملي حاليًا في المنصة.',
    references: 'IEEE 802.11i Standard & Aircrack-ng Documentation',
    status: 'under_review',
    reviewer_notes: 'فكرة ممتازة، قيد دراسة متطلبات كيرنل Docker لنظام mac80211_hwsim.',
    created_at: '2026-10-23T11:20:00Z',
    updated_at: '2026-10-24T09:15:00Z',
  },
  {
    id: 'prop-002',
    requester_id: 'inst-2',
    requester_name: 'أ. سارة المنصور',
    requester_role: 'مدرسة مقرر التحقيق الجنائي',
    title: 'درس تفاعلي: تحليل الذاكرة الحية باستخدام Volatility Framework',
    domain: 'forensics',
    content_type: 'lesson',
    description:
      'درس تفاعلي يشرح خطوات استخراج العمليات المخفية (Hidden Processes) واتصالات الشبكة من ملف تفريغ الذاكرة memory.dmp.',
    educational_objectives:
      'تمكين المتدرب من إجراء تحليل جنائي سريع للذاكرة دون تلويث الأدلة الرقمية.',
    difficulty: 'intermediate',
    prerequisites: 'أساسيات بنية الذاكرة في أنظمة التشغيل (Virtual Memory & Page Tables).',
    linked_course_code: 'CSEC101',
    justification:
      'يساعد الطلاب على سد الفجوة بين التحليل النظري والتعامل مع الحوادث السيبرانية الحية.',
    status: 'accepted_for_dev',
    reviewer_notes: 'تمت الموافقة للبدء في صياغة المحتوى وتجهيز ملفات العينات المصغرة.',
    created_at: '2026-10-20T14:00:00Z',
    updated_at: '2026-10-22T10:00:00Z',
  },
];
