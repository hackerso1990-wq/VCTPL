import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Network,
  Globe,
  Terminal,
  Search,
  ShieldAlert,
  Key,
  ArrowLeft,
  ChevronLeft,
  Layers,
  Wrench,
  CheckCircle2,
  FileCode2,
  Copy,
  Check,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { Card } from '../common/Card';
import { SecurityDomain } from '../../types';

interface DomainEditorialData {
  key: SecurityDomain;
  title: string;
  englishTitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  overview: string;
  focusAreas: string[];
  handsOnScenarios: string[];
  toolsAndStandards: string[];
  sampleTerminalCommand: string;
  libraryItemsCount: number;
}

const DOMAINS_DATA: DomainEditorialData[] = [
  {
    key: 'network',
    title: 'أمن الشبكات وحماية البروتوكولات',
    englishTitle: 'Network Security & Protocols Defense',
    badge: 'الأساس الهيكلي',
    icon: Network,
    overview:
      'دراسة وتحليل بروتوكولات حزمة TCP/IP، وهندسة تدفق البيانات، وإجراءات تأمين البنى التحتية ضد هجمات حجب الخدمة، والتنصت، وتزوير التوجيه.',
    focusAreas: [
      'فحص المنافذ واكتشاف الخدمات والشبكات',
      'آليات عمل جدران الحماية التتبعية (Stateful Firewalls)',
      'تشفير القنوات والأنفاق الافتراضية IPsec / WireGuard',
      'كشف التسلل الشبكي وتحليل حزم الـ PCAP',
    ],
    handsOnScenarios: [
      'محاكاة هجوم SYN Flood وكيفية تفعيل دفاعات SYN Cookies',
      'تحليل حركة الحزم المريبة عبر Wireshark في شبكة افتراضية',
      'بناء وتجربة قواعد iptables لمنع هجمات الاستطلاع والتجسس',
    ],
    toolsAndStandards: ['Wireshark', 'Nmap', 'tcpdump', 'Suricata', 'iptables', 'RFC Protocols'],
    sampleTerminalCommand: 'nmap -sS -sV -p- --script vuln 172.28.0.3',
    libraryItemsCount: 14,
  },
  {
    key: 'web',
    title: 'أمن تطبيقات الويب وواجهات API',
    englishTitle: 'Web Application & API Security',
    badge: 'الأكثر استهدافاً',
    icon: Globe,
    overview:
      'تقييم نقاط الضعف البرمجية والمنطقية في طبقة التطبيقات الحديثة وفق معايير OWASP، وتدقيق التوثيق وإدارة الجلسات وسلامة تدفق البيانات.',
    focusAreas: [
      'حقن الاستعلامات المباشرة (SQL Injection) وتجاوز المصادقة',
      'البرمجة النصية عبر المواقع (XSS) وتزييف الطلبات (CSRF)',
      'اختبار أمن واجهات برمجة التطبيقات (REST & GraphQL)',
      'تأمين حاويات التطبيقات وتشفير قنوات النقل HTTPS',
    ],
    handsOnScenarios: [
      'استغلال وتصحيح ثغرة SQLi معماة واستخراج بيانات تجريبية',
      'اعتراض وفحص الحزم المتبادلة وتعديل الترويسات بواسطة Burp Suite',
      'تطبيق مبادئ الدفاع في العمق لتطهير مدخلات المستخدمين',
    ],
    toolsAndStandards: ['Burp Suite', 'OWASP Top 10', 'OWASP ZAP', 'sqlmap', 'Postman Security'],
    sampleTerminalCommand: 'sqlmap -u "http://target-lab/login.php" --forms --batch',
    libraryItemsCount: 18,
  },
  {
    key: 'linux',
    title: 'Linux وتصليد أنظمة التشغيل',
    englishTitle: 'Linux Internals & System Hardening',
    badge: 'عماد الخوادم السحابية',
    icon: Terminal,
    overview:
      'التعمق في بنية نواة Linux، ونظام الملفات الافتراضي، وإدارة الصلاحيات التقديرية والإلزامية (DAC / MAC)، وتأمين الخوادم الإنتاجية.',
    focusAreas: [
      'إدارة مجموعات الصلاحيات ومستخدمي النظام وملفات sudoers',
      'عزل العمليات والموارد عبر Linux Namespaces & Cgroups',
      'تدقيق سجلات النظام والنواة عبر auditd وjournalctl',
      'تصليد خدمات SSH، Nginx، ومنافذ الاتصال الخلفية',
    ],
    handsOnScenarios: [
      'فحص ثغرات تصعيد الصلاحيات الناتجة عن أخطاء SUID وملفات Cron',
      'تكوين سياسات AppArmor لمنع وصول الخدمات للملفات الحساسة',
      'كشف مؤشرات التسلل (IOCs) في خادم معرّض للاختراق',
    ],
    toolsAndStandards: ['Linux Kernel', 'auditd', 'Lynis', 'AppArmor', 'systemd', 'Bash Scripting'],
    sampleTerminalCommand: 'find / -perm -u=s -type f 2>/dev/null',
    libraryItemsCount: 12,
  },
  {
    key: 'forensics',
    title: 'التحقيق الجنائي الرقمي والأدلة',
    englishTitle: 'Digital Forensics & Incident Analysis',
    badge: 'التتبع والإثبات القانوني',
    icon: Search,
    overview:
      'منهجيات استخراج الأدلة الرقمية والحفاظ على سلامتها (Chain of Custody)، وتحليل الذاكرة العشوائية RAM، وفحص آثار الهجمات.',
    focusAreas: [
      'أخذ الصور الجنائية (Forensic Imaging) دون تعديل المحتوى',
      'تحليل الذاكرة الحية لكشف العمليات المحقونة والبرمجيات الخبيثة',
      'بناء الخط الزمني للحدث (Timeline Analysis) ومطابقة السجلات',
      'استرجاع الملفات وتتبع وسائط التخزين وسجلات التصفح',
    ],
    handsOnScenarios: [
      'تحليل ملف ذاكرة RAM مأخوذ من نظام مصاب بواسطة Volatility 3',
      'تتبع ملف مريب تم تنزيله واستعادة الهاش الرقمي لمطابقته في VirusTotal',
      'فحص سجلات MFT والملفات المؤقتة لكشف وقت دخول المهاجم',
    ],
    toolsAndStandards: ['Volatility 3', 'Autopsy', 'The Sleuth Kit', 'FTK Imager', 'NIST SP 800-86'],
    sampleTerminalCommand: 'vol -f memory.raw windows.malfind.Malfind',
    libraryItemsCount: 10,
  },
  {
    key: 'soc',
    title: 'الدفاع السيبراني ومركز العمليات (SOC)',
    englishTitle: 'SOC Operations & Threat Hunting',
    badge: 'المراقبة المستمرة والاستجابة',
    icon: ShieldAlert,
    overview:
      'بناء وتشغيل مراكز العمليات الأمنية، وجمع وتحليل السجلات الاستخبارية عبر منصات SIEM، والاستجابة المنسقة للحوادث السيبرانية.',
    focusAreas: [
      'إدارة وتجميع السجلات عبر أنظمة SIEM وقواعد الارتباط',
      'تصنيف الأحداث وتحديد أولوية الإنذارات الأمنية (Triage)',
      'مطابقة تقنيات الهجوم مع مصفوفة MITRE ATT&CK',
      'إجراءات احتواء التهديد وعزل الأجهزة المخترقة',
    ],
    handsOnScenarios: [
      'التحقيق في تنبيه أمني عالي الخطورة صادر عن هجوم Brute Force',
      'استخدام استعلامات SIEM لربط اتصالات متعددة من عناوين مريبة',
      'كتابة تقرير أولي للاستجابة للحادث موجه للإدارة الفنية',
    ],
    toolsAndStandards: ['Wazuh', 'Elastic Security', 'MITRE ATT&CK', 'Snort', 'MISP Threat Intel'],
    sampleTerminalCommand: 'grep -E "Failed password|Accepted" /var/log/auth.log | tail -n 25',
    libraryItemsCount: 15,
  },
  {
    key: 'crypto',
    title: 'التشفير وحماية البيانات الحساسة',
    englishTitle: 'Applied Cryptography & Data Protection',
    badge: 'خط الدفاع الأخير',
    icon: Key,
    overview:
      'المبادئ الرياضية والهندسية لخوارزميات التشفير المتناظر وغير المتناظر، والبنية التحتية للمفاتيح العامة (PKI)، والشهادات الرقمية.',
    focusAreas: [
      'خوارزميات التشفير المتناظر (AES-GCM) وتشفير القرص والبيانات',
      'التشفير غير المتناظر (RSA, ECC) وتبادل المفاتيح Diffie-Hellman',
      'دوال التجزئة الرقمية (SHA-256, SHA-3) والتوقيع الإلكتروني',
      'إدارة الشهادات الرقمية X.509 وسلاسل الثقة TLS 1.3',
    ],
    handsOnScenarios: [
      'توليد شهادات رقمية ذاتية التوقيع وتكوين خادم HTTPS آمن',
      'فحص سلامة ملفات مشفرة والتحقق من التوقيع الرقمي عبر OpenSSL',
      'اكتشاف عيوب إعدادات التشفير القديمة وضعف أطوال المفاتيح',
    ],
    toolsAndStandards: ['OpenSSL', 'GnuPG', 'Hashcat', 'TLS 1.3', 'NIST Cryptographic Standards'],
    sampleTerminalCommand: 'openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365',
    libraryItemsCount: 9,
  },
];

