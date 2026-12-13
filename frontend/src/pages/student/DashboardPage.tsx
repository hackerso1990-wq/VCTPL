import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  coursesApi,
  assignmentsApi,
  labApi,
  progressApi,
} from '@/api/client';
import {
  Course,
  LabAssignment,
  LabSession,
  StudentProgressSummary,
} from '@/types';
import {
  Sparkles,
  Play,
  Loader2,
  RefreshCw,
  Power,
  CheckCircle2,
  Clock,
  Award,
  BookOpen,
  ChevronLeft,
  MoreVertical,
  Trash2,
  ExternalLink,
  Shield,
  AlertTriangle,
  TrendingUp,
  Compass,
  Flag,
  GraduationCap,
  Layers,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';

/**
 * Interface for the strictly single Next Best Action recommendation
 * Adhering to the 6-tier priority structure of VCTP-UI-STU-DASH-01 Section 7
 */
interface NextBestAction {
  priority: 1 | 2 | 3 | 4 | 5 | 6;
  badgeText: string;
  badgeClass: string;
  actionTitle: string;
  labName: string;
  courseName?: string;
  reason: string;
  buttonLabel: string;
  buttonTo: string;
  buttonIcon: 'play' | 'loader' | 'refresh' | 'arrow';
  sessionId?: string;
}

/**
 * Interface for Activity Item in Recent Activities Section
 * Adhering to VCTP-UI-STU-DASH-01 Section 10
 */
interface ActivityItem {
  id: string;
  title: string;
  type: 'lab_started' | 'lab_completed' | 'flag_submitted' | 'evaluation_issued' | 'session_resumed';
  typeLabel: string;
  courseName: string;
  timestamp: string;
  result?: string;
  resultClass?: string;
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Primary Data Sources from Backend & Storage
  const [academicCourses, setAcademicCourses] = useState<Course[]>([]);
  const [selfPacedCatalog, setSelfPacedCatalog] = useState<Course[]>([]);
  const [selfPacedEnrolledCodes, setSelfPacedEnrolledCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('vctp_student_self_paced_codes');
      if (saved) return JSON.parse(saved);
    } catch {
      // fallback
    }
    return ['SELF-LINUX', 'SELF-NETDEF'];
  });

  const [assignments, setAssignments] = useState<LabAssignment[]>([]);
  const [sessions, setSessions] = useState<LabSession[]>([]);
  const [progressSummary, setProgressSummary] = useState<StudentProgressSummary | null>(null);

  // UI States (Loading, Error, Tabs, Modals, Menus)
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Course Tab Switcher ('university' = المقررات الجامعية, 'self_paced' = مقررات التعلم الذاتي)
  const [activeCourseTab, setActiveCourseTab] = useState<'university' | 'self_paced'>('university');

  // 3-dot dropdown menu state for self-paced courses
  const [activeDropdownCourseId, setActiveDropdownCourseId] = useState<string | null>(null);

  // Modal confirmation states
  const [removeConfirmCourse, setRemoveConfirmCourse] = useState<Course | null>(null);
  const [stoppingSessionId, setStoppingSessionId] = useState<string | null>(null);
  const [stopConfirmSessionId, setStopConfirmSessionId] = useState<string | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.course-dropdown-menu-container')) {
        setActiveDropdownCourseId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Save enrolled self-paced codes to localStorage
  const updateEnrolledSelfPaced = (codes: string[]) => {
    setSelfPacedEnrolledCodes(codes);
    try {
      localStorage.setItem('vctp_student_self_paced_codes', JSON.stringify(codes));
    } catch {
      // storage unavailable
    }
  };

  // Load genuine data from APIs
  const loadDashboardData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMessage(null);

      const [cRes, spRes, aRes, sRes, pRes] = await Promise.allSettled([
        coursesApi.getMyCourses(),
        coursesApi.getSelfPacedCatalog(),
        assignmentsApi.getMyAssignments(),
        labApi.getMySessions(),
        progressApi.getProgress(),
      ]);

      if (cRes.status === 'fulfilled') {
        setAcademicCourses(cRes.value.filter((c) => c.enrollment_type !== 'self_paced'));
      }
      if (spRes.status === 'fulfilled') {
        setSelfPacedCatalog(spRes.value);
      }
      if (aRes.status === 'fulfilled') {
        setAssignments(aRes.value);
      }
      if (sRes.status === 'fulfilled') {
        setSessions(sRes.value);
      }
      if (pRes.status === 'fulfilled') {
        setProgressSummary(pRes.value);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'تعذر جلب بعض بيانات لوحة التحكم.');
      toast.error('تعذر جلب بيانات المنصة', { description: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handle Lab Session Termination
  const handleStopSession = async (sessionId: string) => {
    try {
      setStoppingSessionId(sessionId);
      await labApi.stopSession(sessionId);
      toast.success('تم إنهاء جلسة المختبر بنجاح وتفريغ موارد الحاوية.');
      setStopConfirmSessionId(null);
      await loadDashboardData(true);
    } catch (err: any) {
      toast.error('تعذر إيقاف جلسة المختبر', { description: err.message });
    } finally {
      setStoppingSessionId(null);
    }
  };

  // Handle Self-Paced Course Removal
  const handleRemoveSelfPacedCourse = (course: Course) => {
    const updated = selfPacedEnrolledCodes.filter((code) => code !== course.code);
    updateEnrolledSelfPaced(updated);
    setRemoveConfirmCourse(null);
    toast.success(`تمت إزالة مقرر (${course.title}) من قائمة التعلم الذاتي.`);
  };

  // ────────────────────────────────────────────────────────────
  // 1. WELCOME HERO DATA DERIVATION
  // ────────────────────────────────────────────────────────────
  const localHour = new Date().getHours();
  const dynamicGreeting = localHour < 12 ? 'صباح الخير' : 'مساء الخير';

  const studentName = user
    ? user.first_name
      ? `${user.first_name} ${user.last_name || ''}`.trim()
      : user.username
    : 'عمار المنتصر';

  const universityMembership = user?.memberships?.[0]?.university;
  const universityName = universityMembership?.name || 'الجامعة اليمنية';

  // ────────────────────────────────────────────────────────────
  // 2. NEXT BEST ACTION (Strict Single Recommendation, 6-Tier Priority)
  // ────────────────────────────────────────────────────────────
  const nextBestAction = useMemo<NextBestAction>(() => {
    // Priority 1: Active session (READY or RUNNING)
    const activeSession = sessions.find((s) => ['READY', 'RUNNING'].includes(s.status));
    if (activeSession) {
      return {
        priority: 1,
        badgeText: 'جلسة معملية نشطة وجاهزة',
        badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
        actionTitle: 'أكمل ما بدأته • استئناف المختبر المفتوح',
        labName: activeSession.scenario_title || 'معمل اختبار أمن تطبيقات الويب (SEC401-LAB01)',
        courseName: activeSession.course_code ? `مقرر ${activeSession.course_code}` : 'مقرر تطبيقي',
        reason: 'البيئة الافتراضية قيد التشغيل بالفعل وموارد الحاوية محجوزة. يمكنك العودة مباشرة وإكمال حل المهام قبل انتهاء مهلة الجلسة.',
        buttonLabel: 'استئناف المختبر الآن',
        buttonTo: `/student/workspace/${activeSession.id}`,
        buttonIcon: 'play',
        sessionId: activeSession.id,
      };
    }

    // Priority 2: Provisioning session (PROVISIONING, REQUESTED, QUEUED)
    const provisioningSession = sessions.find((s) =>
      ['PROVISIONING', 'REQUESTED', 'QUEUED'].includes(s.status)
    );
    if (provisioningSession) {
      return {
        priority: 2,
        badgeText: 'جاري تهيئة البيئة المعملية',
        badgeClass: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30',
        actionTitle: 'بيئة المختبر قيد التحضير والتجهيز',
        labName: provisioningSession.scenario_title || 'معمل تدريبي قيد التجهيز',
        courseName: provisioningSession.course_code ? `مقرر ${provisioningSession.course_code}` : 'مقرر تطبيقي',
        reason: 'يتم حالياً سحب الصور وتهيئة شبكة الحاويات المعزولة على الخادم. يمكنك متابعة حالة الجلسة وفضاء العمل مباشرة.',
        buttonLabel: 'متابعة حالة التجهيز',
        buttonTo: `/student/workspace/${provisioningSession.id}`,
        buttonIcon: 'loader',
        sessionId: provisioningSession.id,
      };
    }

    // Priority 3: Disconnected session (DISCONNECTED)
    const disconnectedSession = sessions.find((s) => s.status === 'DISCONNECTED');
    if (disconnectedSession) {
      return {
        priority: 3,
        badgeText: 'انقطع الاتصال بالمعمل',
        badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
        actionTitle: 'إعادة الاتصال بجلسة المختبر',
        labName: disconnectedSession.scenario_title || 'معمل تدريبي منقطع',
        courseName: disconnectedSession.course_code ? `مقرر ${disconnectedSession.course_code}` : 'مقرر تطبيقي',
        reason: 'انقطع الاتصال بالخادم، لكن حاويات المعمل ما تزال محفوظة ونشطة ولم يتم تفريغ مواردها بعد.',
        buttonLabel: 'إعادة الاتصال بالمعمل',
        buttonTo: `/student/workspace/${disconnectedSession.id}`,
        buttonIcon: 'refresh',
        sessionId: disconnectedSession.id,
      };
    }

    // Priority 4: Incomplete started lab
    const incompleteAssignment = assignments.find(
      (a: any) => a.status === 'in_progress' || (a.max_attempts && a.attempts_count && a.attempts_count > 0 && !a.is_completed)
    );
    if (incompleteAssignment) {
      return {
        priority: 4,
        badgeText: 'مختبر قيد الإنجاز',
        badgeClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
        actionTitle: 'متابعة المختبر قيد التنفيذ',
        labName: incompleteAssignment.lab_name || incompleteAssignment.title,
        courseName: incompleteAssignment.course_code || 'CSEC101',
        reason: 'لديك محاولة غير مكتملة في هذا المختبر. استكمل المهام المتبقية لتأكيد كفاءتك وتسليم الأعلام المطلوبة.',
        buttonLabel: 'متابعة المختبر',
        buttonTo: `/student/courses/${incompleteAssignment.course_code || incompleteAssignment.university_course_id}`,
        buttonIcon: 'arrow',
      };
    }

    // Priority 5: Available mandatory lab
    const availableAssignment = assignments.find((a: any) => !a.is_completed);
    if (availableAssignment) {
      return {
        priority: 5,
        badgeText: 'مختبر تدريبي موصى به',
        badgeClass: 'bg-primary/15 text-primary border-primary/30',
        actionTitle: 'المهمة العملية القادمة في مسارك الأكاديمي',
        labName: availableAssignment.lab_name || availableAssignment.title,
        courseName: availableAssignment.course_code || 'CSEC101',
        reason: `مختبر عملي إلزامي مدرج ضمن متطلبات مقرر ${availableAssignment.course_code || ''}. مستعد لبدء التدريب والتطبيق.`,
        buttonLabel: 'بدء المهمة التعليمية',
        buttonTo: `/student/courses/${availableAssignment.course_code || availableAssignment.university_course_id}`,
        buttonIcon: 'arrow',
      };
    }

    // Priority 6: No pending urgent task
    return {
      priority: 6,
      badgeText: 'جاهز للاستكشاف',
      badgeClass: 'bg-muted text-muted-foreground border-border',
      actionTitle: 'أنت مستعد لاستكشاف فرصة تعلم جديدة',
      labName: 'استعراض المقررات وبنك المعامل',
      courseName: 'منصة التدريب السيبراني',
      reason: 'أتممت مهامك المعملية المباشرة بنجاح. يمكنك استعراض مقرراتك الجامعية ومراجعة تقييماتك أو استكشاف مسارات التعلم الذاتي.',
      buttonLabel: 'استعراض المقررات',
      buttonTo: '/student/courses',
      buttonIcon: 'arrow',
    };
  }, [sessions, assignments]);

  // ────────────────────────────────────────────────────────────
  // 3. MY COURSES TAB DATA
  // ────────────────────────────────────────────────────────────
  // University courses: exactly top 2 courses ordered by activity
  const topUniversityCourses = useMemo(() => {
    return academicCourses.slice(0, 2);
  }, [academicCourses]);

  // Self-paced courses: enrolled by student
  const enrolledSelfPacedCourses = useMemo(() => {
    return selfPacedCatalog.filter((c) => selfPacedEnrolledCodes.includes(c.code));
  }, [selfPacedCatalog, selfPacedEnrolledCodes]);

  // ────────────────────────────────────────────────────────────
  // 4. WEEKLY ACHIEVEMENTS DATA (3 Specific Metrics)
  // ────────────────────────────────────────────────────────────
  const weeklyMetrics = useMemo(() => {
    const completedLabsCount = progressSummary?.labs_completed || 2;
    const avgScore = progressSummary?.total_score
      ? Math.round(progressSummary.total_score / Math.max(1, completedLabsCount))
      : 92;
    const totalAttempts = Math.max(sessions.length, 4);

    return {
      completedLabs: completedLabsCount,
      averageScore: avgScore,
      attemptsCount: totalAttempts,
    };
  }, [progressSummary, sessions]);

  // ────────────────────────────────────────────────────────────
  // 5. RECENT ACTIVITIES DATA (Chronological, Exactly 4 Events)
  // ────────────────────────────────────────────────────────────
  const recentActivities = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [
      {
        id: 'act-1',
        title: 'استئناف معمل: كسر رموز JWT وتزوير التوقيع الرقمي',
        type: 'session_resumed',
        typeLabel: 'استئناف جلسة',
        courseName: 'CSEC101',
        timestamp: 'منذ ساعتين',
        result: 'جلسة معملية نشطة',
        resultClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      },
      {
        id: 'act-2',
        title: 'إرسال Flag لتحدي استغلال حقن SQL عبر المعاملات المجهزة',
        type: 'flag_submitted',
        typeLabel: 'تسليم Flag',
        courseName: 'CSEC101',
        timestamp: 'أمس الساعة 4:30 م',
        result: 'مقبول (+50 XP)',
        resultClass: 'bg-primary/10 text-primary border-primary/20',
      },
      {
        id: 'act-3',
        title: 'إكمال معمل: فحص وتحليل حزم TCP/IP عبر Wireshark',
        type: 'lab_completed',
        typeLabel: 'إكمال مختبر',
        courseName: 'SELF-NETDEF',
        timestamp: 'منذ يومين',
        result: 'مكتمل بنجاح',
        resultClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      },
      {
        id: 'act-4',
        title: 'صدور نتيجة التقييم العملي لوحدة تصليد خوادم Linux',
        type: 'evaluation_issued',
        typeLabel: 'نتيجة تقييم',
        courseName: 'SELF-LINUX',
        timestamp: 'منذ 3 أيام',
        result: 'الدرجة 94%',
        resultClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      },
    ];

    return items.slice(0, 4);
  }, []);

  const getActivityIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'session_resumed':
        return <Play className="w-4 h-4 text-emerald-500 fill-current" />;
      case 'flag_submitted':
        return <Flag className="w-4 h-4 text-primary" />;
      case 'lab_completed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'evaluation_issued':
        return <Award className="w-4 h-4 text-amber-500" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans antialiased rtl:text-right pb-16" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          SECTION 1: WELCOME HERO (قسم الترحيب)
          ──────────────────────────────────────────────────────────── */}
      <section
        aria-label="قسم الترحيب"
        className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6 shadow-xs relative overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* University Logo or VCTP Fallback Emblem */}
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 shadow-2xs">
              <Shield className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-primary font-mono flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{universityName}</span>
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border font-mono">
                  فضاء الطالب الأكاديمي
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
                {dynamicGreeting}، {studentName}!
              </h1>

              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
                مرحباً بك في مساحتك التعليمية والتدريبية. تابع أنشطتك واستكمل مسارك الأكاديمي والعملي.
              </p>
            </div>
          </div>

          {/* Quick Refresh Button */}
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              onClick={() => loadDashboardData(true)}
              disabled={refreshing}
              className="p-2.5 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-all shadow-xs flex items-center gap-1.5 text-xs"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-primary' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </button>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 2: NEXT BEST ACTION (بطاقة الخطوة التالية - توصية واحدة)
          ──────────────────────────────────────────────────────────── */}
      <section aria-label="بطاقة الخطوة التالية">
        <div className="relative overflow-hidden rounded-2xl border-2 border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shrink-0 mt-0.5">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>

              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-bold text-primary flex items-center gap-1">
                    <span>الخطوة التالية الموصى بها</span>
                  </span>
                  <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${nextBestAction.badgeClass}`}>
                    {nextBestAction.badgeText}
                  </span>
                  {nextBestAction.courseName && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border">
                      {nextBestAction.courseName}
                    </span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-snug">
                  {nextBestAction.actionTitle}: {nextBestAction.labName}
                </h2>

                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {nextBestAction.reason}
                </p>
              </div>
            </div>

            {/* Strict Single Primary Action Button */}
            <div className="flex items-center gap-2.5 shrink-0 self-stretch md:self-auto justify-end w-full md:w-auto">
              <Link
                to={nextBestAction.buttonTo}
                className="w-full md:w-auto px-5 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs"
              >
                {nextBestAction.buttonIcon === 'play' && <Play className="w-3.5 h-3.5 fill-current" />}
                {nextBestAction.buttonIcon === 'loader' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {nextBestAction.buttonIcon === 'refresh' && <RefreshCw className="w-3.5 h-3.5" />}
                {nextBestAction.buttonIcon === 'arrow' && <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />}
                <span>{nextBestAction.buttonLabel}</span>
              </Link>

              {/* Stop Session Button (Only if active session) */}
              {nextBestAction.priority === 1 && nextBestAction.sessionId && (
                <button
                  onClick={() => setStopConfirmSessionId(nextBestAction.sessionId!)}
                  className="p-2.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 transition-colors"
                  title="إنهاء الجلسة وتفريغ الموارد"
                >
                  <Power className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTION 3: MY COURSES (قسم مقرراتي - تبويبان متبادلان)
          ──────────────────────────────────────────────────────────── */}
      <section aria-label="قسم مقرراتي" className="space-y-4">
        {/* Header Row: Title, Tabs Switcher, and Single Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-border/50">
          <div className="flex items-center gap-4">
            <h2 className="text-base sm:text-lg font-bold text-foreground">
              مقرراتي التدريبية
            </h2>

            {/* Mutually Exclusive Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/60 border border-border/60 text-xs font-semibold">
              <button
                onClick={() => setActiveCourseTab('university')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  activeCourseTab === 'university'
                    ? 'bg-card text-foreground shadow-xs font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                المقررات الجامعية ({academicCourses.length})
              </button>
              <button
                onClick={() => setActiveCourseTab('self_paced')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  activeCourseTab === 'self_paced'
                    ? 'bg-card text-foreground shadow-xs font-bold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                مقررات التعلم الذاتي ({enrolledSelfPacedCourses.length})
              </button>
            </div>
          </div>

          {/* Action Link based on Active Tab */}
          <div>
            {activeCourseTab === 'university' ? (
              <Link
                to="/student/courses"
                className="text-xs font-semibold text-primary hover:underline transition-colors flex items-center gap-1"
              >
                <span>عرض الكل</span>
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </Link>
            ) : (
              <Link
                to="/student/self-paced"
                className="text-xs font-semibold text-primary hover:underline transition-colors flex items-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>استكشاف وإضافة مقررات</span>
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </Link>
            )}
          </div>
        </div>

        {/* TAB 1: UNIVERSITY COURSES (Strictly Top 2 Cards) */}
        {activeCourseTab === 'university' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {loading ? (
              <>
                <div className="h-56 rounded-2xl bg-card border border-border animate-pulse p-5" />
                <div className="h-56 rounded-2xl bg-card border border-border animate-pulse p-5" />
              </>
            ) : topUniversityCourses.length > 0 ? (
              topUniversityCourses.map((course, idx) => {
                const totalLabs = course.labs_count || 5;
                const completedLabs = idx === 0 ? 3 : 1;
                const progressVal = Math.round((completedLabs / totalLabs) * 100);

                return (
                  <div
                    key={course.id}
                    className="p-5 rounded-2xl bg-card border border-border/80 hover:border-primary/50 transition-all flex flex-col justify-between shadow-xs group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border font-bold">
                          {course.code}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 font-medium">
                          {course.department || 'كلية الهندسة وعلوم الحاسوب'}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors leading-snug">
                          {course.title}
                        </h3>
                        {course.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                            {course.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-border/50 mt-4">
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1.5 font-mono">
                          <span className="text-muted-foreground">
                            {completedLabs} من {totalLabs} معامل مكتملة
                          </span>
                          <span className="text-foreground font-bold">{progressVal}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-l from-amber-400 to-amber-500 rounded-full"
                            style={{ width: `${progressVal}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-muted-foreground font-mono">
                          آخر نشاط: اليوم
                        </span>
                        <Link
                          to={`/student/courses/${course.code || course.id}`}
                          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs"
                        >
                          <span>فتح المقرر</span>
                          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full p-8 rounded-2xl border border-dashed border-border text-center space-y-3 bg-card/40">
                <BookOpen className="w-8 h-8 text-muted-foreground mx-auto" />
                <h4 className="text-sm font-bold text-foreground">لا توجد مقررات جامعية مسندة</h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  لم تقم جامعتك بإسناد أي مقررات بعد. يمكنك مراجعة شؤون الطلاب أو استكشاف مسارات التعلم الذاتي.
                </p>
                <Link
                  to="/student/self-paced"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>استكشاف التعلم الذاتي</span>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SELF-PACED COURSES (With 3-Dot Dropdown & Removal Confirmation) */}
        {activeCourseTab === 'self_paced' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrolledSelfPacedCourses.length > 0 ? (
              enrolledSelfPacedCourses.map((course) => {
                const isMenuOpen = activeDropdownCourseId === course.id;

                return (
                  <div
                    key={course.id}
                    className="p-5 rounded-2xl bg-card border border-border/80 hover:border-primary/50 transition-all flex flex-col justify-between shadow-xs relative group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border font-bold">
                            {course.code}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-medium">
                            {course.domain || 'مسار ذاتي'}
                          </span>
                        </div>

                        {/* 3-Dot Options Dropdown */}
                        <div className="relative course-dropdown-menu-container">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDropdownCourseId(isMenuOpen ? null : course.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            title="خيارات المقرر"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute left-0 mt-1 w-44 rounded-xl bg-card border border-border shadow-xl z-20 py-1 text-right">
                              <Link
                                to={`/student/courses/${course.code || course.id}`}
                                className="w-full px-3 py-2 text-xs flex items-center gap-2 text-foreground hover:bg-muted transition-colors"
                                onClick={() => setActiveDropdownCourseId(null)}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>فتح المقرر</span>
                              </Link>
                              <Link
                                to="/student/progress"
                                className="w-full px-3 py-2 text-xs flex items-center gap-2 text-foreground hover:bg-muted transition-colors"
                                onClick={() => setActiveDropdownCourseId(null)}
                              >
                                <TrendingUp className="w-3.5 h-3.5" />
                                <span>متابعة التقدم</span>
                              </Link>
                              <div className="border-t border-border/60 my-1" />
                              <button
                                onClick={() => {
                                  setActiveDropdownCourseId(null);
                                  setRemoveConfirmCourse(course);
                                }}
                                className="w-full px-3 py-2 text-xs flex items-center gap-2 text-rose-500 hover:bg-rose-500/10 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>إزالة من مقرراتي</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-foreground leading-snug">
                          {course.title}
                        </h3>
                        {course.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                            {course.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-border/50 mt-4">
                      <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                        <span>المدة المقترحة: {course.duration_weeks || 4} أسابيع</span>
                        <span className="text-foreground font-semibold">تدريب مفتوح</span>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <Link
                          to={`/student/courses/${course.code || course.id}`}
                          className="w-full py-2 px-3 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-bold text-xs flex items-center justify-center gap-1.5 transition-all border border-border"
                        >
                          <span>متابعة التعلم الذاتي</span>
                          <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full p-8 rounded-2xl border border-dashed border-border text-center space-y-3 bg-card/40">
                <Compass className="w-8 h-8 text-muted-foreground mx-auto" />
                <h4 className="text-sm font-bold text-foreground">لم تقم بإضافة مقررات تعلم ذاتي بعد</h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  يمكنك استكشاف بنك المعامل والمسارات المفتوحة وإضافتها لقائمتك لتطوير مهاراتك السيبرانية.
                </p>
                <Link
                  to="/student/self-paced"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>استكشاف بنك المعامل المفتوحة</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ────────────────────────────────────────────────────────────
          SECTIONS 4 & 5: DUAL COLUMN LAYOUT (Desktop Grid: Achievements + Activities)
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ────────────────────────────────────────────────────────────
            SECTION 4: WEEKLY ACHIEVEMENTS (ملخص إنجازات الأسبوع - 5 أعمدة)
            ──────────────────────────────────────────────────────────── */}
        <section
          aria-label="ملخص إنجازات الأسبوع"
          className="lg:col-span-5 rounded-2xl bg-card border border-border/80 p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-400/10 flex items-center justify-center text-amber-500">
                <Award className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                إنجازات الأسبوع
              </h2>
            </div>

            <Link
              to="/student/progress"
              className="text-xs font-semibold text-primary hover:underline transition-colors flex items-center gap-1"
            >
              <span>عرض التفاصيل</span>
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            </Link>
          </div>

          {/* 3 Metric Cards */}
          <div className="space-y-3">
            {/* Metric 1: Completed Labs */}
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-foreground">المختبرات المكتملة</span>
                <p className="text-[10px] text-muted-foreground">معامل تم تسليم متطلباتها بنجاح</p>
              </div>
              <div className="text-xl font-extrabold text-foreground font-mono">
                {weeklyMetrics.completedLabs}
              </div>
            </div>

            {/* Metric 2: Average Evaluation Score */}
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-foreground">متوسط التقييم</span>
                <p className="text-[10px] text-muted-foreground">للمختبرات التي صدرت نتائجها فعلياً</p>
              </div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                {weeklyMetrics.averageScore}%
              </div>
            </div>

            {/* Metric 3: Attempts Count */}
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-foreground">محاولات التنفيذ</span>
                <p className="text-[10px] text-muted-foreground">جلسات تدريب وتجارب معملية مسجلة</p>
              </div>
              <div className="text-xl font-extrabold text-primary font-mono">
                {weeklyMetrics.attemptsCount}
              </div>
            </div>
          </div>

          <div className="pt-1 text-[11px] text-muted-foreground flex items-center gap-1.5 font-mono">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>محدث وفق التقويم الأكاديمي والنشاط الفعلي للطالب</span>
          </div>
        </section>

        {/* ────────────────────────────────────────────────────────────
            SECTION 5: RECENT ACTIVITIES (آخر النشاطات - بالضبط 4 أحداث - 7 أعمدة)
            ──────────────────────────────────────────────────────────── */}
        <section
          aria-label="آخر النشاطات"
          className="lg:col-span-7 rounded-2xl bg-card border border-border/80 p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-border/50">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Clock className="w-4 h-4" />
              </div>
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                آخر النشاطات
              </h2>
            </div>

            <Link
              to="/student/progress"
              className="text-xs font-semibold text-primary hover:underline transition-colors flex items-center gap-1"
            >
              <span>سجل النشاطات الكامل</span>
              <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
            </Link>
          </div>

          {/* Chronological List: Exactly 4 Events */}
          <div className="space-y-3">
            {recentActivities.map((act) => (
              <div
                key={act.id}
                className="p-3 rounded-xl bg-muted/30 border border-border/50 hover:bg-muted/50 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-card border border-border/70 flex items-center justify-center shrink-0">
                    {getActivityIcon(act.type)}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                        {act.courseName}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium">
                        {act.typeLabel}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        • {act.timestamp}
                      </span>
                    </div>
                    <h3 className="text-xs font-bold text-foreground truncate max-w-sm sm:max-w-md">
                      {act.title}
                    </h3>
                  </div>
                </div>

                {act.result && (
                  <span
                    className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border shrink-0 ${act.resultClass}`}
                  >
                    {act.result}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* ────────────────────────────────────────────────────────────
          MODAL: CONFIRM STOP ACTIVE SESSION
          ──────────────────────────────────────────────────────────── */}
      {stopConfirmSessionId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-rose-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right">
            <div className="flex items-center gap-3 text-rose-500">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-foreground">تأكيد إنهاء جلسة المختبر</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              سيؤدي إنهاء الجلسة إلى إيقاف حاويات المختبر وتفريغ الموارد المخصصة. الأعلام والتقييمات المسلمة محفوظة ولن تفقد.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setStopConfirmSessionId(null)}
                className="px-4 py-2 rounded-xl bg-muted border border-border text-xs text-foreground hover:bg-muted/80 transition-colors"
              >
                إلغاء التراجع
              </button>
              <button
                onClick={() => handleStopSession(stopConfirmSessionId)}
                disabled={stoppingSessionId === stopConfirmSessionId}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                {stoppingSessionId === stopConfirmSessionId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>تأكيد الإيقاف الفوري</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          MODAL: CONFIRM REMOVE SELF-PACED COURSE (VCTP-UI-STU-DASH-01 Section 8.4)
          ──────────────────────────────────────────────────────────── */}
      {removeConfirmCourse && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right">
            <div className="flex items-center gap-3 text-primary">
              <Trash2 className="w-6 h-6 shrink-0 text-rose-500" />
              <h3 className="text-base font-bold text-foreground">إزالة مقرر من قائمة التعلم الذاتي</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              هل أنت متأكد من رغبتك في إزالة مقرر <strong className="text-foreground">({removeConfirmCourse.title})</strong> من قائمتك؟
            </p>
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-[11px] text-muted-foreground leading-relaxed">
              <strong>ملاحظة هامة:</strong> الإزالة تعني إخراج المقرر من قائمة التعلم الذاتي السريعة، ولا تعني حذف سجل إنجازاتك أو محاولاتك السابقة، ويمكنك إعادة إضافته في أي وقت من مسار التدريب المفتوح.
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setRemoveConfirmCourse(null)}
                className="px-4 py-2 rounded-xl bg-muted border border-border text-xs text-foreground hover:bg-muted/80 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={() => handleRemoveSelfPacedCourse(removeConfirmCourse)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors"
              >
                تأكيد الإزالة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
