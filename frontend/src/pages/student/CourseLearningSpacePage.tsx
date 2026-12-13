import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { coursesApi } from '../../api/client';
import {
  BookOpen,
  Layers,
  ArrowLeft,
  ChevronRight,
  Server,
  Sparkles,
  Clock,
  Compass,
  AlertCircle,
  Lock,
  CheckCircle2,
  Circle,
  Terminal,
  Shield,
  FileCode,
  Award,
  ExternalLink,
  Play,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface ModuleUnit {
  id: string;
  number: number;
  title: string;
  duration: string;
  summary: string;
  topics: string[];
  labAssignmentTitle?: string;
  keyCommands: string[];
}

export const CourseLearningSpacePage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [activeModuleId, setActiveModuleId] = useState<string>('m1');
  const [completedTopics, setCompletedTopics] = useState<Record<string, boolean>>({
    'm1-t0': true,
    'm1-t1': true,
  });

  useEffect(() => {
    if (!courseId) return;

    const loadCourse = async () => {
      try {
        setLoading(true);
        setErrorStatus(null);
        const data = await coursesApi.getAcademicCourseDetail(courseId);
        setCourse(data);
      } catch (err: any) {
        setErrorStatus(err.status || 403);
      } finally {
        setLoading(false);
      }
    };

    loadCourse();
  }, [courseId]);

  const modules: ModuleUnit[] = [
    {
      id: 'm1',
      number: 1,
      title: 'البنية المعمارية لشبكات الحاسوب والطبقات المعيارية',
      duration: '4 ساعات أكاديمية',
      summary:
        'استيعاب نموذج OSI ونموذج TCP/IP، وفهم آلية تغليف البيانات (Encapsulation)، وتدفق الحزم عبر البوابات الافتراضية وجدران الحماية.',
      topics: [
        'مقارنة بين نموذج OSI المكون من 7 طبقات ونموذج TCP/IP الرباعي',
        'بنية ترويسة TCP و UDP وآلية المصافحة الثلاثية (3-Way Handshake)',
        'توجيه الحزم وعناوين IP الخاصة والعامة وبروتوكول ترجمة العناوين NAT',
      ],
      labAssignmentTitle: 'تحليل حزم TCP/IP والمصافحة الثلاثية',
      keyCommands: [
        'ip addr show',
        'netstat -tuln',
        'curl -v http://target.vctp.internal',
      ],
    },
    {
      id: 'm2',
      number: 2,
      title: 'بروتوكول HTTP وأمن طبقة التطبيقات',
      duration: '6 ساعات أكاديمية',
      summary:
        'التعمق في بنية طلبات واستجابات HTTP/1.1 و HTTP/2، وترويسات الأمان (Security Headers)، وكيفية عمل ملفات تعريف الارتباط والجلسات.',
      topics: [
        'طرق الطلب (GET, POST, PUT, DELETE) ودلالات رموز الحالة (Status Codes)',
        'ترويسات الحماية الأساسية: CSP, X-Frame-Options, Strict-Transport-Security',
        'إدارة الجلسات وآليات المصادقة المعتمدة على الرموز التعبيرية والـ Cookies',
      ],
      labAssignmentTitle: 'فحص ترويسات HTTP واكتشاف الثغرات السطحية',
      keyCommands: [
        'curl -I https://vctp.local/api',
        'openssl s_client -connect target:443',
        'tcpdump -i eth0 -A "tcp port 80"',
      ],
    },
    {
      id: 'm3',
      number: 3,
      title: 'تحليل حركة المرور وكشف التسلل في المختبر الافتراضي',
      duration: '8 ساعات عملية',
      summary:
        'ممارسة عملية داخل بيئة الحاويات المعزولة لالتقاط حركة البيانات الحية، وتحديد الأنماط الشاذة، وتشغيل أدوات التحليل الأمني.',
      topics: [
        'استخدام tcpdump و tshark لالتقاط وفلترة الحزم المشبوهة',
        'تحليل ملفات PCAP واستخراج البيانات الحساسة غير المشفرة',
        'كشف محاولات المسح العشوائي (Port Scanning) وهجمات الحرمان من الخدمة (DoS)',
      ],
      labAssignmentTitle: 'سيناريو التحقيق الجنائي الرقمي واكتشاف الهجمات',
      keyCommands: [
        'tshark -r capture.pcap -Y "http.request"',
        'nmap -sS -p 22,80,443 192.168.10.1',
        'grep -rn "admin" /var/log/nginx/access.log',
      ],
    },
  ];

  const currentModule = modules.find((m) => m.id === activeModuleId) || modules[0];

  const toggleTopic = (topicKey: string) => {
    setCompletedTopics((prev) => ({
      ...prev,
      [topicKey]: !prev[topicKey],
    }));
  };

  const totalTopicsCount = modules.reduce((acc, m) => acc + m.topics.length, 0);
  const completedCount = Object.values(completedTopics).filter(Boolean).length;
  const progressPercent = Math.round((completedCount / totalTopicsCount) * 100);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <Skeleton className="h-6 w-48 rounded" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 lg:col-span-2 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (errorStatus === 403) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="w-12 h-12 text-amber-400 mx-auto" />
        <h2 className="text-xl font-bold text-foreground">غير مصرح بالوصول</h2>
        <p className="text-xs text-muted-foreground">
          هذا المقرر الأكاديمي غير مسند إلى حسابك الجامعي، ولا يمكنك دخول مساحة تعلمه.
        </p>
        <Link to="/student/courses">
          <Button variant="default" size="sm">
            العودة لمقرراتي
          </Button>
        </Link>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-foreground">المقرر غير موجود</h2>
        <Link to="/student/courses">
          <Button variant="default" size="sm">
            العودة لمقرراتي
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 text-right select-none" dir="rtl">
      {/* Breadcrumb Navigation */}
      <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link to="/student/courses" className="hover:text-gold-400 transition-colors">
          مقرراتي
        </Link>
        <ChevronRight className="w-3.5 h-3.5 rotate-180 text-muted-foreground/60" />
        <Link to={`/student/courses/${course.code}`} className="hover:text-gold-400 transition-colors">
          {course.title} ({course.code})
        </Link>
        <ChevronRight className="w-3.5 h-3.5 rotate-180 text-muted-foreground/60" />
        <span className="text-gold-400 font-bold">مساحة التعلم التفاعلية</span>
      </nav>

      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 backdrop-blur-xl shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30">
                {course.code}
              </span>
              <Badge variant="secondary" className="text-xs">
                {course.term || 'الفصل الدراسي الحالي'}
              </Badge>
              {course.university?.name && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Shield className="w-3 h-3 text-gold-400" />
                  <span>{course.university.name}</span>
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
              {course.title}
            </h1>
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {course.description || 'مقرر تطبيقي يجمع بين المفاهيم الأكاديمية والتدريب العملي في بيئات سيبرانية معزولة.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
            <div className="w-48 space-y-1 text-xs">
              <div className="flex justify-between items-center text-muted-foreground">
                <span>معدل استكمال الوحدات</span>
                <span className="font-mono font-bold text-gold-400">{progressPercent}%</span>
              </div>
              <Progress value={progressPercent} variant="gold" className="h-2" />
            </div>

            <Link to={`/student/assignments?courseId=${course.university_course_id || course.id}`}>
              <Button variant="default" size="sm" className="gap-2">
                <Server className="w-3.5 h-3.5" />
                <span>التكليفات واللابات ({course.assignments_count || 1})</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Syllabus Modules (Left) + Interactive Unit Content (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Modules Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-gold-400" />
              <span>فهرس الوحدات الأكاديمية</span>
            </h3>
            <span className="text-[10px] text-muted-foreground font-mono">
              {modules.length} وحدات
            </span>
          </div>

          <div className="space-y-2">
            {modules.map((m) => {
              const isActive = m.id === activeModuleId;
              const moduleTopicsCompleted = m.topics.every(
                (_, idx) => completedTopics[`${m.id}-t${idx}`]
              );

              return (
                <button
                  key={m.id}
                  onClick={() => setActiveModuleId(m.id)}
                  className={cn(
                    'w-full text-right p-4 rounded-xl border transition-all duration-200 flex flex-col gap-2',
                    isActive
                      ? 'bg-card border-gold-500/40 shadow-gold-sm ring-1 ring-gold-500/20'
                      : 'bg-card/60 border-border hover:border-gold-500/20 hover:bg-card'
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-secondary text-muted-foreground font-bold">
                      الوحدة 0{m.number}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                      <Clock className="w-3 h-3 text-gold-400" />
                      <span>{m.duration}</span>
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-foreground leading-snug line-clamp-2">
                    {m.title}
                  </h4>

                  <div className="flex items-center justify-between pt-1 border-t border-border/40 text-[10px] text-muted-foreground">
                    <span className="truncate max-w-[180px]">
                      {moduleTopicsCompleted ? (
                        <span className="text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>مكتملة</span>
                        </span>
                      ) : (
                        <span>{m.topics.length} موضوعات تفاعلية</span>
                      )}
                    </span>
                    <ChevronRight
                      className={cn(
                        'w-3.5 h-3.5 text-gold-400 transition-transform duration-200',
                        isActive ? 'rotate-90' : 'rotate-180'
                      )}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Unit Content Pane */}
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 space-y-6">
            {/* Unit Header */}
            <div className="border-b border-border/60 pb-5 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-gold-400 px-2 py-0.5 rounded bg-gold-500/15 border border-gold-500/30">
                  الوحدة 0{currentModule.number}
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  مدة الدراسة: {currentModule.duration}
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-foreground tracking-tight">
                {currentModule.title}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {currentModule.summary}
              </p>
            </div>

            {/* Checklist of Educational Topics */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <span>الموضوعات الأكاديمية وقائمة التحقق:</span>
              </h3>

              <div className="space-y-2">
                {currentModule.topics.map((topic, idx) => {
                  const topicKey = `${currentModule.id}-t${idx}`;
                  const isDone = !!completedTopics[topicKey];

                  return (
                    <div
                      key={topicKey}
                      onClick={() => toggleTopic(topicKey)}
                      className={cn(
                        'p-3.5 rounded-xl border transition-all duration-200 flex items-start gap-3 cursor-pointer select-none',
                        isDone
                          ? 'bg-emerald-500/5 border-emerald-500/30 text-foreground'
                          : 'bg-secondary/40 border-border hover:border-gold-500/30 text-muted-foreground'
                      )}
                    >
                      <button
                        type="button"
                        className="mt-0.5 shrink-0 focus:outline-none"
                        aria-label={isDone ? 'إلغاء التحديد' : 'تحديد كمكتمل'}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Circle className="w-4 h-4 text-muted-foreground" />
                        )}
                      </button>
                      <span
                        className={cn(
                          'text-xs font-medium leading-relaxed',
                          isDone && 'text-foreground line-through opacity-85'
                        )}
                      >
                        {topic}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Lab Integration Card */}
            <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-card via-secondary/60 to-card border border-gold-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gold-500/20 text-gold-400 flex items-center justify-center">
                    <Terminal className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-foreground">
                      المختبر العملي المرتبط بالوحدة
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      {currentModule.labAssignmentTitle}
                    </p>
                  </div>
                </div>

                <Link
                  to={`/student/assignments?courseId=${course.university_course_id || course.id}`}
                >
                  <Button variant="default" size="sm" className="gap-1.5 shadow-gold-sm">
                    <Play className="w-3 h-3 fill-current" />
                    <span>تشغيل بيئة المعمل</span>
                  </Button>
                </Link>
              </div>

              {/* Terminal Quick Commands */}
              <div className="p-3 rounded-lg bg-navy-950/90 border border-border/80 text-xs font-mono text-left space-y-1.5" dir="ltr">
                <div className="text-[10px] text-gold-400 font-bold mb-1">
                  # Essential Terminal Commands for this Lab:
                </div>
                {currentModule.keyCommands.map((cmd) => (
                  <div key={cmd} className="text-gray-300 flex items-center gap-2">
                    <span className="text-emerald-400">$</span>
                    <span>{cmd}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t border-border/60">
              <Link to={`/student/courses/${course.code}`}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>العودة لصفحة تفاصيل المقرر</span>
                </Button>
              </Link>

              <div className="text-xs text-muted-foreground font-mono">
                {completedCount} من أصل {totalTopicsCount} موضوعات مكتملة
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
