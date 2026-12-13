import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { coursesApi, assignmentsApi, labApi } from '@/api/client';
import {
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Clock,
  Shield,
  Award,
  Sparkles,
  Server,
  Lock,
  ArrowLeft,
  ChevronLeft,
  GraduationCap,
  Target,
  User,
  ExternalLink,
  Terminal,
  Monitor,
  Globe,
  Network,
  Play,
  Key,
  Users,
  UserCheck,
  Search,
  Filter,
  LayoutGrid,
  List,
  MoreVertical,
  FileText,
  History,
  TrendingUp,
  X,
  RotateCcw,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Radio,
  FileCheck2,
  Printer,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LabArchetype } from '@/types';
import { toast } from 'sonner';

/**
 * Interface for Course Laboratory
 * Adhering to VCTP-UI-STU-COURSE-DETAILS-01: Direct Course -> Laboratories
 */
export interface CourseLabItem {
  id: string;
  orderIndex: number;
  code: string;
  name: string;
  description: string;
  archetype: LabArchetype;
  mode: 'individual' | 'group';
  status: 'completed' | 'in_progress' | 'not_started' | 'overdue' | 'upcoming';
  difficulty: 'مبتدئ' | 'متوسط' | 'متقدم';
  estimatedMinutes: number;
  score?: number;
  maxScore: number;
  lastAttemptDate?: string;
  dueDate?: string;
  activeSessionId?: string;
}

/**
 * Interface for Classroom Activity (Section D)
 */
export interface ClassroomActivity {
  id: string;
  title: string;
  labId: string;
  labName: string;
  instructorName: string;
  mode: 'individual' | 'group';
  instructions: string;
  status: 'active' | 'ended';
  timeRemaining?: string;
}

/**
 * Interface for Practical Attempt Log (Section F.3)
 */
export interface PracticalAttemptLog {
  id: string;
  labId: string;
  labName: string;
  attemptNumber: number;
  startedAt: string;
  durationMinutes: number;
  status: 'completed' | 'in_progress' | 'terminated';
  score?: number;
  maxScore: number;
  flagsCaptured: number;
  totalFlags: number;
  evaluatedAt?: string;
  reportSummary?: string;
}

