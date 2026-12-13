/**
 * Platform Administrator Dashboard — Home Page (VCTPL-UX-PA-001 v1.0)
 * =====================================================================
 * الصفحة الرئيسية لمدير المنصة — مركز القيادة والمراقبة المركزي.
 * مبنية وفق ترتيب الأقسام التسعة المعتمد في VCTPL-UX-PA-001:
 *   1. رأس الصفحة ومعلومات السياق
 *   2. ملخص الحالة العامة والتنبيهات الحرجة
 *   3. مؤشرات الجامعات
 *   4. مؤشرات النشاط الأكاديمي
 *   5. مؤشرات المختبرات والموارد
 *   6. حالة خدمات المنصة
 *   7. مركز التنبيهات والمشكلات
 *   8. الأنشطة والعمليات الأخيرة
 *   9. الإجراءات السريعة
 */
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  platformDashboardApi,
  universitiesApi,
  DashboardPeriodKey,
  PlatformOverviewResponse,
  PlatformLabsResourcesResponse,
  PlatformHealthResponse,
  PlatformAlertsResponse,
  PlatformActivitiesResponse,
  UniversityInfo,
} from '../../api/client';
import { AddUniversityModal } from '../../components/admin/AddUniversityModal';
import { BulkStudentImportModal } from '../../components/admin/BulkStudentImportModal';
import {
  SectionStateWrapper,
  formatTimeAr,
} from '../../components/admin/dashboard/SectionStateWrapper';
import {
  HorizontalDistributionBars,
  SimpleTrendChart,
  ExecutionRatioBar,
} from '../../components/admin/dashboard/DashboardCharts';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  FileCheck2,
  FileText,
  GraduationCap,
  HardDrive,
  Info,
  Layers,
  ListChecks,
  Monitor,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
  Users,
  XCircle,
  HelpCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const AUTO_REFRESH_MS = 30000;
const PREFS_STORAGE_KEY = 'vctp_pa_dashboard_prefs_v1';

interface DashboardPreferences {
  showUniversitiesChart: boolean;
  showAcademicCharts: boolean;
  showLabsCharts: boolean;
  showUniversitiesTable: boolean;
  showQuickActions: boolean;
}

const DEFAULT_PREFS: DashboardPreferences = {
  showUniversitiesChart: true,
  showAcademicCharts: true,
  showLabsCharts: true,
  showUniversitiesTable: true,
  showQuickActions: true,
};

function loadPrefs(): DashboardPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PREFS;
}

interface SectionState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  isStale: boolean;
  lastUpdated: string | null;
}

function initialSectionState<T>(): SectionState<T> {
  return { data: null, loading: true, error: null, isStale: false, lastUpdated: null };
}

interface KpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  sublabel?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'rose' | 'gold';
  onClick?: () => void;
  unavailable?: boolean;
}

