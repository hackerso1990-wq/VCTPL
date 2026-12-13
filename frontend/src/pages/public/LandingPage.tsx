import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  BookOpen,
  Terminal,
  Cpu,
  GraduationCap,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Lock,
  Layers,
  Network,
  Activity,
  Users,
  Compass,
  Zap,
  Play,
  Server,
  Globe,
  Key,
  Flame,
  Award,
  ChevronLeft,
  ChevronRight,
  MonitorCheck,
  CheckCircle,
  Database,
  Radio,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Hero4 } from '../../components/landing/Hero4';
import { TCPHandshakeSimulator } from '../../components/landing/TCPHandshakeSimulator';
import { EditorialDomainShowcase } from '../../components/landing/EditorialDomainShowcase';
import { LearningPathStages } from '../../components/landing/LearningPathStages';

export const LandingPage: React.FC = () => {
  const scrollToSimulator = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById('simulator-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const scrollToHowItWorks = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById('how-it-works-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-24 pb-24 overflow-x-hidden">
      {/* ────────────────────────────────────────────────────────────
          SECTION 1: UNIFIED HERO SECTION (Watermelon UI Hero-4 + Approved Navbar)
          الشريط العلوي المعتمد + Hero-4 الموائم مع هوية VCTP وركائز المنصة
          ──────────────────────────────────────────────────────────── */}
      <Hero4
        badgeText="منصة التدريب السيبراني الافتراضية • VCTP"
        titleLine1="تعلّم الأمن السيبراني"
        titleLine2Start="بالممارسة، "
        titleLine2Accent="لا بالمشاهدة فقط."
        description="منصة تدريب افتراضية متطورة تجمع المقررات التعليمية والمختبرات الحية في بيئة آمنة، لتمكين الطلاب من اكتساب المهارات السيبرانية التطبيقية عبر تجربة عملية مباشرة."
        primaryCtaText="استكشف بيئة التدريب"
        primaryCtaHref="/library"
        secondaryCtaText="تعرّف على المنصة"
        secondaryCtaHref="#how-it-works-section"
        onSecondaryCtaClick={scrollToHowItWorks}
      />

      {/* ────────────────────────────────────────────────────────────
          SECTION 2: HOW IT WORKS (Interactive Learn By Doing 3-Step Engine)
          ──────────────────────────────────────────────────────────── */}
      <section id="how-it-works-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <Badge variant="gold" size="md">
            منهجية الممارسة الحية (Learn By Doing)
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
            كيف تتعلّم وتتدرب في منصة VCTP؟
          </h2>
          <p className="text-sm text-gray-300 leading-relaxed max-w-2xl mx-auto">
            تعتمد المنصة نهج التعلّم العملي خطوة بخطوة؛ نأخذ بيدك من الفهم النظري الأولي حتى استغلال وتأمين الأنظمة المعقدة في بيئة آمنة تماماً.
          </p>
        </div>

        {/* Fully Interactive Learning Path Stages with dynamic terminal preview */}
        <LearningPathStages />
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 3: SIGNATURE LEARNING PATHS (THM Path Showcase)
          ──────────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-12 gap-4">
          <div className="space-y-2">
            <Badge variant="primary" size="md">
              المسارات التدريبية المعتمدة (Structured Paths)
            </Badge>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
              مسارات متكاملة تأخذك من الصفر للاحتراف
            </h2>
            <p className="text-sm text-gray-300 max-w-2xl">
              تم تنظيم المحتوى في مسارات واضحة الأهداف، متسلسلة التمارين، تحاكي وظائف ومسؤوليات الدفاع والأمن السيبراني المهنية.
            </p>
          </div>

          <Link to="/library">
            <Button variant="outline" size="sm" rightIcon={<ArrowLeft className="w-4 h-4" />}>
              استعراض كافة المقررات والمسارات
            </Button>
          </Link>
        </div>

        {/* Path Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Path 1: Pre-Security Foundations */}
          <div className="p-5 rounded-2xl bg-navy-900 border border-navy-750 hover:border-gold-500/40 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4 group shadow-navy-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 font-bold">
                  مبتدئ • Fundamentals
                </span>
                <span className="text-xs text-gray-400 font-mono">4 أسابيع</span>
              </div>

              <div className="w-10 h-10 rounded-xl bg-navy-850 border border-gold-500/20 flex items-center justify-center text-gold-400 group-hover:scale-105 transition-transform">
                <Compass className="w-5 h-5" />
              </div>

              <h3 className="text-base font-bold text-white group-hover:text-gold-400 transition-colors">
                أساسيات الأمن السيبراني ولينكس
              </h3>

              <p className="text-xs text-gray-400 leading-relaxed">
                المدخل العملي الشامل: فهم معمارية الحاسب، سطر أوامر Linux، وحزمة بروتوكولات الشبكة TCP/IP.
              </p>
            </div>

            <div className="pt-4 border-t border-navy-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-gray-500">12 درساً ومحاكاة</span>
              <Link to="/courses/self-linux" className="text-xs text-gold-400 font-bold hover:underline flex items-center gap-1">
                <span>استكشاف</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Path 2: Web Security OWASP */}
          <div className="p-5 rounded-2xl bg-navy-900 border border-navy-750 hover:border-gold-500/40 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4 group shadow-navy-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/60 text-amber-400 border border-amber-500/30 font-bold">
                  متوسط • CSEC101
                </span>
                <span className="text-xs text-gray-400 font-mono">14 أسبوعاً</span>
              </div>

              <div className="w-10 h-10 rounded-xl bg-navy-850 border border-gold-500/20 flex items-center justify-center text-gold-400 group-hover:scale-105 transition-transform">
                <Globe className="w-5 h-5" />
              </div>

              <h3 className="text-base font-bold text-white group-hover:text-gold-400 transition-colors">
                أمن تطبيقات الويب (OWASP Top 10)
              </h3>

              <p className="text-xs text-gray-400 leading-relaxed">
                اكتشاف واستغلال ثغرات حقن SQL، الـ XSS، التوثيق غير الآمن، مع تأمين الكود البرمجي في حاويات Docker.
              </p>
            </div>

            <div className="pt-4 border-t border-navy-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-gray-500">مقرر جامعي مسند</span>
              <Link to="/courses/csec101" className="text-xs text-gold-400 font-bold hover:underline flex items-center gap-1">
                <span>استكشاف</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Path 3: Network Pentesting */}
          <div className="p-5 rounded-2xl bg-navy-900 border border-navy-750 hover:border-gold-500/40 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4 group shadow-navy-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-950/60 text-rose-400 border border-rose-500/30 font-bold">
                  متقدم • CSEC201
                </span>
                <span className="text-xs text-gray-400 font-mono">14 أسبوعاً</span>
              </div>

              <div className="w-10 h-10 rounded-xl bg-navy-850 border border-gold-500/20 flex items-center justify-center text-gold-400 group-hover:scale-105 transition-transform">
                <Network className="w-5 h-5" />
              </div>

              <h3 className="text-base font-bold text-white group-hover:text-gold-400 transition-colors">
                اختبار الاختراق والقرصنة الأخلاقية
              </h3>

              <p className="text-xs text-gray-400 leading-relaxed">
                فحص المنافذ واستطلاع الشبكات بـ Nmap، استغلال الخدمات الضعيفة، وفحص أمن الخوادم والبنى التحتية.
              </p>
            </div>

            <div className="pt-4 border-t border-navy-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-gray-500">مقرر جامعي مسند</span>
              <Link to="/courses/csec201" className="text-xs text-gold-400 font-bold hover:underline flex items-center gap-1">
                <span>استكشاف</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Path 4: Digital Forensics & SOC */}
          <div className="p-5 rounded-2xl bg-navy-900 border border-navy-750 hover:border-gold-500/40 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-4 group shadow-navy-sm">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950/60 text-purple-400 border border-purple-500/30 font-bold">
                  متقدم • CSEC301
                </span>
                <span className="text-xs text-gray-400 font-mono">14 أسبوعاً</span>
              </div>

              <div className="w-10 h-10 rounded-xl bg-navy-850 border border-gold-500/20 flex items-center justify-center text-gold-400 group-hover:scale-105 transition-transform">
                <Shield className="w-5 h-5" />
              </div>

              <h3 className="text-base font-bold text-white group-hover:text-gold-400 transition-colors">
                التحقيق الجنائي الرقمي والـ SOC
              </h3>

              <p className="text-xs text-gray-400 leading-relaxed">
                تحليل الذاكرة الحية بـ Volatility 3، فحص مسارات التسلل في السجلات، وإعادة بناء الخط الزمني للهجمات.
              </p>
            </div>

            <div className="pt-4 border-t border-navy-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-gray-500">مقرر جامعي مسند</span>
              <Link to="/courses/csec301" className="text-xs text-gold-400 font-bold hover:underline flex items-center gap-1">
                <span>استكشاف</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 4: LIVE PROTOCOL VISUALIZER (TCP Handshake Simulator)
          ──────────────────────────────────────────────────────────── */}
      <section id="simulator-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto mb-8 space-y-3">
          <Badge variant="gold" size="md">
            أدوات المحاكاة الحية داخل المتصفح
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
            شاهد حركة الحزم والبروتوكولات بالعين المجردة
          </h2>
          <p className="text-sm text-gray-300">
            جرّب محاكي مصافحة بروتوكول TCP الثلاثية التفاعلي خطوة بخطوة؛ لا حاجة لأي عتاد أو إعداد مسبق.
          </p>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-900 border border-gold-500/30 text-gold-400 text-xs font-mono shadow-gold-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>نصيحة: انقر زر «تشغيل» أو تنقل خطوة بخطوة لمعاينة حركة الحزم وتبادل الأعلام</span>
          </div>
        </div>

        {/* The Live Interactive Handshake Simulator */}
        <TCPHandshakeSimulator />
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 5: TRY HACK ME FOR EDUCATION & REAL LAB ENVIRONMENT
          (الجامعة اليمنية • كلية الهندسة وعلوم الحاسوب)
          ──────────────────────────────────────────────────────────── */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 cyber-grid opacity-25 pointer-events-none rounded-3xl" />

        <div className="relative z-10 p-8 sm:p-12 lg:p-14 rounded-3xl bg-gradient-to-b from-navy-900/90 to-navy-950 border border-navy-750 shadow-navy-lg space-y-12">
          {/* Header */}
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <span className="text-xs font-mono font-bold text-gold-400 tracking-widest uppercase">
              التعليم والتدريب الأكاديمي المتخصص
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
              بيئة تدريب صُممت لخدمة الطالب وعضو هيئة التدريس
            </h2>
            <p className="text-sm sm:text-base text-gray-300 leading-relaxed">
              تجمع المنصة بين متعة وسهولة التدريب العملي وبين الرصانة الأكاديمية والاعتماد الجامعي لكلية الهندسة بالجامعة اليمنية.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Photographic Realism Showcase (5 cols) */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-2xl overflow-hidden border border-navy-700 bg-navy-950 shadow-navy-lg group">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src="/images/hero/hero-cyber-lab.jpg"
                    alt="طالب في مختبر الأمن السيبراني بالجامعة اليمنية"
                    className="w-full h-full object-cover object-center transform transition-transform duration-700 group-hover:scale-102"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/20 to-transparent" />

                  {/* Overlaid Badges */}
                  <div className="absolute top-3 right-3 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-navy-950/85 backdrop-blur-md border border-navy-750 text-[11px] text-gray-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>مختبر أبحاث وتحليل الأمن السيبراني</span>
                  </div>

                  <div className="absolute bottom-3 right-3 left-3 text-[11px] text-gray-300 bg-navy-950/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-navy-750 font-mono flex items-center justify-between">
                    <span className="text-gold-400 font-bold">Yemeni Univ Lab</span>
                    <span className="text-gray-400">Real-World Traffic Analysis</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Persona Dual Cards: Student vs Instructor (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Persona 1: Student */}
              <div className="p-5 rounded-2xl bg-navy-950/80 border border-navy-750 space-y-2">
                <div className="flex items-center gap-2.5 text-gold-400 text-sm font-bold">
                  <GraduationCap className="w-5 h-5" />
                  <span>للطلاب والمتدربين: تجربة عملية سلسة وممتعة</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  تعلّم بالخطأ والتجربة دون خوف؛ شغّل الحاويات المستقلة من أي جهاز وأي متصفح، واحصل على إرشادات تدريجية في كل تمرين مع تتبع مستمر لنقاط القوة وساعات التدريب.
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-emerald-400 font-mono">
                  <span>✓ بدون تثبيت برامج</span>
                  <span>•</span>
                  <span>✓ سطر أوامر تفاعلي</span>
                  <span>•</span>
                  <span>✓ أسئلة تحقق فورية</span>
                </div>
              </div>

              {/* Persona 2: Instructor */}
              <div className="p-5 rounded-2xl bg-navy-950/80 border border-navy-750 space-y-2">
                <div className="flex items-center gap-2.5 text-cyber-cyan text-sm font-bold">
                  <MonitorCheck className="w-5 h-5" />
                  <span>لأساتذة المقررات: إدارة وتقييم آلي متكامل</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  أنشئ التكليفات المعملية واسندها لشُعبك الجامعية بضغطة زر، وراقب حالة الجلسات النشطة في الخوادم، ودع نظام التقييم الآلي يدقق الحلول ويقيس مؤشرات أداء كل طالب بدقة.
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-gold-400 font-mono">
                  <span>✓ عزل Cgroups آلي</span>
                  <span>•</span>
                  <span>✓ رصد الجلسات اللحظي</span>
                  <span>•</span>
                  <span>✓ مطابقة أطر NICE / MITRE</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 6: CYBER DOMAINS SHOWCASE (6 Domains Matrix)
          ──────────────────────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <Badge variant="gold" size="md">
            مستودع المهارات التخصصية
          </Badge>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
            تغطية شاملة للمجالات الأمنية الستة
          </h2>
          <p className="text-sm text-gray-300">
            اختر مجالك واستكشف أدواته المعيارية، وسيناريوهات مختبراته، وتمارينه العملية المتاحة.
          </p>
        </div>

        {/* Editorial Domain Showcase with one-click copy command */}
        <EditorialDomainShowcase />
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 7: CLOSING CALL TO ACTION
          ──────────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-r from-navy-900 via-navy-850 to-navy-900 border border-gold-500/30 text-center space-y-6 shadow-gold-sm relative overflow-hidden">
          <div className="absolute top-0 right-1/2 translate-x-1/2 w-96 h-96 bg-gold-500/10 blur-[100px] rounded-full pointer-events-none" />

          <div className="relative z-10 space-y-3 max-w-2xl mx-auto">
            <Badge variant="gold" size="md">
              بوابة الوصول المباشر
            </Badge>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white">
              هل أنت جاهز لبدء تجربتك السيبرانية العملية؟
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              انضم إلى المنصة وتدرّب على حل المشكلات واختبار الأنظمة في بيئة آمنة؛ تصفح مسارات التعلم الذاتي الحر أو سجل دخولك بحسابك الجامعي المعتمد لبدء مقرراتك الرسمية.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link to="/library">
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowLeft className="w-5 h-5" />}
                className="px-8 shadow-gold-sm text-sm font-bold"
              >
                تصفح المقررات والمكتبة المركزية
              </Button>
            </Link>

            <Link to="/login">
              <Button
                variant="secondary"
                size="lg"
                className="px-8 text-sm"
              >
                تسجيل الدخول بحسابك الجامعي
              </Button>
            </Link>

            <button onClick={scrollToSimulator}>
              <Button
                variant="outline"
                size="lg"
                className="px-6 text-sm text-gray-300 hover:text-white"
              >
                المحاكاة الفورية المباشرة
              </Button>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