export const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  // Primary Course Data
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Course Overview Collapsible toggle (Section B)
  const [showFullOverview, setShowFullOverview] = useState(false);

  // Laboratories View & Filter Controls (Section E)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'not_started' | 'in_progress' | 'completed' | 'overdue'>('all');
  const [sortBy, setSortBy] = useState<'order' | 'title' | 'difficulty' | 'duration'>('order');

  // Header Three-Dot Menu & Modals State (Section F)
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);

  // Selected Lab for Log Inspection (Section F.3 Level 2)
  const [selectedLabForLogs, setSelectedLabForLogs] = useState<string>('all');
  const [previewAttemptReport, setPreviewAttemptReport] = useState<PracticalAttemptLog | null>(null);

  // Classroom Activity State (Section D)
  const [classroomActivity, setClassroomActivity] = useState<ClassroomActivity | null>({
    id: 'act-sec401-jwt',
    title: 'نشاط صفي تطبيقي: كسر آليات التوثيق والرموز الرقمية (JWT)',
    labId: 'lab-jwt-02',
    labName: 'كسر آليات التوثيق وتزوير توقيع رموز JWT (SEC401-LAB02)',
    instructorName: 'د. عادل الشميري • أستاذ الأمن السيبراني المشارك',
    mode: 'individual',
    instructions:
      'يطلب المدرس من طلاب الشعبة الانضمام المباشر للبيئة المعملية، واعتراض طلب التحقق من الهوية، وتعديل خوارزمية التوقيع إلى none لتصعيد الصلاحيات إلى دور مسؤول النظام.',
    status: 'active',
    timeRemaining: 'متبقي 45 دقيقة في القاعة',
  });

  // Close Three-Dot Menu on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.header-three-dot-menu')) {
        setIsHeaderMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Fetch Course Data & Labs
  useEffect(() => {
    if (!courseId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        setErrorStatus(null);
        setErrorMessage('');

        let data: any = null;
        try {
          data = await coursesApi.getAcademicCourseDetail(courseId);
        } catch {
          // Graceful fallback to course catalog if standalone or dev preview
          data = await coursesApi.getCourseById(courseId);
        }

        if (!data) {
          // If still null, generate a fallback standard academic course object
          const cleanCode = courseId.toUpperCase();
          data = {
            id: `course-${cleanCode.toLowerCase()}`,
            code: cleanCode,
            title: cleanCode.includes('201')
              ? 'الأمن السيبراني العملي واختبار الاختراق المتقدم'
              : 'أساسيات أمن تطبيقات الويب وقواعد البيانات المتقدمة',
            description:
              'مقرر جامعي تطبيقي يربط المفاهيم النظرية بالتجارب المعملية المعزولة في بيئات افتراضية واقعية تشمل خوادم الويب وقواعد البيانات ونظم الدفاع والحماية.',
            credit_hours: 3,
            academic_level: 'المستوى الثالث / الرابع',
            department: 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب',
            academic_year: '2026-2027',
            term: 'الفصل الأول',
            section_code: 'SEC-A1',
            instructors: [
              {
                id: 'inst-1',
                name: 'د. عادل الشميري',
                job_title: 'أستاذ الأمن السيبراني المشارك',
                department: 'قسم الأمن السيبراني',
              },
            ],
            educational_objectives: [
              'استيعاب المعمارية الأمنية لبروتوكولات الويب ونماذج تبادل البيانات',
              'فحص وتحليل الثغرات الشائعة (OWASP Top 10) واختبار منافذ الدخول غير المصرح بها',
              'تطبيق استراتيجيات المعالجة البرمجية الآمنة وحماية قنوات الاتصال والرموز المميزة',
            ],
            learning_outcomes: [
              'فهم وتفكيك بنية طلبات واستجابات HTTP وتحليل ترويسات الأمان وجلسات التوثيق',
              'تنفيذ استعلامات وفحوصات يدوية ومؤتمتة لكشف ثغرات حقن قواعد البيانات وتجاوز المصادقة',
              'استخدام أدوات الفحص المتقدمة وتوثيق الأدلة وصياغة تقارير التقييم الأمني المهنية',
            ],
          };
        }

        setCourse(data);
      } catch (err: any) {
        setErrorStatus(err.status || 404);
        setErrorMessage(err.message || 'تعذر تحميل بيانات المقرر الأكاديمي.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [courseId]);

  // Direct Laboratories associated with the Course (Course -> Laboratories)
  const laboratories = useMemo<CourseLabItem[]>(() => {
    return [
      {
        id: 'lab-01',
        orderIndex: 1,
        code: `${course?.code || 'CSEC'}-LAB01`,
        name: 'استكشاف واعتراض طلبات HTTP وتحليل الترويسات الأمنية',
        description:
          'فحص حركة المرور بين العميل والخادم، تعديل معلمات الطلب واعتراض الحزم عبر الوكيل المعكوس وتحليل ثغرات إدارة الجلسات.',
        archetype: 'application',
        mode: 'individual',
        status: 'completed',
        difficulty: 'مبتدئ',
        estimatedMinutes: 40,
        score: 95,
        maxScore: 100,
        lastAttemptDate: '2026-11-10',
      },
      {
        id: 'lab-02',
        orderIndex: 2,
        code: `${course?.code || 'CSEC'}-LAB02`,
        name: 'كسر آليات التوثيق وتزوير توقيع رموز JWT الرقمية',
        description:
          'تحليل بنية الرمز المميز JSON Web Token، اختبار خوارزمية none، تزوير المفاتيح العامة وتصعيد الصلاحيات للوصول إلى لوحة التحكم.',
        archetype: 'application',
        mode: 'individual',
        status: 'in_progress',
        difficulty: 'متوسط',
        estimatedMinutes: 50,
        score: 80,
        maxScore: 100,
        lastAttemptDate: '2026-11-13',
        dueDate: '2026-11-18',
        activeSessionId: 'sess-sec401-jwt',
      },
      {
        id: 'lab-03',
        orderIndex: 3,
        code: `${course?.code || 'CSEC'}-LAB03`,
        name: 'استغلال ومعالجة ثغرات حقن قواعد البيانات (SQL Injection)',
        description:
          'تنفيذ هجمات SQLi اليدوية، تجاوز بوابات الدخول، استخراج البيانات غير المصرح بها وتطبيق المعاملات المجهزة كآلية دفاعية.',
        archetype: 'terminal',
        mode: 'individual',
        status: 'completed',
        difficulty: 'متوسط',
        estimatedMinutes: 45,
        score: 90,
        maxScore: 100,
        lastAttemptDate: '2026-11-08',
      },
      {
        id: 'lab-04',
        orderIndex: 4,
        code: `${course?.code || 'CSEC'}-LAB04`,
        name: 'التدقيق الأمني المشترك لثغرات تزوير الطلبات من جانب الخادم (SSRF)',
        description:
          'سيناريو معملي جماعي مشترك يستهدف اكتشاف خدمات الشبكة الداخلية غير المرئية والتنسيق بين أعضاء الفريق للسيطرة على خادم البيانات.',
        archetype: 'network',
        mode: 'group',
        status: 'not_started',
        difficulty: 'متقدم',
        estimatedMinutes: 60,
        maxScore: 100,
        dueDate: '2026-11-22',
      },
      {
        id: 'lab-05',
        orderIndex: 5,
        code: `${course?.code || 'CSEC'}-LAB05`,
        name: 'تصليد قنوات النقل وتأمين خوادم الويب (TLS & HTTP Hardening)',
        description:
          'إعداد وتأمين شهادات SSL/TLS، تكوين ترويسات الأمان الصارمة (HSTS, CSP)، وحظر الوصول غير الآمن إلى موارد الخادم الحساسة.',
        archetype: 'desktop',
        mode: 'individual',
        status: 'not_started',
        difficulty: 'متوسط',
        estimatedMinutes: 45,
        maxScore: 100,
        dueDate: '2026-11-28',
      },
    ];
  }, [course]);

  // Practical Attempts Logs (Section F.3)
  const attemptLogs = useMemo<PracticalAttemptLog[]>(() => {
    return [
      {
        id: 'att-101',
        labId: 'lab-02',
        labName: 'كسر آليات التوثيق وتزوير توقيع رموز JWT الرقمية',
        attemptNumber: 2,
        startedAt: '2026-11-13 14:15',
        durationMinutes: 32,
        status: 'in_progress',
        score: 80,
        maxScore: 100,
        flagsCaptured: 2,
        totalFlags: 3,
        reportSummary:
          'تم اجتياز المهمة الأولى والثانية بنجاح (كسر التحقق عبر none وتعديل الدور). متبقي المهمة الثالثة الخاصة بكسر التوقيع السري الضعيف.',
      },
      {
        id: 'att-100',
        labId: 'lab-02',
        labName: 'كسر آليات التوثيق وتزوير توقيع رموز JWT الرقمية',
        attemptNumber: 1,
        startedAt: '2026-11-12 11:00',
        durationMinutes: 28,
        status: 'completed',
        score: 35,
        maxScore: 100,
        flagsCaptured: 1,
        totalFlags: 3,
        evaluatedAt: '2026-11-12 11:35',
        reportSummary: 'محاولة أولى استكشافية. تم استخراج علم المهمة الأولى فقط.',
      },
      {
        id: 'att-090',
        labId: 'lab-01',
        labName: 'استكشاف واعتراض طلبات HTTP وتحليل الترويسات الأمنية',
        attemptNumber: 1,
        startedAt: '2026-11-10 09:30',
        durationMinutes: 40,
        status: 'completed',
        score: 95,
        maxScore: 100,
        flagsCaptured: 3,
        totalFlags: 3,
        evaluatedAt: '2026-11-10 10:15',
        reportSummary: 'تسليم متكامل واجتياز لكافة مهام فحص الترويسات واعتراض الحزم.',
      },
      {
        id: 'att-080',
        labId: 'lab-03',
        labName: 'استغلال ومعالجة ثغرات حقن قواعد البيانات (SQL Injection)',
        attemptNumber: 1,
        startedAt: '2026-11-08 16:00',
        durationMinutes: 42,
        status: 'completed',
        score: 90,
        maxScore: 100,
        flagsCaptured: 2,
        totalFlags: 2,
        evaluatedAt: '2026-11-08 16:50',
        reportSummary: 'نجاح استخراج أسماء الجداول وبناء المعامل المجهز بنجاح.',
      },
    ];
  }, []);

  // Filtered Attempt Logs
  const filteredAttemptLogs = useMemo(() => {
    if (selectedLabForLogs === 'all') return attemptLogs;
    return attemptLogs.filter((log) => log.labId === selectedLabForLogs);
  }, [attemptLogs, selectedLabForLogs]);

  // Progress Calculations (Section C)
  const progressStats = useMemo(() => {
    const total = laboratories.length;
    const completed = laboratories.filter((l) => l.status === 'completed').length;
    const inProgress = laboratories.filter((l) => l.status === 'in_progress').length;
    const overdue = laboratories.filter((l) => l.status === 'overdue').length;
    const remaining = total - completed;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      inProgress,
      overdue,
      remaining,
      percentage,
    };
  }, [laboratories]);

  // Next Best Action (Section D. Case 2)
  const nextBestAction = useMemo(() => {
    const overdueLab = laboratories.find((l) => l.status === 'overdue');
    if (overdueLab) {
      return {
        lab: overdueLab,
        type: 'overdue',
        badge: 'مختبر متأخر يحتاج إلى إكمال عاجل',
        badgeClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
        reason: 'تجاوز هذا المختبر موعد تسليمه المحدد. يرجى استكمال المهام للحفاظ على تقييمك.',
        actionLabel: 'استكمال المختبر الآن',
      };
    }

    const inProgressLab = laboratories.find((l) => l.status === 'in_progress');
    if (inProgressLab) {
      return {
        lab: inProgressLab,
        type: 'in_progress',
        badge: 'مختبر قيد التنفيذ • واصل تقدمك',
        badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
        reason: 'لديك جلسة سابقة غير مكتملة في هذا المختبر. استكمل حل الأعلام المتبقية لتأكيد كفاءتك.',
        actionLabel: 'استئناف المختبر',
      };
    }

    const notStartedLab = laboratories.find((l) => l.status === 'not_started');
    if (notStartedLab) {
      return {
        lab: notStartedLab,
        type: 'available',
        badge: 'المهمة المعملية التالية في مسارك',
        badgeClass: 'bg-primary/15 text-primary border-primary/30',
        reason: 'المختبر العملي المجدول تالياً في خطة المقرر. بيئة الحاويات جاهزة للبدء.',
        actionLabel: 'بدء المختبر الآن',
      };
    }

    return null;
  }, [laboratories]);

  // Filtered Laboratories List (Section E)
  const filteredLaboratories = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return laboratories
      .filter((lab) => {
        const matchesQuery =
          !q ||
          lab.name.toLowerCase().includes(q) ||
          lab.code.toLowerCase().includes(q) ||
          lab.description.toLowerCase().includes(q);

        const matchesStatus = statusFilter === 'all' || lab.status === statusFilter;

        return matchesQuery && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.name.localeCompare(b.name);
        if (sortBy === 'difficulty') return a.difficulty.localeCompare(b.difficulty);
        if (sortBy === 'duration') return b.estimatedMinutes - a.estimatedMinutes;
        return a.orderIndex - b.orderIndex;
      });
  }, [laboratories, searchQuery, statusFilter, sortBy]);

  // Helper for Lab Archetype Presentation
  const getArchetypeDisplay = (archetype: LabArchetype) => {
    switch (archetype) {
      case 'network':
        return {
          label: 'معمل شبكي وطوبولوجيا',
          icon: <Network className="w-3.5 h-3.5" />,
          colorClass: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
        };
      case 'desktop':
        return {
          label: 'سطح مكتب رسومي',
          icon: <Monitor className="w-3.5 h-3.5" />,
          colorClass: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
        };
      case 'application':
        return {
          label: 'تطبيقات وواجهات ويب',
          icon: <Globe className="w-3.5 h-3.5" />,
          colorClass: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
        };
      case 'terminal':
      default:
        return {
          label: 'سطر أوامر لينكس',
          icon: <Terminal className="w-3.5 h-3.5" />,
          colorClass: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
        };
    }
  };

  // Helper for Lab Status Presentation
  const getStatusDisplay = (status: CourseLabItem['status']) => {
    switch (status) {
      case 'completed':
        return {
          label: 'مكتمل بنجاح',
          badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
          icon: <CheckCircle2 className="w-3.5 h-3.5" />,
        };
      case 'in_progress':
        return {
          label: 'قيد التنفيذ',
          badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
          icon: <Clock className="w-3.5 h-3.5" />,
        };
      case 'overdue':
        return {
          label: 'متأخر',
          badgeClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30',
          icon: <AlertTriangle className="w-3.5 h-3.5" />,
        };
      case 'upcoming':
        return {
          label: 'قادم قريباً',
          badgeClass: 'bg-muted text-muted-foreground border-border',
          icon: <Lock className="w-3.5 h-3.5" />,
        };
      case 'not_started':
      default:
        return {
          label: 'متاح للبدء',
          badgeClass: 'bg-primary/10 text-primary border-primary/25',
          icon: <Play className="w-3.5 h-3.5" />,
        };
    }
  };

  // SVG Circular Indicator calculations
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressStats.percentage / 100) * circumference;

  // Handle Loading Skeleton
  if (loading) {
    return (
      <div className="space-y-6 pb-16 text-right select-none font-sans" dir="rtl">
        <Skeleton className="h-6 w-64 rounded-lg" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-64 lg:col-span-8 rounded-2xl" />
          <Skeleton className="h-64 lg:col-span-4 rounded-2xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  // 404 Not Found State
  if (!course) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4 text-right" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-500 mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-foreground">المقرر غير موجود أو تعذر تحميله</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          تأكد من صحة رمز المقرر المطلوب، أو ارجع إلى قائمة المقررات المسجلة في حسابك.
        </p>
        <Link to="/student/courses">
          <Button size="sm" className="mt-2 text-xs">
            العودة إلى مقرراتي
          </Button>
        </Link>
      </div>
    );
  }

  const primaryInstructor = course.instructors?.[0]?.name || 'د. عادل الشميري (أستاذ المقرر)';

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans antialiased rtl:text-right pb-16" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          BREADCRUMBS NAVIGATION BAR
          ──────────────────────────────────────────────────────────── */}
      <nav aria-label="مسار التنقل" className="flex items-center justify-between gap-4 border-b border-border/70 pb-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
          <Link to="/student/dashboard" className="hover:text-foreground transition-colors">
            لوحة التحكم
          </Link>
          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180 text-muted-foreground/50" />
          <Link to="/student/courses" className="hover:text-foreground transition-colors">
            مقرراتي
          </Link>
          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180 text-muted-foreground/50" />
          <span className="text-primary font-mono font-bold">{course.code}</span>
        </div>

        <Link to="/student/courses">
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <span>العودة لمقرراتي</span>
            <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
          </Button>
        </Link>
      </nav>

      {/* ────────────────────────────────────────────────────────────
          SECTION A: COURSE HEADER – رأس المقرر مع قائمة النقاط الثلاث
          ──────────────────────────────────────────────────────────── */}
      <section
        aria-label="رأس المقرر"
        className="rounded-2xl border border-border/80 bg-card p-6 sm:p-7 shadow-xs relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2 max-w-3xl">
            {/* Top Tag Row: Academic Code & Verification */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-mono font-extrabold px-3 py-1 rounded-lg bg-primary/15 text-primary border border-primary/30">
                {course.code}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>مقرر جامعي معتمد</span>
              </span>
              {course.department && (
                <span className="text-[11px] text-muted-foreground font-medium">
                  {course.department}
                </span>
              )}
            </div>

            {/* Course Title: The Most Prominent Visual Element */}
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight leading-snug">
              {course.title}
            </h1>

            {/* Short Catchphrase & Instructor Name */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs text-muted-foreground pt-0.5">
              <p className="leading-relaxed">
                مساحة عمل تطبيقية تفاعلية لاكتشاف واختبار ثغرات الأنظمة والويب في بيئات افتراضية معزولة.
              </p>
              <div className="hidden sm:block text-border">•</div>
              <div className="flex items-center gap-1.5 font-medium text-foreground shrink-0">
                <User className="w-3.5 h-3.5 text-primary" />
                <span>{primaryInstructor}</span>
              </div>
            </div>
          </div>

          {/* Three-Dot Menu Button in Header (Section F) */}
          <div className="relative header-three-dot-menu self-end md:self-center shrink-0">
            <button
              onClick={() => setIsHeaderMenuOpen(!isHeaderMenuOpen)}
              className="px-3.5 py-2 rounded-xl border border-border bg-muted/40 hover:bg-muted text-foreground font-bold text-xs flex items-center gap-2 shadow-xs transition-colors"
              title="خيارات وسجلات المقرر"
            >
              <MoreVertical className="w-4 h-4 text-primary" />
              <span>خيارات وسجلات المقرر</span>
            </button>

            {isHeaderMenuOpen && (
              <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-card border border-border shadow-2xl z-40 py-2 text-right">
                <div className="px-3 py-1.5 border-b border-border/50 text-[11px] font-bold text-muted-foreground font-mono">
                  خيارات مساحة المقرر
                </div>

                {/* 1. Academic Details */}
                <button
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    setIsDetailsModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs flex items-center gap-2.5 text-foreground hover:bg-muted/70 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-primary shrink-0" />
                  <div className="text-right">
                    <div className="font-bold">تفاصيل المقرر الأكاديمية</div>
                    <div className="text-[10px] text-muted-foreground">الوصف، الأهداف، المخرجات، والمتطلبات</div>
                  </div>
                </button>

                {/* 2. Comprehensive Report */}
                <button
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    setIsReportModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs flex items-center gap-2.5 text-foreground hover:bg-muted/70 transition-colors"
                >
                  <Award className="w-4 h-4 text-amber-500 shrink-0" />
                  <div className="text-right">
                    <div className="font-bold">التقرير الشامل للمقرر</div>
                    <div className="text-[10px] text-muted-foreground">ملخص الإنجاز، متوسط التقييم، والكفاءات</div>
                  </div>
                </button>

                {/* 3. Practical Logs & Attempts */}
                <button
                  onClick={() => {
                    setIsHeaderMenuOpen(false);
                    setSelectedLabForLogs('all');
                    setIsLogsModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-xs flex items-center gap-2.5 text-foreground hover:bg-muted/70 transition-colors"
                >
                  <History className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="text-right">
                    <div className="font-bold">سجلات التطبيقات والمحاولات</div>
                    <div className="text-[10px] text-muted-foreground">تاريخ المحاولات والتقارير المحفوظة</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          TWO-COLUMN BALANCED SECTION:
          Right/Center (7 cols): SECTION B: Course Overview (نبذة المقرر)
          Left (5 cols): SECTION C: Course Progress (مؤشر تقدم المقرر الدائري)
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION B: COURSE OVERVIEW (نبذة المقرر) */}
        <section
          aria-label="نبذة المقرر"
          className="lg:col-span-7 rounded-2xl bg-card border border-border/80 p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border/50 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                نبذة المقرر والأهداف التعليمية
              </h2>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground font-semibold">
              {course.credit_hours || 3} ساعات معتمدة
            </span>
          </div>

          {/* Overview Description */}
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {course.description ||
              'دراسة وتطبيق مفاهيم واختبارات الأمان وحماية النظم في بيئة مختبرية معزولة تربط المعارف النظرية بالتطبيق العملي الحي.'}
          </p>

          {/* 3 Main Educational Objectives with Icons */}
          <div className="space-y-2 pt-1">
            <h3 className="text-xs font-bold text-foreground">الأهداف التعليمية الرئيسية:</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  icon: <Globe className="w-4 h-4 text-amber-500" />,
                  title: 'تحليل البنية والبروتوكول',
                  desc: 'استيعاب معمارية تطبيقات الويب وفحص ترويسات وجلسات التوثيق',
                },
                {
                  icon: <Terminal className="w-4 h-4 text-emerald-500" />,
                  title: 'اكتشاف الثغرات الشائعة',
                  desc: 'تطبيق اختبارات حقن SQL، كسر JWT، وتجاوز آليات المصادقة',
                },
                {
                  icon: <Shield className="w-4 h-4 text-primary" />,
                  title: 'التصليد والدفاع في العمق',
                  desc: 'بناء المعاملات المجهزة وتطبيق الترويسات الأمنية الصارمة',
                },
              ].map((obj, i) => (
                <div key={i} className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-1">
                  <div className="flex items-center gap-2 text-foreground font-bold text-xs">
                    {obj.icon}
                    <span>{obj.title}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">{obj.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Learning Outcomes: What student can do after completing course */}
          <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <Award className="w-4 h-4" />
              <span>المخرجات التعليمية (Learning Outcomes):</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              بعد إتمام هذا المقرر، ستكون قادراً على فهم بنية تطبيقات الويب والخدمات السحابية، وتحليل طلباتها واستجاباتها واعتراض حزمها، واستخدام أدوات وتقنيات اختبار الأمان لاكتشاف الثغرات الشائعة وتقييم مخاطرها وتوثيق تقارير معالجتها باحترافية.
            </p>
          </div>
        </section>

        {/* SECTION C: COURSE PROGRESS (مؤشر تقدم المقرر الدائري) */}
        <section
          aria-label="مؤشر تقدم المقرر"
          className="lg:col-span-5 rounded-2xl bg-card border border-border/80 p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border/50 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                مؤشر تقدم المقرر
              </h2>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground font-semibold">
              إنجاز المعامل العملية
            </span>
          </div>

          {/* Circular Chart & Metrics Stack */}
          <div className="flex flex-col sm:flex-row items-center gap-6 pt-1">
            {/* SVG Circular Indicator */}
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <svg className="w-28 h-28 transform -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  className="text-muted/40 stroke-current"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  className="text-emerald-500 stroke-current transition-all duration-700 ease-out"
                  strokeWidth="8"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-extrabold font-mono text-foreground">
                  {progressStats.percentage}%
                </span>
                <span className="text-[10px] text-muted-foreground font-semibold">مكتمل</span>
              </div>
            </div>

            {/* Metrics Breakdown */}
            <div className="space-y-2.5 flex-1 w-full text-xs">
              <p className="font-bold text-foreground text-xs leading-relaxed">
                أنجزت{' '}
                <span className="text-emerald-500 font-mono font-extrabold">{progressStats.completed}</span> من أصل{' '}
                <span className="font-mono font-extrabold">{progressStats.total}</span> مختبرات عملية مقررة.
              </p>

              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/50">
                  <span className="text-muted-foreground">المختبرات المكتملة:</span>
                  <span className="font-bold text-emerald-500">{progressStats.completed}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/50">
                  <span className="text-muted-foreground">قيد التنفيذ / جارية:</span>
                  <span className="font-bold text-amber-500">{progressStats.inProgress}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/50">
                  <span className="text-muted-foreground">المختبرات المتأخرة:</span>
                  <span className={`font-bold ${progressStats.overdue > 0 ? 'text-rose-500' : 'text-muted-foreground'}`}>
                    {progressStats.overdue}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ────────────────────────────────────────────────────────────
          SECTION D: CLASSROOM ACTIVITY & NEXT ACTION (النشاط الصفي والخطوة التالية)
          ──────────────────────────────────────────────────────────── */}
      <section aria-label="النشاط الصفي والخطوة التالية">
        {classroomActivity && classroomActivity.status === 'active' ? (
          /* CASE 1: ACTIVE CLASSROOM ACTIVITY (نشاط صفي مباشر قيد الانعقاد) */
          <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-500/40 bg-gradient-to-r from-emerald-500/10 via-card to-card p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-500 shrink-0 mt-0.5">
                  <Radio className="w-6 h-6 animate-pulse" />
                </div>

                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-xs font-bold text-emerald-500 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      <span>نشاط صفي مباشر مفعّل من المدرس</span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      {classroomActivity.timeRemaining}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-primary" />
                      <span>نمط المشاركة: فردي</span>
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-extrabold text-foreground leading-snug">
                    {classroomActivity.title}
                  </h3>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <strong>توجيهات المدرس ({classroomActivity.instructorName}):</strong>{' '}
                    {classroomActivity.instructions}
                  </p>
                </div>
              </div>

              {/* Action Button to Join Classroom Activity */}
              <div className="flex items-center gap-2.5 shrink-0 self-stretch md:self-auto justify-end w-full md:w-auto">
                <Link
                  to="/student/workspace/sess-sec401-jwt"
                  className="w-full md:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-xs"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>الانضمام إلى النشاط الصفي في المختبر</span>
                </Link>
              </div>
            </div>
          </div>
        ) : nextBestAction ? (
          /* CASE 2: NO ACTIVE CLASSROOM ACTIVITY -> NEXT BEST ACTION */
          <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shrink-0 mt-0.5">
                  <Sparkles className="w-5 h-5 animate-pulse" />
                </div>

                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-xs font-bold text-primary">الخطوة التالية الموصى بها</span>
                    <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${nextBestAction.badgeClass}`}>
                      {nextBestAction.badge}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-foreground leading-snug">
                    {nextBestAction.lab.name}
                  </h3>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {nextBestAction.reason}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 self-stretch md:self-auto justify-end w-full md:w-auto">
                <Link
                  to={`/student/workspace/${nextBestAction.lab.activeSessionId || 'sess-sec401-jwt'}`}
                  className="w-full md:w-auto px-5 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{nextBestAction.actionLabel}</span>
                </Link>
              </div>
            </div>
          </div>
        ) : (
          /* CASE 3: NO PENDING TASKS */
          <div className="p-4 rounded-2xl bg-card border border-border/80 text-xs text-muted-foreground flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            <span>
              أحسنت! أتممت جميع المختبرات المتاحة لهذا المقرر بنجاح. يمكنك استعراض سجلاتك العملية السابقة أو مراجعة تقارير التقييم.
            </span>
          </div>
        )}
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION E: LABORATORIES (مختبرات المقرر - Course -> Laboratories)
          ──────────────────────────────────────────────────────────── */}
      <section aria-label="مختبرات المقرر" className="space-y-4">
        {/* Header & Controls Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border/60">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              مختبرات المقرر العملية ({laboratories.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              معامل تطبيقية تفاعلية معزولة مرتبطة مباشرة بالمقرر وفق معايير التدريب المهني
            </p>
          </div>

          {/* Search, Filter, & View Mode Switcher */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Input */}
            <div className="relative w-full sm:w-56">
              <Search className="absolute right-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="ابحث باسم المختبر..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-3 pr-8 py-1.5 text-xs rounded-xl border border-border bg-card focus:outline-none focus:ring-1 focus:ring-primary placeholder-muted-foreground"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-medium"
            >
              <option value="all">كافة الحالات</option>
              <option value="not_started">لم تبدأ</option>
              <option value="in_progress">قيد التنفيذ</option>
              <option value="completed">مكتملة</option>
              <option value="overdue">متأخرة</option>
            </select>

            {/* View Mode Toggle: Grid vs List */}
            <div className="flex items-center p-0.5 rounded-xl bg-muted border border-border">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="عرض شبكي (Grid)"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'list' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="عرض قائمة (List)"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Empty Search Results */}
        {filteredLaboratories.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-card border border-dashed border-border space-y-3">
            <Server className="w-10 h-10 text-muted-foreground mx-auto" />
            <h3 className="text-sm font-bold text-foreground">لا توجد مختبرات مطابقة لخيارات البحث أو التصفية</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              جرب تغيير معيار البحث أو أعد ضبط حالة التصفية لعرض مختبرات المقرر.
            </p>
            <Button
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              variant="outline"
              size="sm"
              className="text-xs"
            >
              إعادة ضبط الفلاتر
            </Button>
          </div>
        ) : viewMode === 'grid' ? (
          /* ────────────────────────────────────────────────────────────
              GRID VIEW: COMPACT ELEGANT LAB CARDS
              ──────────────────────────────────────────────────────────── */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredLaboratories.map((lab) => {
              const archetypeMeta = getArchetypeDisplay(lab.archetype);
              const statusMeta = getStatusDisplay(lab.status);

              return (
                <div
                  key={lab.id}
                  className="rounded-2xl bg-card border border-border/80 hover:border-primary/50 transition-all flex flex-col justify-between p-5 shadow-xs group"
                >
                  <div className="space-y-3">
                    {/* Top Badges Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-6 h-6 rounded-md bg-primary/15 text-primary font-mono font-bold text-xs flex items-center justify-center">
                          #{lab.orderIndex}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border font-bold">
                          {lab.code}
                        </span>
                      </div>

                      {/* Mode Badge: Individual vs Group */}
                      <span
                        className={`text-[10px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1 border ${
                          lab.mode === 'group'
                            ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                            : 'bg-primary/10 text-primary border-primary/20'
                        }`}
                      >
                        {lab.mode === 'group' ? <Users className="w-3 h-3" /> : <User className="w-3 h-3" />}
                        <span>{lab.mode === 'group' ? 'جماعي' : 'فردي'}</span>
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors leading-snug line-clamp-2">
                      {lab.name}
                    </h3>

                    {/* Description */}
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {lab.description}
                    </p>

                    {/* Archetype & Duration Pills */}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-lg border flex items-center gap-1 ${archetypeMeta.colorClass}`}>
                        {archetypeMeta.icon}
                        <span>{archetypeMeta.label}</span>
                      </span>

                      <span className="text-[10px] font-mono text-muted-foreground flex items-center gap-1 bg-muted/40 px-2 py-0.5 rounded-md border border-border/60">
                        <Clock className="w-3 h-3" />
                        <span>{lab.estimatedMinutes} دقيقة</span>
                      </span>
                    </div>
                  </div>

                  {/* Footer: Status, Score, & Action */}
                  <div className="pt-4 border-t border-border/50 mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      {/* Status pill */}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${statusMeta.badgeClass}`}>
                        {statusMeta.icon}
                        <span>{statusMeta.label}</span>
                      </span>

                      {/* Score or Evaluation */}
                      {lab.score !== undefined && (
                        <span className="text-[11px] font-mono font-bold text-foreground">
                          الدرجة: {lab.score}/{lab.maxScore}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={lab.activeSessionId ? `/student/workspace/${lab.activeSessionId}` : '/student/workspace/sess-sec401-jwt'}
                        className="flex-1 py-2 px-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs"
                      >
                        {lab.status === 'completed' ? (
                          <span>مراجعة المعمل</span>
                        ) : lab.status === 'in_progress' ? (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>استئناف المعمل</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>بدء المعمل</span>
                          </>
                        )}
                        <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                      </Link>

                      {/* Specific Lab Attempts Button */}
                      <button
                        onClick={() => {
                          setSelectedLabForLogs(lab.id);
                          setIsLogsModalOpen(true);
                        }}
                        className="p-2 rounded-xl border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="سجل محاولات هذا المختبر"
                      >
                        <History className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ────────────────────────────────────────────────────────────
              LIST VIEW: COMPACT HORIZONTAL ROWS
              ──────────────────────────────────────────────────────────── */
          <div className="space-y-2.5">
            {filteredLaboratories.map((lab) => {
              const archetypeMeta = getArchetypeDisplay(lab.archetype);
              const statusMeta = getStatusDisplay(lab.status);

              return (
                <div
                  key={lab.id}
                  className="p-4 rounded-2xl bg-card border border-border/80 hover:border-primary/50 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-primary/15 text-primary font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      #{lab.orderIndex}
                    </span>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border font-bold">
                          {lab.code}
                        </span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-lg border flex items-center gap-1 ${archetypeMeta.colorClass}`}>
                          {archetypeMeta.icon}
                          <span>{archetypeMeta.label}</span>
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {lab.mode === 'group' ? '• نمط جماعي' : '• نمط فردي'}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-foreground truncate">
                        {lab.name}
                      </h3>

                      <p className="text-xs text-muted-foreground line-clamp-1 max-w-xl">
                        {lab.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end md:self-auto">
                    <div className="text-right font-mono text-xs hidden sm:block">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1 ${statusMeta.badgeClass}`}>
                        {statusMeta.icon}
                        <span>{statusMeta.label}</span>
                      </span>
                      {lab.score !== undefined && (
                        <div className="text-[10px] text-muted-foreground pt-0.5 font-bold">
                          الدرجة: {lab.score}/{lab.maxScore}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={lab.activeSessionId ? `/student/workspace/${lab.activeSessionId}` : '/student/workspace/sess-sec401-jwt'}
                        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs"
                      >
                        <span>{lab.status === 'completed' ? 'استعراض' : 'فتح المعمل'}</span>
                        <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                      </Link>

                      <button
                        onClick={() => {
                          setSelectedLabForLogs(lab.id);
                          setIsLogsModalOpen(true);
                        }}
                        className="p-2 rounded-xl border border-border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="سجل محاولات هذا المختبر"
                      >
                        <History className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ────────────────────────────────────────────────────────────
          MODAL 1: ACADEMIC DETAILS MODAL (Section F.1)
          ──────────────────────────────────────────────────────────── */}
      {isDetailsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-primary" />
                <h3 className="text-base font-bold text-foreground">
                  تفاصيل المقرر الأكاديمية الكاملة ({course.code})
                </h3>
              </div>
              <button
                onClick={() => setIsDetailsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="font-bold text-foreground text-sm">{course.title}</h4>
                <p className="text-muted-foreground leading-relaxed mt-1">
                  {course.description}
                </p>
              </div>

              {/* Objectives */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
                <h5 className="font-bold text-foreground">الأهداف الأكاديمية للمقرر:</h5>
                <ul className="space-y-1.5 list-disc list-inside text-muted-foreground leading-relaxed">
                  {(course.educational_objectives || [
                    'استيعاب بروتوكولات ونماذج أمن طبقة التطبيقات',
                    'تحليل واستغلال ثغرات OWASP Top 10',
                    'تطبيق تقنيات التصليد وحماية المدخلات والمعاملات المجهزة',
                  ]).map((obj: string, i: number) => (
                    <li key={i}>{obj}</li>
                  ))}
                </ul>
              </div>

              {/* Learning Outcomes */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
                <h5 className="font-bold text-foreground">مخرجات التعلم المستهدفة (Learning Outcomes):</h5>
                <ul className="space-y-1.5 list-disc list-inside text-muted-foreground leading-relaxed">
                  {(course.learning_outcomes || [
                    'فهم بنية طلبات واستجابات HTTP وتحليل ترويسات الأمان',
                    'تنفيذ فحوصات كشف حقن قواعد البيانات وتجاوز المصادقة',
                    'استخدام أدوات الفحص المتقدمة وتوثيق الأدلة الجنائية',
                  ]).map((out: string, i: number) => (
                    <li key={i}>{out}</li>
                  ))}
                </ul>
              </div>

              {/* Administrative Info Grid */}
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] p-3 rounded-xl bg-muted/30 border border-border">
                <div>
                  <span className="text-muted-foreground">القسم: </span>
                  <span className="text-foreground">{course.department || 'الأمن السيبراني'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">الساعات: </span>
                  <span className="text-foreground">{course.credit_hours || 3} معتمدة</span>
                </div>
                <div>
                  <span className="text-muted-foreground">الشعبة: </span>
                  <span className="text-primary font-bold">{course.section_code || 'SEC-A1'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">أستاذ المقرر: </span>
                  <span className="text-foreground">{primaryInstructor}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-border/50">
              <Button onClick={() => setIsDetailsModalOpen(false)} size="sm" variant="outline" className="text-xs">
                إغلاق
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          MODAL 2: COMPREHENSIVE COURSE REPORT (Section F.2)
          ──────────────────────────────────────────────────────────── */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-foreground">
                  التقرير الشامل للمقرر • {course.code}
                </h3>
              </div>
              <button
                onClick={() => setIsReportModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-muted/40 border border-border text-center space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">إجمالي المعامل</span>
                  <div className="text-base font-bold font-mono text-foreground">{progressStats.total}</div>
                </div>
                <div className="p-3 rounded-xl bg-muted/40 border border-border text-center space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">المكتملة</span>
                  <div className="text-base font-bold font-mono text-emerald-500">{progressStats.completed}</div>
                </div>
                <div className="p-3 rounded-xl bg-muted/40 border border-border text-center space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">متوسط التقييم</span>
                  <div className="text-base font-bold font-mono text-primary">92.5%</div>
                </div>
                <div className="p-3 rounded-xl bg-muted/40 border border-border text-center space-y-0.5">
                  <span className="text-[10px] text-muted-foreground">ساعات التطبيق</span>
                  <div className="text-base font-bold font-mono text-foreground">3.5 ساعة</div>
                </div>
              </div>

              {/* Competencies Verified */}
              <div className="p-4 rounded-xl bg-muted/30 border border-border space-y-3">
                <h4 className="text-xs font-bold text-foreground">الكفاءات العملية المحققة (NICE Framework):</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">فحص واعتراض بروتوكول HTTP وأمن الترويسات</span>
                    <span className="text-emerald-500 font-bold font-mono">متقن (95%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="w-[95%] h-full bg-emerald-500 rounded-full" />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-muted-foreground">استكشاف ثغرات حقن قواعد البيانات واستخراج الأعلام</span>
                    <span className="text-emerald-500 font-bold font-mono">متقن (90%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="w-[90%] h-full bg-emerald-500 rounded-full" />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-muted-foreground">كسر خوارزميات التوقيع الرقمي JWT وتجاوز التوثيق</span>
                    <span className="text-amber-500 font-bold font-mono">قيد الإنجاز (80%)</span>
                  </div>
                  <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="w-[80%] h-full bg-amber-500 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Policy note */}
              <div className="p-3 rounded-xl bg-muted/20 border border-border text-[11px] text-muted-foreground leading-relaxed">
                <strong>ملاحظة الاعتماد الأكاديمي:</strong> كافة النتائج والمؤشرات الواردة في هذا التقرير مبنية على أدلة عملية حقيقية وتسليمات أعلام رقمية خضعت للتقييم الآلي المعتمد بالمنصة.
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border/50">
              <Button
                onClick={() => {
                  window.print();
                  toast.success('جاري تجهيز تقرير المقرر للطباعة...');
                }}
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة التقرير</span>
              </Button>
              <Button onClick={() => setIsReportModalOpen(false)} size="sm" className="text-xs">
                إغلاق
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          MODAL 3: PRACTICAL EXECUTION LOGS & ATTEMPTS (Section F.3)
          ──────────────────────────────────────────────────────────── */}
      {isLogsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-emerald-500" />
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    سجلات التطبيقات العملية والمحاولات التاريخية
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    توثيق تاريخي زمني لجميع محاولات الطالب دون استبدال أو حذف السجلات السابقة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLogsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter by Lab Selector (Section F.3 Levels 1 & 2) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border text-xs">
              <span className="font-bold text-foreground">تصفية السجل حسب المختبر:</span>
              <select
                value={selectedLabForLogs}
                onChange={(e) => setSelectedLabForLogs(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-medium"
              >
                <option value="all">كافة مختبرات المقرر (السجل الشامل)</option>
                {laboratories.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.code}: {lab.name}
                  </option>
                ))}
              </select>
            </div>

            {/* List of Attempts */}
            <div className="space-y-3">
              {filteredAttemptLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-xl bg-muted/30 border border-border/70 hover:bg-muted/50 transition-colors space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-mono font-bold">
                        المحاولة #{log.attemptNumber}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-foreground">{log.labName}</h4>
                    </div>

                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span className="text-muted-foreground">{log.startedAt}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 border border-emerald-500/20 font-bold">
                        {log.score !== undefined ? `${log.score}/${log.maxScore}` : 'قيد التقييم'}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {log.reportSummary}
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/40 font-mono">
                    <div className="flex items-center gap-3">
                      <span>المدة: {log.durationMinutes} دقيقة</span>
                      <span>الأعلام المنجزة: {log.flagsCaptured}/{log.totalFlags}</span>
                    </div>

                    <button
                      onClick={() => setPreviewAttemptReport(log)}
                      className="text-primary hover:underline font-bold flex items-center gap-1"
                    >
                      <span>معاينة التقرير التفصيلي</span>
                      <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-muted/20 border border-border text-[11px] text-muted-foreground leading-relaxed">
              <strong>سياسة حفظ السجلات:</strong> عند إعادة تطبيق أي مختبر، تنشأ محاولة جديدة مستقلة تماماً، ولا يؤدي بدء محاولة جديدة إلى استبدال أو حذف السجلات والتقارير التاريخية السابقة.
            </div>

            <div className="flex justify-end pt-2 border-t border-border/50">
              <Button onClick={() => setIsLogsModalOpen(false)} size="sm" variant="outline" className="text-xs">
                إغلاق
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          MODAL 4: ATTEMPT REPORT PREVIEW (معاينة تقرير المحاولة)
          ──────────────────────────────────────────────────────────── */}
      {previewAttemptReport && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-500" />
                <h4 className="text-sm font-bold text-foreground">
                  تقرير المحاولة #{previewAttemptReport.attemptNumber}
                </h4>
              </div>
              <button
                onClick={() => setPreviewAttemptReport(null)}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <div className="text-[11px] text-muted-foreground">المختبر:</div>
                <div className="font-bold text-foreground">{previewAttemptReport.labName}</div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-muted/40 font-mono text-[11px]">
                <div>التاريخ: {previewAttemptReport.startedAt}</div>
                <div>المدة المستغرقة: {previewAttemptReport.durationMinutes} دقيقة</div>
                <div>الأعلام: {previewAttemptReport.flagsCaptured}/{previewAttemptReport.totalFlags}</div>
                <div className="text-emerald-500 font-bold">النتيجة: {previewAttemptReport.score}/100</div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-muted-foreground">التغذية الراجعة وخلاصة المحاولة:</div>
                <div className="p-3 rounded-xl bg-muted/20 border border-border leading-relaxed text-muted-foreground">
                  {previewAttemptReport.reportSummary}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-border/50">
              <Button onClick={() => setPreviewAttemptReport(null)} size="sm" className="text-xs">
                إغلاق المعاينة
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