export const EditorialDomainShowcase: React.FC = () => {
  const [selectedKey, setSelectedKey] = useState<SecurityDomain>('network');
  const [copied, setCopied] = useState(false);

  const activeDomain =
    DOMAINS_DATA.find((d) => d.key === selectedKey) || DOMAINS_DATA[0];
  const IconComponent = activeDomain.icon;

  const handleCopyCommand = () => {
    navigator.clipboard.writeText(activeDomain.sampleTerminalCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Domain Navigation Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {DOMAINS_DATA.map((d) => {
          const isSelected = d.key === selectedKey;
          const NavIcon = d.icon;
          return (
            <button
              key={d.key}
              onClick={() => setSelectedKey(d.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                isSelected
                  ? 'bg-gradient-to-r from-gold-400 to-gold-500 text-navy-950 shadow-gold-sm scale-102 font-bold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)]'
                  : 'bg-navy-900/80 text-gray-300 hover:text-white hover:bg-navy-850 border border-white/[0.08]'
              }`}
            >
              <NavIcon className={`w-4 h-4 ${isSelected ? 'text-navy-950' : 'text-gold-400'}`} />
              <span>{d.title.split(' ')[0]} {d.title.split(' ')[1]}</span>
            </button>
          );
        })}
      </div>

      {/* Main Editorial Feature Panel */}
      <Card
        variant="cyber"
        className="p-6 sm:p-8 lg:p-10 border-white/[0.09] bg-navy-900/85 backdrop-blur-xl shadow-2xl relative overflow-hidden"
      >
        {/* Subtle Ambient Glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-gold-500/5 blur-[90px] rounded-full pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Content (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="gold" size="sm">
                {activeDomain.badge}
              </Badge>
              <span className="text-xs text-gray-400 font-mono" style={{ direction: 'ltr' }}>
                {activeDomain.englishTitle}
              </span>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-navy-900 border border-gold-500/30 flex items-center justify-center text-gold-400 shrink-0 shadow-gold-sm">
                <IconComponent className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                  {activeDomain.title}
                </h3>
                <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mt-2">
                  {activeDomain.overview}
                </p>
              </div>
            </div>

            {/* Grid of Focus Areas & Hands-on */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Focus Areas */}
              <div className="p-4 rounded-xl bg-navy-900/80 border border-navy-750 space-y-2.5">
                <div className="flex items-center gap-2 text-gold-400 text-xs font-bold">
                  <Layers className="w-4 h-4" />
                  <span>المحاور المعرفية للمجال</span>
                </div>
                <ul className="space-y-1.5 text-xs text-gray-300">
                  {activeDomain.focusAreas.map((area, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-gold-400 font-bold shrink-0">•</span>
                      <span>{area}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Hands-on Scenarios */}
              <div className="p-4 rounded-xl bg-navy-900/80 border border-navy-750 space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>التمارين والمختبرات العملية</span>
                </div>
                <ul className="space-y-1.5 text-xs text-gray-300">
                  {activeDomain.handsOnScenarios.map((sc, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-bold shrink-0">✓</span>
                      <span>{sc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Terminal Command Sample */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-gray-400">
                <span className="flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5 text-gold-400" />
                  <span>عينة أمر عملي من سيناريو المختبر</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gold-400 font-mono transition-colors px-2 py-0.5 rounded bg-navy-850 border border-navy-750"
                  title="نسخ الأمر"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-400">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-gray-400" />
                      <span>نسخ الأمر</span>
                    </>
                  )}
                </button>
              </div>
              <div
                className="p-3 bg-navy-950/80 rounded-xl border border-navy-750 font-mono text-xs text-gray-200 select-all overflow-x-auto"
                style={{ direction: 'ltr' }}
              >
                <span className="text-emerald-400">student@vctp-lab:~$ </span>
                <span>{activeDomain.sampleTerminalCommand}</span>
              </div>
            </div>
          </div>

          {/* Side Info & Action (4 cols) */}
          <div className="lg:col-span-4 space-y-5 bg-navy-900/50 p-5 rounded-2xl border border-navy-750/80">
            <div>
              <h4 className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-gold-400" />
                <span>أدوات ومعايير المجال</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {activeDomain.toolsAndStandards.map((tool, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md bg-navy-850 border border-navy-700 text-gray-300 text-[11px] font-mono"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-navy-750/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">العناصر المتوفرة بالمكتبة:</span>
                <span className="font-mono font-bold text-gold-400">
                  {activeDomain.libraryItemsCount} نشاط وتمرين
                </span>
              </div>

              <Link to={`/library?domain=${activeDomain.key}`} className="block">
                <Button
                  variant="primary"
                  size="md"
                  rightIcon={<ArrowLeft className="w-4 h-4" />}
                  className="w-full justify-center shadow-gold-sm text-xs font-bold"
                >
                  استكشاف أنشطة {activeDomain.title.split(' ')[0]} {activeDomain.title.split(' ')[1]}
                </Button>
              </Link>

              <Link to="/explore" className="block">
                <Button
                  variant="outline"
                  size="md"
                  className="w-full justify-center text-xs text-gray-300 hover:text-white"
                >
                  عرض المقررات ذات الصلة
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