const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  unit,
  sublabel,
  icon,
  tone = 'default',
  onClick,
  unavailable = false,
}) => {
  const toneText: Record<string, string> = {
    default: 'text-foreground',
    emerald: 'text-emerald-500 dark:text-emerald-400',
    amber: 'text-amber-500 dark:text-amber-400',
    rose: 'text-rose-500 dark:text-rose-400',
    gold: 'text-amber-600 dark:text-gold-400',
  };

  return (
    <Card
      onClick={onClick}
      className={cn(
        'p-4 border-border/80 transition-all',
        onClick && 'cursor-pointer hover:border-primary/50 hover:shadow-sm'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {icon && <div className="text-muted-foreground shrink-0">{icon}</div>}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={cn('text-2xl font-extrabold font-mono', unavailable ? 'text-muted-foreground text-base' : toneText[tone])}>
          {value}
        </span>
        {unit && !unavailable && <span className="text-xs text-muted-foreground">{unit}</span>}
      </div>
      {sublabel && <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{sublabel}</p>}
    </Card>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [attentionFilter, setAttentionFilter] = useState<
    'all' | 'alerts' | 'pending' | 'tasks' | 'events'
  >('all');

  const [nowClock, setNowClock] = useState<string>(() =>
    new Date().toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' })
  );

  const [period, setPeriod] = useState<DashboardPeriodKey>('30d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const [prefs, setPrefs] = useState<DashboardPreferences>(loadPrefs);
  const updatePref = (key: keyof DashboardPreferences) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [overview, setOverview] = useState<SectionState<PlatformOverviewResponse>>(initialSectionState);
  const [labsResources, setLabsResources] = useState<SectionState<PlatformLabsResourcesResponse>>(initialSectionState);
  const [health, setHealth] = useState<SectionState<PlatformHealthResponse>>(initialSectionState);
  const [alerts, setAlerts] = useState<SectionState<PlatformAlertsResponse>>(initialSectionState);
  const [activities, setActivities] = useState<SectionState<PlatformActivitiesResponse>>(initialSectionState);

  const [universitiesList, setUniversitiesList] = useState<UniversityInfo[]>([]);
  const [univFilter, setUnivFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [univSearch, setUnivSearch] = useState('');
  const universitiesSectionRef = useRef<HTMLDivElement>(null);

  const [isAddUnivOpen, setIsAddUnivOpen] = useState(false);
  const [importUniv, setImportUniv] = useState<UniversityInfo | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowClock(new Date().toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' }));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const fetchOverview = useCallback(async (forceRefresh = false) => {
    setOverview((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await platformDashboardApi.getOverview({
        period,
        start: period === 'custom' ? customStart : undefined,
        end: period === 'custom' ? customEnd : undefined,
        refresh: forceRefresh,
      });
      setOverview({
        data: res,
        loading: false,
        error: null,
        isStale: false,
        lastUpdated: res.measured_at,
      });
    } catch (err: any) {
      setOverview((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'تعذر جلب الإحصاءات المؤسسية والأكاديمية.',
        isStale: !!prev.data,
      }));
    }
  }, [period, customStart, customEnd]);

  const fetchLabsResources = useCallback(async () => {
    setLabsResources((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await platformDashboardApi.getLabsResources({
        period,
        start: period === 'custom' ? customStart : undefined,
        end: period === 'custom' ? customEnd : undefined,
      });
      setLabsResources({
        data: res,
        loading: false,
        error: null,
        isStale: false,
        lastUpdated: res.measured_at,
      });
    } catch (err: any) {
      setLabsResources((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'تعذر جلب مؤشرات المختبرات والموارد.',
        isStale: !!prev.data,
      }));
    }
  }, [period, customStart, customEnd]);

  const fetchHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await platformDashboardApi.getHealth();
      setHealth({
        data: res,
        loading: false,
        error: null,
        isStale: false,
        lastUpdated: res.measured_at,
      });
    } catch (err: any) {
      setHealth((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'تعذر فحص حالة الخدمات.',
        isStale: !!prev.data,
      }));
    }
  }, []);

  const fetchAlerts = useCallback(async () => {
    setAlerts((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await platformDashboardApi.getAlerts();
      setAlerts({
        data: res,
        loading: false,
        error: null,
        isStale: false,
        lastUpdated: res.measured_at,
      });
    } catch (err: any) {
      setAlerts((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'تعذر جلب التنبيهات.',
        isStale: !!prev.data,
      }));
    }
  }, []);

  const fetchActivities = useCallback(async () => {
    setActivities((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await platformDashboardApi.getActivities(10);
      setActivities({
        data: res,
        loading: false,
        error: null,
        isStale: false,
        lastUpdated: res.measured_at,
      });
    } catch (err: any) {
      setActivities((prev) => ({
        ...prev,
        loading: false,
        error: err?.message || 'تعذر جلب سجل الأنشطة.',
        isStale: !!prev.data,
      }));
    }
  }, []);

  const fetchUniversitiesDirectory = useCallback(async () => {
    try {
      const adminRes = await universitiesApi.getUniversitiesAdmin({ page_size: 50 });
      if (adminRes.ok && adminRes.universities) {
        setUniversitiesList(adminRes.universities);
      }
    } catch {
      // handled in section states
    }
  }, []);

  useEffect(() => {
    if (period === 'custom' && (!customStart || !customEnd)) return;
    fetchOverview(false);
    fetchLabsResources();
  }, [period, customStart, customEnd, fetchOverview, fetchLabsResources]);

  useEffect(() => {
    fetchHealth();
    fetchAlerts();
    fetchActivities();
    fetchUniversitiesDirectory();
  }, [fetchHealth, fetchAlerts, fetchActivities, fetchUniversitiesDirectory]);

  useEffect(() => {
    const timer = setInterval(() => {
      fetchHealth();
      fetchLabsResources();
      fetchAlerts();
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [fetchHealth, fetchLabsResources, fetchAlerts]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [location.hash]);

  const handleManualRefreshAll = async () => {
    const results = await Promise.allSettled([
      fetchOverview(true),
      fetchLabsResources(),
      fetchHealth(),
      fetchAlerts(),
      fetchActivities(),
      fetchUniversitiesDirectory(),
    ]);
    const hasFailure = results.some((r) => r.status === 'rejected');
    if (!hasFailure) {
      toast.info('تم تحديث بيانات لوحة التحكم.');
    }
  };

  const focusUniversities = (filter: 'all' | 'active' | 'suspended') => {
    setUnivFilter(filter);
    universitiesSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const filteredUniversities = universitiesList.filter((u) => {
    if (univFilter !== 'all' && u.status !== univFilter) return false;
    if (univSearch.trim()) {
      const q = univSearch.trim().toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q) ||
        (u.contact_email || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const criticalAlerts = (alerts.data?.alerts || []).filter((a) => a.severity === 'critical');
  const warningAlerts = (alerts.data?.alerts || []).filter((a) => a.severity === 'warning');
  const infoAlerts = (alerts.data?.alerts || []).filter((a) => a.severity === 'info');
  const queuedSessionsCount = labsResources.data?.sessions.queued_sessions ?? 0;
  const recentActivities = activities.data?.activities || [];

  const urgentCount = criticalAlerts.length;
  const pendingActionCount = warningAlerts.length + queuedSessionsCount;
  const newEventsCount = recentActivities.length + infoAlerts.length;

  const overallStatus = health.data?.overall_status;
  const overallBadge =
    overallStatus === 'healthy'
      ? {
          label: 'جميع الخدمات تعمل بشكل طبيعي',
          cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          iconBg: 'bg-emerald-500 text-white',
          icon: CheckCircle2,
        }
      : overallStatus === 'critical'
      ? {
          label: 'يوجد خلل خطير يتطلب تدخلاً',
          cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
          iconBg: 'bg-rose-500 text-white',
          icon: AlertOctagon,
        }
      : {
          label: 'يوجد تحذير في بعض الخدمات',
          cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
          iconBg: 'bg-amber-500 text-white',
          icon: AlertTriangle,
        };

  const OverallIcon = overallBadge.icon;

  // عناصر قسم "ما يتطلب انتباهك" مشتقة بالكامل من المصادر الحقيقية
  type AttentionItem = {
    id: string;
    kind: 'alerts' | 'pending' | 'tasks' | 'events';
    badgeText: string;
    cardTone: 'critical' | 'warning' | 'info';
    title: string;
    description: string;
    time: string;
    actionLabel: string;
    onAction: () => void;
  };

  const attentionItems: AttentionItem[] = [
    ...(alerts.data?.alerts || []).map((a) => ({
      id: `al-${a.id}`,
      kind: (a.severity === 'critical' ? 'alerts' : 'pending') as 'alerts' | 'pending',
      badgeText: a.severity === 'critical' ? 'تنبيه حرج' : a.severity === 'warning' ? 'إجراء معلق' : 'معلوماتي',
      cardTone: (a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info') as 'critical' | 'warning' | 'info',
      title: a.title,
      description: a.description,
      time: formatTimeAr(a.detected_at),
      actionLabel: a.severity === 'critical' ? 'عرض التفاصيل' : 'مراجعة الإجراء',
      onAction: () => document.getElementById(`section-${a.target_section}`)?.scrollIntoView({ behavior: 'smooth' }),
    })),
    ...recentActivities.slice(0, 4).map((act) => ({
      id: `act-${act.id}`,
      kind: 'events' as const,
      badgeText: 'حدث إداري',
      cardTone: 'info' as const,
      title: act.description,
      description: `تم تنفيذ (${act.action_label}) بواسطة ${act.actor} — النتيجة: ${act.outcome}`,
      time: formatTimeAr(act.created_at),
      actionLabel: 'عرض الجامعات',
      onAction: () => navigate('/admin/universities'),
    })),
  ];

  const visibleAttentionItems = attentionItems.filter((item) => {
    if (attentionFilter === 'all') return true;
    return item.kind === attentionFilter;
  });

  // 3 خدمات أساسية في بطاقة "ملخص الحالة التقنية"
  const topTechServices = (health.data?.services || []).filter((s) =>
    ['docker_engine', 'postgresql', 'backend_api', 'guacamole'].includes(s.id)
  ).slice(0, 3);

  return (
    <div className="space-y-7 pb-16 text-right" dir="rtl">
      {/* شريط التحكم العلوي: تحديث + آخر تحديث + محدد الفترة + تخصيص */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card/80 border border-border/70 rounded-2xl px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            onClick={handleManualRefreshAll}
            className="gap-1.5 h-8 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث</span>
          </Button>
          <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>آخر تحديث: <strong className="font-mono text-foreground">{formatTimeAr(health.lastUpdated || overview.lastUpdated)}</strong></span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-border bg-background p-0.5 gap-0.5">
            {(
              [
                { key: 'today', label: 'اليوم' },
                { key: '7d', label: 'آخر 7 أيام' },
                { key: '30d', label: 'آخر 30 يوماً' },
                { key: 'custom', label: 'مخصص' },
              ] as { key: DashboardPeriodKey; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                onClick={() => setPeriod(opt.key)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                  period === opt.key
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-8" title="تخصيص عرض الأقسام الثانوية">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تخصيص</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-3 space-y-2.5 text-right" dir="rtl">
              <p className="text-xs font-bold text-foreground">تخصيص العرض المحدود</p>
              <p className="text-[11px] text-muted-foreground">
                تبقى الحالة العامة والتنبيهات الحرجة وسلامة الخدمات ظاهرة دائماً.
              </p>
              <div className="space-y-2 pt-1 text-xs">
                {(
                  [
                    { key: 'showUniversitiesChart', label: 'رسم توزيع الجامعات' },
                    { key: 'showUniversitiesTable', label: 'دليل الجامعات السريع' },
                    { key: 'showAcademicCharts', label: 'رسوم النشاط الأكاديمي' },
                    { key: 'showLabsCharts', label: 'رسوم المختبرات والموارد' },
                    { key: 'showQuickActions', label: 'قسم الإجراءات السريعة' },
                  ] as { key: keyof DashboardPreferences; label: string }[]
                ).map((item) => (
                  <label key={item.key} className="flex items-center justify-between cursor-pointer">
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={prefs[item.key]}
                      onChange={() => updatePref(item.key)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {period === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border/60 text-xs">
          <span className="font-semibold text-foreground">النطاق الزمني المخصص:</span>
          <div className="flex items-center gap-2">
            <label className="text-muted-foreground">من:</label>
            <Input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="h-8 w-auto font-mono text-xs" dir="ltr" />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-muted-foreground">إلى:</label>
            <Input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="h-8 w-auto font-mono text-xs" dir="ltr" />
          </div>
        </div>
      )}

      {/* 1 & 2. رأس مركز المتابعة + بطاقة الحالة التقنية */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-600/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Monitor className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-foreground tracking-tight">مركز المتابعة</h1>
              <span className="text-[11px] text-muted-foreground font-mono hidden sm:inline">({nowClock})</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              نظرة شاملة على حالة المنصة وأهم الأحداث التي تتطلب انتباهك
            </p>
          </div>
        </div>

        {/* بطاقة الحالة التقنية */}
        <Card className="px-4 py-3 border-border/80 flex items-center gap-3.5 shadow-sm lg:min-w-[300px]">
          <div className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', overallBadge.iconBg)}>
            <OverallIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] text-muted-foreground block">الحالة التقنية</span>
            <span className="text-xs font-bold text-foreground block truncate">
              {health.loading && !health.data ? 'جارٍ فحص الخدمات...' : overallBadge.label}
            </span>
          </div>
        </Card>
      </div>

      {/* الصف الثلاثي الملون: عاجل | بانتظار إجراء | أحداث جديدة */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* عاجل */}
        <Card className="p-5 border-rose-500/25 bg-rose-500/[0.06] dark:bg-rose-950/20 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-3xl font-extrabold font-mono text-rose-600 dark:text-rose-400 block">
              {urgentCount}
            </span>
            <span className="text-sm font-bold text-rose-700 dark:text-rose-300 block">عاجل</span>
            <button
              onClick={() => {
                setAttentionFilter('alerts');
                document.getElementById('section-attention')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 pt-1"
            >
              <span>عرض التفاصيل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
            <AlertTriangle className="w-7 h-7" />
          </div>
        </Card>

        {/* بانتظار إجراء */}
        <Card className="p-5 border-amber-500/25 bg-amber-500/[0.07] dark:bg-amber-950/20 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-3xl font-extrabold font-mono text-amber-600 dark:text-amber-400 block">
              {pendingActionCount}
            </span>
            <span className="text-sm font-bold text-amber-700 dark:text-amber-300 block">بانتظار إجراء</span>
            <button
              onClick={() => {
                setAttentionFilter('pending');
                document.getElementById('section-attention')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 pt-1"
            >
              <span>عرض التفاصيل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock className="w-7 h-7" />
          </div>
        </Card>

        {/* أحداث جديدة */}
        <Card className="p-5 border-blue-500/25 bg-blue-500/[0.06] dark:bg-blue-950/20 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-3xl font-extrabold font-mono text-blue-600 dark:text-blue-400 block">
              {newEventsCount}
            </span>
            <span className="text-sm font-bold text-blue-700 dark:text-blue-300 block">أحداث جديدة</span>
            <button
              onClick={() => {
                setAttentionFilter('events');
                document.getElementById('section-attention')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 pt-1"
            >
              <span>عرض التفاصيل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <FileText className="w-7 h-7" />
          </div>
        </Card>
      </div>

      {/* قسم: ما يتطلب انتباهك */}
      <Card id="section-attention" className="p-5 border-border/80 space-y-4 shadow-sm scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-foreground flex items-center gap-2">
            <span className="w-1 h-5 rounded-full bg-rose-500 inline-block" />
            <span>ما يتطلب انتباهك</span>
          </h2>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: 'الكل' },
                { key: 'alerts', label: 'التنبيهات', icon: AlertTriangle, iconCls: 'text-rose-500' },
                { key: 'pending', label: 'الإجراءات المعلقة', icon: Clock, iconCls: 'text-amber-500' },
                { key: 'tasks', label: 'المهام', icon: ListChecks, iconCls: 'text-emerald-500' },
                { key: 'events', label: 'الأحداث', icon: FileText, iconCls: 'text-blue-500' },
              ] as const
            ).map((tab) => {
              const Icon = 'icon' in tab ? tab.icon : null;
              const active = attentionFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setAttentionFilter(tab.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors border',
                    active
                      ? 'bg-[#0F1E36] text-white border-[#0F1E36] dark:bg-blue-600 dark:border-blue-600 font-semibold'
                      : 'bg-background text-muted-foreground border-border hover:text-foreground'
                  )}
                >
                  {Icon && <Icon className={cn('w-3.5 h-3.5', active ? 'text-white' : ('iconCls' in tab ? tab.iconCls : ''))} />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Attention Items List */}
        {visibleAttentionItems.length === 0 ? (
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-center text-xs text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>لا توجد عناصر تتطلب انتباهك ضمن هذا التصنيف حالياً.</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleAttentionItems.slice(0, 6).map((item) => {
              const rowCls =
                item.cardTone === 'critical'
                  ? 'border-rose-500/25 bg-rose-500/[0.06] dark:bg-rose-950/20'
                  : item.cardTone === 'warning'
                  ? 'border-amber-500/25 bg-amber-500/[0.06] dark:bg-amber-950/20'
                  : 'border-blue-500/25 bg-blue-500/[0.05] dark:bg-blue-950/20';
              const pillCls =
                item.cardTone === 'critical'
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                  : item.cardTone === 'warning'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                  : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30';

              return (
                <div
                  key={item.id}
                  className={cn('rounded-xl border p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3', rowCls)}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Badge variant="outline" className={cn('text-[10px] shrink-0 mt-0.5', pillCls)}>
                      {item.badgeText}
                    </Badge>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-foreground">{item.title}</h4>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{item.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1 font-mono" dir="ltr">
                      <Clock className="w-3 h-3" />
                      {item.time}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={item.onAction}
                      className="h-7 text-[11px] gap-1 bg-background/80 border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowLeft className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-1">
          <button
            onClick={() => document.getElementById('section-universities')?.scrollIntoView({ behavior: 'smooth' })}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
          >
            <span>الانتقال إلى مركز المتابعة الكامل والمؤشرات التفصيلية</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </Card>

      {/* الصف السفلي: ملخص الحالة التقنية (يمين) + النشاط الأخير (يسار) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ملخص الحالة التقنية */}
        <Card className="p-5 border-border/80 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <span className={cn('w-2.5 h-2.5 rounded-full', overallStatus === 'healthy' ? 'bg-emerald-500' : overallStatus === 'critical' ? 'bg-rose-500' : 'bg-amber-500')} />
              <span>ملخص الحالة التقنية</span>
            </h3>
            <button
              onClick={() => document.getElementById('section-services')?.scrollIntoView({ behavior: 'smooth' })}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              تفاصيل الخدمات ←
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {topTechServices.map((srv) => {
              const ok = srv.status === 'operational';
              const down = srv.status === 'down';
              return (
                <div
                  key={srv.id}
                  className={cn(
                    'rounded-xl border p-3 flex items-center gap-2.5',
                    ok
                      ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                      : down
                      ? 'border-rose-500/30 bg-rose-500/[0.06]'
                      : 'border-amber-500/30 bg-amber-500/[0.06]'
                  )}
                >
                  <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', ok ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : down ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500')}>
                    <Server className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-foreground block truncate">{srv.id === 'docker_engine' ? 'Lab Orchestration' : srv.id === 'postgresql' ? 'Database' : 'Backend'}</span>
                    <span className={cn('text-[10px] font-medium block', ok ? 'text-emerald-600 dark:text-emerald-400' : down ? 'text-rose-500' : 'text-amber-500')}>
                      {ok ? 'متصل ومستقر' : down ? 'متوقف' : 'يحتاج مراجعة'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* النشاط الأخير */}
        <Card className="p-5 border-border/80 space-y-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span>النشاط الأخير</span>
            </h3>
            <button
              onClick={() => document.getElementById('section-activities')?.scrollIntoView({ behavior: 'smooth' })}
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-medium"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentActivities.length === 0 ? (
            <p className="text-xs text-muted-foreground py-3 text-center">لا توجد أنشطة حديثة مسجلة.</p>
          ) : (
            <div className="space-y-2">
              {recentActivities.slice(0, 2).map((act) => (
                <div key={act.id} className="rounded-xl border border-border/60 bg-muted/20 p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-bold text-foreground block truncate">{act.description}</span>
                      <span className="text-[10px] text-muted-foreground font-mono" dir="ltr">{formatTimeAr(act.created_at)}</span>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">{act.actor}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* 3. مؤشرات الجامعات */}
      <SectionStateWrapper
        id="section-universities"
        title="مؤشرات الجامعات"
        subtitle="الوضع المؤسسي للجامعات المسجلة وفق حالات P-01 و P-03 و P-04"
        icon={<Building2 className="w-4 h-4" />}
        loading={overview.loading}
        error={overview.error}
        hasData={!!overview.data}
        isStale={overview.isStale}
        lastUpdated={overview.lastUpdated}
        updateModeLabel="تحديث يدوي / عند تغيير الفترة"
        onRetry={() => fetchOverview(true)}
      >
        {overview.data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <KpiCard
                label="إجمالي الجامعات"
                value={overview.data.universities.total}
                icon={<Building2 className="w-4 h-4" />}
                onClick={() => focusUniversities('all')}
              />
              <KpiCard
                label="الجامعات النشطة"
                value={overview.data.universities.active}
                tone="emerald"
                icon={<CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                onClick={() => focusUniversities('active')}
              />
              <KpiCard
                label="الجامعات المجمدة"
                value={overview.data.universities.suspended}
                tone="amber"
                icon={<PauseCircle className="w-4 h-4 text-amber-500" />}
                onClick={() => focusUniversities('suspended')}
              />
              <KpiCard
                label="الجامعات المؤرشفة"
                value={
                  overview.data.universities.archived_supported
                    ? overview.data.universities.archived ?? 0
                    : 'غير مفعل'
                }
                unavailable={!overview.data.universities.archived_supported}
                sublabel={!overview.data.universities.archived_supported ? 'بانتظار تنفيذ P-04' : undefined}
                icon={<Archive className="w-4 h-4" />}
              />
              <KpiCard
                label="المضافة حديثاً"
                value={overview.data.universities.newly_added}
                tone="gold"
                sublabel="ضمن الفترة المختارة"
                icon={<Plus className="w-4 h-4 text-gold-400" />}
                onClick={() => focusUniversities('all')}
              />
              <KpiCard
                label="نسبة الجامعات النشطة"
                value={
                  overview.data.universities.active_percentage !== null
                    ? `${overview.data.universities.active_percentage}%`
                    : 'غير متاح'
                }
                unavailable={overview.data.universities.active_percentage === null}
                sublabel="من إجمالي الجامعات"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {prefs.showUniversitiesChart && overview.data.universities.total >= 2 && (
                <Card className="p-4 border-border/80 space-y-3">
                  <h3 className="text-xs font-bold text-foreground">توزيع الجامعات حسب الحالة التشغيلية</h3>
                  <HorizontalDistributionBars
                    items={overview.data.universities.distribution.map((d) => ({
                      id: d.status,
                      label: d.label,
                      value: d.count,
                      unit: 'جامعة',
                      colorClass: d.status === 'active' ? 'bg-emerald-500' : d.status === 'suspended' ? 'bg-amber-500' : 'bg-slate-500',
                      onClick: () => {
                        if (d.status === 'active' || d.status === 'suspended') focusUniversities(d.status);
                      },
                    }))}
                  />
                </Card>
              )}

              {prefs.showUniversitiesTable && (
                <Card
                  ref={universitiesSectionRef}
                  className={cn(
                    'p-4 border-border/80 space-y-3',
                    prefs.showUniversitiesChart && overview.data.universities.total >= 2 ? 'lg:col-span-2' : 'lg:col-span-3'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold text-foreground">دليل الجامعات السريع</h3>
                      <div className="flex items-center gap-1 text-[11px]">
                        {(['all', 'active', 'suspended'] as const).map((f) => (
                          <button
                            key={f}
                            onClick={() => setUnivFilter(f)}
                            className={cn(
                              'px-2 py-0.5 rounded-md border text-[10px]',
                              univFilter === f
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'border-border text-muted-foreground hover:text-foreground'
                            )}
                          >
                            {f === 'all' ? 'الكل' : f === 'active' ? 'النشطة' : 'المجمدة'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative w-44">
                        <Search className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-2" />
                        <Input
                          value={univSearch}
                          onChange={(e) => setUnivSearch(e.target.value)}
                          placeholder="بحث بالاسم أو الرمز..."
                          className="h-7 pr-8 text-xs"
                        />
                      </div>
                      <Button size="sm" onClick={() => setIsAddUnivOpen(true)} className="h-7 text-xs gap-1">
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة جامعة</span>
                      </Button>
                    </div>
                  </div>

                  {filteredUniversities.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">
                      لا توجد جامعات مطابقة للتصفية الحالية.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                      {filteredUniversities.map((uni) => (
                        <div
                          key={uni.id}
                          className="p-3 rounded-xl border border-border/70 bg-muted/20 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                                {uni.code}
                              </span>
                              <span className="text-xs font-bold text-foreground truncate">{uni.name}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-2">
                              <span>الطلاب: {uni.current_students_count}/{uni.student_quota}</span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-[9px]',
                                  uni.status === 'active'
                                    ? 'text-emerald-500 border-emerald-500/30'
                                    : 'text-amber-500 border-amber-500/30'
                                )}
                              >
                                {uni.status === 'active' ? 'نشطة' : 'مجمدة'}
                              </Badge>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setImportUniv(uni);
                                setIsImportOpen(true);
                              }}
                              className="h-7 px-2 text-[11px]"
                              title="استيراد طلاب (P-08)"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          </div>
        )}
      </SectionStateWrapper>

      {/* 4. مؤشرات النشاط الأكاديمي */}
      <SectionStateWrapper
        id="section-academic"
        title="مؤشرات النشاط الأكاديمي"
        subtitle="إحصاءات إجمالية بدون كشف الحسابات الفردية للطلاب أو المدربين"
        icon={<GraduationCap className="w-4 h-4" />}
        loading={overview.loading}
        error={overview.error}
        hasData={!!overview.data}
        isStale={overview.isStale}
        lastUpdated={overview.lastUpdated}
        updateModeLabel="تحديث يدوي / عند تغيير الفترة"
        onRetry={() => fetchOverview(true)}
      >
        {overview.data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3.5">
              <KpiCard
                label="الطلاب النشطون"
                value={overview.data.academic.active_students}
                tone="emerald"
                sublabel="حسابات نشطة في جامعات نشطة"
                icon={<Users className="w-4 h-4 text-emerald-500" />}
              />
              <KpiCard
                label="الطلاب الجدد"
                value={overview.data.academic.new_students}
                tone="gold"
                sublabel="أُنشئت خلال الفترة"
              />
              <KpiCard
                label="المدربون"
                value={overview.data.academic.active_instructors}
                sublabel="إجمالي الحسابات النشطة"
                icon={<GraduationCap className="w-4 h-4" />}
              />
              <KpiCard
                label="إجمالي المقررات"
                value={overview.data.academic.courses.total}
                icon={<BookOpen className="w-4 h-4" />}
              />
              <KpiCard
                label="المقررات النشطة"
                value={overview.data.academic.courses.active}
                tone="emerald"
              />
              <KpiCard
                label="المقررات المعلقة"
                value="غير معرف"
                unavailable
                sublabel="النموذج يدعم نشط/غير نشط فقط"
              />
              <KpiCard
                label="المقررات المؤرشفة"
                value="غير معرف"
                unavailable
                sublabel={`غير نشط حالياً: ${overview.data.academic.courses.inactive}`}
              />
            </div>

            {prefs.showAcademicCharts && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-4 border-border/80 space-y-3">
                  <h3 className="text-xs font-bold text-foreground">توزيع الطلاب النشطين على الجامعات</h3>
                  <HorizontalDistributionBars
                    items={overview.data.academic.students_by_university.map((u) => ({
                      id: u.university_id,
                      label: u.university_name,
                      sublabel: u.university_code,
                      value: u.active_students,
                      unit: 'طالب',
                      onClick: () => navigate('/university/students'),
                    }))}
                    emptyText="لا توجد جامعات نشطة مسجلة حالياً."
                  />
                </Card>

                <Card className="p-4 border-border/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground">اتجاه تسجيل الطلاب خلال الفترة</h3>
                    <span className="text-[10px] text-muted-foreground">عدد الحسابات المنشأة يومياً</span>
                  </div>
                  <SimpleTrendChart points={overview.data.academic.student_registration_trend} />
                </Card>
              </div>
            )}
          </div>
        )}
      </SectionStateWrapper>

      {/* 5. مؤشرات المختبرات والموارد */}
      <SectionStateWrapper
        id="section-labs"
        title="مؤشرات المختبرات والموارد"
        subtitle="التمييز بين الجلسات النشطة، البيئات العاملة، عمليات التشغيل، والموارد الفعلية"
        icon={<Terminal className="w-4 h-4" />}
        loading={labsResources.loading}
        error={labsResources.error}
        hasData={!!labsResources.data}
        isStale={labsResources.isStale}
        lastUpdated={labsResources.lastUpdated}
        updateModeLabel="تحديث تلقائي كل 30 ث"
        onRetry={fetchLabsResources}
      >
        {labsResources.data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              <KpiCard
                label="جلسات المختبرات النشطة"
                value={labsResources.data.sessions.active_sessions}
                tone="emerald"
                sublabel={`طابور: ${labsResources.data.sessions.queued_sessions} | تجهيز: ${labsResources.data.sessions.provisioning_sessions}`}
              />
              <KpiCard
                label="المختبرات قيد التشغيل"
                value={labsResources.data.sessions.running_environments}
                sublabel="بيئات/حاويات عاملة فعلياً"
              />
              <KpiCard
                label="عمليات التشغيل (الفترة)"
                value={labsResources.data.sessions.total_executions}
                sublabel="إجمالي محاولات التشغيل"
              />
              <KpiCard
                label="عمليات التشغيل الناجحة"
                value={labsResources.data.sessions.successful_executions}
                tone="emerald"
              />
              <KpiCard
                label="عمليات التشغيل الفاشلة"
                value={labsResources.data.sessions.failed_executions}
                tone={labsResources.data.sessions.failed_executions > 0 ? 'rose' : 'default'}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-4 border-border/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-primary" /> المعالج (CPU)
                  </span>
                  <Badge variant="secondary" className="text-[10px] font-mono">
                    {labsResources.data.resources.cpu.unit}
                  </Badge>
                </div>
                {labsResources.data.resources.cpu.available_to_measure ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">السعة المعتمدة للمختبرات:</span>
                      <span className="font-mono font-bold">{labsResources.data.resources.cpu.total_budget} Cores</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المستخدم/المحجوز حالياً:</span>
                      <span className="font-mono font-bold text-amber-500">{labsResources.data.resources.cpu.used} Cores</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المتاح:</span>
                      <span className="font-mono font-bold text-emerald-500">{labsResources.data.resources.cpu.available} Cores</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{labsResources.data.resources.cpu.reason || 'غير متاح'}</p>
                )}
              </Card>

              <Card className="p-4 border-border/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Server className="w-4 h-4 text-primary" /> الذاكرة (RAM)
                  </span>
                  <Badge variant="secondary" className="text-[10px] font-mono">GB</Badge>
                </div>
                {labsResources.data.resources.ram.available_to_measure ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">السعة المعتمدة للمختبرات:</span>
                      <span className="font-mono font-bold">{labsResources.data.resources.ram.total_budget_gb} GB</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المستخدم/المحجوز حالياً:</span>
                      <span className="font-mono font-bold text-amber-500">{labsResources.data.resources.ram.used_gb} GB</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المتاح:</span>
                      <span className="font-mono font-bold text-emerald-500">{labsResources.data.resources.ram.available_gb} GB</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{labsResources.data.resources.ram.reason || 'غير متاح'}</p>
                )}
              </Card>

              <Card className="p-4 border-border/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-primary" /> مساحة التخزين (Disk)
                  </span>
                  <Badge variant="secondary" className="text-[10px] font-mono">GB</Badge>
                </div>
                {labsResources.data.resources.storage.available_to_measure ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">السعة الإجمالية:</span>
                      <span className="font-mono font-bold">{labsResources.data.resources.storage.total_gb} GB</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المستخدم فعلياً:</span>
                      <span className="font-mono font-bold text-amber-500">
                        {labsResources.data.resources.storage.used_gb} GB ({labsResources.data.resources.storage.utilization_percent}%)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المتاح:</span>
                      <span className="font-mono font-bold text-emerald-500">{labsResources.data.resources.storage.available_gb} GB</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{labsResources.data.resources.storage.reason || 'غير متاح'}</p>
                )}
              </Card>
            </div>

            {prefs.showLabsCharts && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-4 border-border/80 space-y-3">
                  <h3 className="text-xs font-bold text-foreground">نسبة نجاح وفشل عمليات التشغيل (خلال الفترة)</h3>
                  <ExecutionRatioBar
                    total={labsResources.data.sessions.total_executions}
                    success={labsResources.data.sessions.successful_executions}
                    failed={labsResources.data.sessions.failed_executions}
                  />
                </Card>

                <Card className="p-4 border-border/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground">الموارد المحجوزة حالياً حسب الجامعة</h3>
                    <span className="text-[10px] text-muted-foreground">استهلاك فعلي للجلسات النشطة (لا يمثل حصة ثابتة)</span>
                  </div>
                  <HorizontalDistributionBars
                    items={labsResources.data.resources.by_university.map((u) => ({
                      id: u.university_id,
                      label: u.university_name,
                      sublabel: `${u.active_sessions} جلسة`,
                      value: u.cpu_cores,
                      unit: 'Cores',
                    }))}
                    emptyText="لا توجد جلسات مختبر تستهلك موارد حالياً."
                  />
                </Card>
              </div>
            )}

            {!labsResources.data.resources.historical_metrics_available && (
              <div className="rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground flex items-center gap-2">
                <Info className="w-4 h-4 text-primary shrink-0" />
                <span>{labsResources.data.resources.historical_metrics_note}</span>
              </div>
            )}
          </div>
        )}
      </SectionStateWrapper>

      {/* 6. حالة خدمات المنصة */}
      <SectionStateWrapper
        id="section-services"
        title="حالة خدمات المنصة"
        subtitle="فحص مباشر للمكونات الأساسية (لا تُصنف الحالة غير المعروفة على أنها سليمة)"
        icon={<Database className="w-4 h-4" />}
        loading={health.loading}
        error={health.error}
        hasData={!!health.data}
        isStale={health.isStale}
        lastUpdated={health.lastUpdated}
        updateModeLabel="تحديث تلقائي كل 30 ث"
        onRetry={fetchHealth}
      >
        {health.data && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {health.data.services.map((srv) => {
              const statusMeta =
                srv.status === 'operational'
                  ? { label: 'تعمل (Operational)', cls: 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10', icon: CheckCircle2 }
                  : srv.status === 'degraded'
                  ? { label: 'متدهورة (Degraded)', cls: 'text-amber-500 border-amber-500/30 bg-amber-500/10', icon: AlertTriangle }
                  : srv.status === 'down'
                  ? { label: 'متوقفة (Down)', cls: 'text-rose-500 border-rose-500/30 bg-rose-500/10', icon: XCircle }
                  : { label: 'غير معروفة (Unknown)', cls: 'text-slate-400 border-slate-500/30 bg-slate-500/10', icon: HelpCircle };
              const SIcon = statusMeta.icon;
              return (
                <Card key={srv.id} className="p-4 border-border/80 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">{srv.name}</span>
                    <Badge variant="outline" className={cn('text-[10px] gap-1 shrink-0', statusMeta.cls)}>
                      <SIcon className="w-3 h-3" />
                      {statusMeta.label}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{srv.details}</p>
                  <div className="text-[10px] text-muted-foreground font-mono pt-1 border-t border-border/40 flex justify-between">
                    <span>آخر فحص:</span>
                    <span dir="ltr">{formatTimeAr(srv.checked_at)}</span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </SectionStateWrapper>

      {/* 7. مركز التنبيهات والمشكلات */}
      <SectionStateWrapper
        id="section-alerts"
        title="مركز التنبيهات والمشكلات"
        subtitle="التنبيهات المشتقة من المصادر الفعلية ومرتبة حسب الأولوية (خطير ← تحذير ← معلوماتي)"
        icon={<Bell className="w-4 h-4" />}
        loading={alerts.loading}
        error={alerts.error}
        hasData={!!alerts.data}
        isStale={alerts.isStale}
        lastUpdated={alerts.lastUpdated}
        updateModeLabel="تحديث تلقائي كل 30 ث"
        onRetry={fetchAlerts}
      >
        {alerts.data && (
          <div className="space-y-3">
            {alerts.data.alerts.length === 0 ? (
              <Card className="p-5 border-border/80 text-center text-xs text-muted-foreground">
                لا توجد تنبيهات أو مشكلات نشطة حالياً.
              </Card>
            ) : (
              <div className="space-y-2.5">
                {alerts.data.alerts.map((alert) => {
                  const badgeCls =
                    alert.severity === 'critical'
                      ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                      : alert.severity === 'warning'
                      ? 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                      : 'bg-sky-500/15 text-sky-500 border-sky-500/30';
                  const sevText =
                    alert.severity === 'critical' ? 'خطير' : alert.severity === 'warning' ? 'تحذير' : 'معلوماتي';
                  return (
                    <Card key={alert.id} className="p-4 border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={cn('text-[10px]', badgeCls)}>{sevText}</Badge>
                          <Badge variant="secondary" className="text-[10px]">{alert.category_label}</Badge>
                          <span className="text-xs font-bold text-foreground">{alert.title}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">{alert.description}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-[11px] text-muted-foreground">
                        <span className="font-mono" dir="ltr">{formatTimeAr(alert.detected_at)}</span>
                        <Badge variant="outline" className="text-[10px]">جديد</Badge>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-muted-foreground">{alerts.data.note}</p>
          </div>
        )}
      </SectionStateWrapper>

      {/* 8. الأنشطة والعمليات الأخيرة */}
      <SectionStateWrapper
        id="section-activities"
        title="الأنشطة والعمليات الأخيرة"
        subtitle="ملخص منتقى لأحدث العمليات الحساسة من سجل التدقيق المعتمد (AuditLog)"
        icon={<Clock className="w-4 h-4" />}
        loading={activities.loading}
        error={activities.error}
        hasData={!!activities.data}
        isStale={activities.isStale}
        lastUpdated={activities.lastUpdated}
        updateModeLabel="تحديث يدوي"
        onRetry={fetchActivities}
      >
        {activities.data && (
          <Card className="p-4 border-border/80 space-y-3">
            {activities.data.activities.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">لا توجد أنشطة مسجلة في سجل التدقيق بعد.</p>
            ) : (
              <div className="divide-y divide-border/50">
                {activities.data.activities.map((act) => (
                  <div key={act.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px] font-mono">{act.action}</Badge>
                        <span className="font-semibold text-foreground">{act.description}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        المنفذ: <span className="font-mono text-foreground">{act.actor}</span> — الكيان: {act.entity_type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px]',
                          act.outcome === 'SUCCESS'
                            ? 'text-emerald-500 border-emerald-500/30'
                            : 'text-rose-500 border-rose-500/30'
                        )}
                      >
                        {act.outcome}
                      </Badge>
                      <span className="text-[11px] font-mono text-muted-foreground" dir="ltr">
                        {formatTimeAr(act.created_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
              المصادر المتاحة: Audit Logs (متصل) • Security Events (قيد التطوير) • Operational Logs (قيد التطوير)
            </div>
          </Card>
        )}
      </SectionStateWrapper>

      {/* 9. الإجراءات السريعة */}
      {prefs.showQuickActions && (
        <section id="section-quick-actions" className="space-y-3">
          <div className="border-b border-border/60 pb-2">
            <h2 className="text-base font-bold text-foreground">الإجراءات السريعة</h2>
            <p className="text-xs text-muted-foreground">
              اختصارات للعمليات المعتمدة؛ الإجراءات قيد التطوير موضحة بوضوح دون صفحات وهمية.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Button
              variant="outline"
              onClick={() => setIsAddUnivOpen(true)}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <Plus className="w-4 h-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">إضافة جامعة</div>
                <div className="text-[10px] text-muted-foreground">عملية P-01</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => navigate('/admin/universities')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <Building2 className="w-4 h-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">استعراض الجامعات</div>
                <div className="text-[10px] text-muted-foreground">إدارة الجامعات (P-05)</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => navigate('/admin/universities')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <Search className="w-4 h-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">البحث عن جامعة</div>
                <div className="text-[10px] text-muted-foreground">تصفية وبحث فوري</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => navigate('/admin/universities?section=operational&status=suspended')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <PauseCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">الجامعات المجمدة</div>
                <div className="text-[10px] text-muted-foreground">تصفية Suspended</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => navigate('/admin/universities?section=archived')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <Archive className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">الجامعات المؤرشفة</div>
                <div className="text-[10px] text-muted-foreground">قسم الأرشفة (P-04)</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => document.getElementById('section-services')?.scrollIntoView({ behavior: 'smooth' })}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right"
            >
              <Layers className="w-4 h-4 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">مراقبة المنصة</div>
                <div className="text-[10px] text-muted-foreground">الخدمات والموارد</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => toast.info('صفحة الأحداث الأمنية التفصيلية (Security Events) قيد التطوير.')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right opacity-80"
            >
              <ShieldAlert className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">الأحداث الأمنية</div>
                <div className="text-[10px] text-muted-foreground">قيد التطوير</div>
              </div>
            </Button>

            <Button
              variant="outline"
              onClick={() => toast.info('صفحة إعدادات المنصة المركزية قيد التطوير كصفحة مستقلة.')}
              className="h-auto py-3 px-3 justify-start gap-2.5 text-right opacity-80"
            >
              <Settings className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground">إعدادات المنصة</div>
                <div className="text-[10px] text-muted-foreground">قيد التطوير</div>
              </div>
            </Button>
          </div>
        </section>
      )}

      {/* Modals */}
      <AddUniversityModal
        isOpen={isAddUnivOpen}
        onClose={() => setIsAddUnivOpen(false)}
        onSuccess={() => {
          fetchOverview(true);
          fetchActivities();
          fetchUniversitiesDirectory();
        }}
      />

      <BulkStudentImportModal
        isOpen={isImportOpen}
        onClose={() => {
          setIsImportOpen(false);
          setImportUniv(null);
        }}
        university={importUniv}
        onSuccess={() => {
          fetchOverview(true);
          fetchUniversitiesDirectory();
        }}
      />
    </div>
  );
};
