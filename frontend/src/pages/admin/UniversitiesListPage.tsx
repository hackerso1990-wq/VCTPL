/**
 * UniversitiesListPage — VCTPL-UX-PA-002 (Grid & Table View)
 * ============================================================
 * صفحة إدارة واستعراض الجامعات لمدير المنصة:
 * - بطاقات إحصائية عليا مع مؤشرات مرئية
 * - شريط "الجامعات التي تتطلب انتباهك" المشتق من البيانات الفعلية
 * - تبويبات تصفية (جميع الجامعات / النشطة / المجمدة / المؤرشفة المستقلة)
 * - بحث فوري + ترتيب + تبديل بين عرض البطاقات (Grid) وعرض الجدول (Table)
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  Users,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  PauseCircle,
  Archive,
  AlertTriangle,
  ArrowLeft,
  LayoutGrid,
  List,
  Eye,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { universitiesApi } from '../../api/client';
import { AddUniversityModal } from '../../components/admin/AddUniversityModal';
import { formatTimeAr } from '../../components/admin/dashboard/SectionStateWrapper';

function MiniSparkline({ colorClass }: { colorClass: string }) {
  return (
    <svg viewBox="0 0 120 28" className={cn('w-full h-7 opacity-75', colorClass)} fill="none">
      <path
        d="M2 22 C 18 18, 28 24, 42 15 C 56 8, 70 19, 86 11 C 98 6, 110 10, 118 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const UniversitiesListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSection = (searchParams.get('section') as 'operational' | 'archived' | 'all') || 'all';
  const initialStatus = searchParams.get('status') || 'all';

  const [section, setSection] = useState<'operational' | 'archived' | 'all'>(initialSection);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [search, setSearch] = useState<string>(searchParams.get('search') || '');
  const [sortBy, setSortBy] = useState<string>('name');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [universities, setUniversities] = useState<any[]>([]);
  const [stats, setStats] = useState<{
    total_universities: number;
    active_universities: number;
    suspended_universities: number;
    archived_universities: number;
    newly_added_30d: number;
    total_active_students: number;
    total_active_instructors: number;
    total_courses: number;
  } | null>(null);

  const [isAddOpen, setIsAddOpen] = useState(false);

  const fetchUniversities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await universitiesApi.getUniversitiesAdmin({
        search: search.trim() || undefined,
        section,
        status: section !== 'archived' && statusFilter !== 'all' ? statusFilter : undefined,
        sort: sortBy,
        page_size: 100,
      });
      setUniversities(res.universities || []);
      if (res.stats) setStats(res.stats);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل قائمة الجامعات.');
    } finally {
      setLoading(false);
    }
  }, [search, section, statusFilter, sortBy]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchUniversities();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchUniversities]);

  const applyTab = (tab: 'all' | 'active' | 'suspended' | 'archived') => {
    if (tab === 'archived') {
      setSection('archived');
      setStatusFilter('all');
      setSearchParams({ section: 'archived' }, { replace: true });
    } else if (tab === 'all') {
      setSection('all');
      setStatusFilter('all');
      setSearchParams({}, { replace: true });
    } else {
      setSection('operational');
      setStatusFilter(tab);
      setSearchParams({ section: 'operational', status: tab }, { replace: true });
    }
  };

  const activeTab: 'all' | 'active' | 'suspended' | 'archived' =
    section === 'archived'
      ? 'archived'
      : statusFilter === 'active'
      ? 'active'
      : statusFilter === 'suspended'
      ? 'suspended'
      : 'all';

  // الجامعات التي تتطلب الانتباه (مجمدة أو استنفدت >= 90% من سعة الطلاب)
  const attentionUniversities = universities.filter(
    (u) =>
      u.status === 'suspended' ||
      (u.student_quota > 0 && u.current_students_count / u.student_quota >= 0.9)
  );

  const getStatusBadge = (status: string) => {
    if (status === 'active') {
      return {
        label: 'نشطة',
        dot: 'bg-emerald-500',
        cls: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
      };
    }
    if (status === 'suspended') {
      return {
        label: 'مجمدة',
        dot: 'bg-amber-500',
        cls: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25',
      };
    }
    return {
      label: 'مؤرشفة',
      dot: 'bg-slate-400',
      cls: 'text-slate-500 dark:text-slate-400 bg-slate-500/10 border-slate-500/25',
    };
  };

  return (
    <div className="space-y-6 pb-16 text-right" dir="rtl">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground tracking-tight">إدارة الجامعات</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            نظرة شاملة على الجامعات المسجلة في المنصة
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={fetchUniversities} className="gap-1.5 h-9">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث البيانات</span>
          </Button>
          <Button
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="gap-1.5 h-9 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة جامعة جديدة</span>
          </Button>
        </div>
      </div>

      {/* 2. Top 4 KPI Cards with Sparkline */}
      {stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card
            onClick={() => applyTab('all')}
            className="p-4 border-border/80 cursor-pointer hover:border-blue-500/40 transition-all space-y-2"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-2xl font-extrabold font-mono text-foreground block">
                  {stats.total_universities}
                </span>
                <span className="text-xs text-muted-foreground">إجمالي الجامعات</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
            </div>
            <MiniSparkline colorClass="text-blue-500" />
          </Card>

          <Card
            onClick={() => applyTab('suspended')}
            className="p-4 border-border/80 cursor-pointer hover:border-amber-500/40 transition-all space-y-2"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-2xl font-extrabold font-mono text-foreground block">
                  {stats.suspended_universities}
                </span>
                <span className="text-xs text-muted-foreground">مجمدة</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <PauseCircle className="w-5 h-5" />
              </div>
            </div>
            <MiniSparkline colorClass="text-amber-500" />
          </Card>

          <Card
            onClick={() => applyTab('archived')}
            className="p-4 border-border/80 cursor-pointer hover:border-purple-500/40 transition-all space-y-2"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-2xl font-extrabold font-mono text-foreground block">
                  {stats.archived_universities}
                </span>
                <span className="text-xs text-muted-foreground">مؤرشفة</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Archive className="w-5 h-5" />
              </div>
            </div>
            <MiniSparkline colorClass="text-purple-500" />
          </Card>

          <Card className="p-4 border-border/80 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-2xl font-extrabold font-mono text-foreground block">
                  {stats.total_active_students}
                </span>
                <span className="text-xs text-muted-foreground">الطلاب النشطون</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <MiniSparkline colorClass="text-emerald-500" />
          </Card>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4 space-y-2">
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-full" />
            </Card>
          ))}
        </div>
      ) : null}

      {/* 3. Alert Bar: الجامعات التي تتطلب انتباهك */}
      {attentionUniversities.length > 0 && (
        <Card className="px-4 py-3 border-amber-500/30 bg-amber-500/[0.06] dark:bg-amber-950/20 flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              الجامعات التي تتطلب انتباهك ({attentionUniversities.length}):
            </span>
            {attentionUniversities.slice(0, 2).map((u) => (
              <Link
                key={u.id}
                to={`/admin/universities/${u.id}`}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>
                  {u.status === 'suspended'
                    ? `جامعة ${u.name} مجمدة`
                    : `جامعة ${u.name} اقتربت من الحد الأقصى للطلاب (${u.current_students_count}/${u.student_quota})`}
                </span>
              </Link>
            ))}
          </div>
          <button
            onClick={() => applyTab('suspended')}
            className="text-blue-600 dark:text-blue-400 hover:underline font-semibold inline-flex items-center gap-1 shrink-0"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </Card>
      )}

      {/* 4. Filter Pills + Search + Sort + Grid/Table View Toggle */}
      <Card className="p-3.5 border-border/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: `جميع الجامعات (${stats?.total_universities ?? universities.length})` },
              { key: 'active', label: `النشطة (${stats?.active_universities ?? 0})` },
              { key: 'suspended', label: `المجمدة (${stats?.suspended_universities ?? 0})` },
              { key: 'archived', label: `المؤرشفة (${stats?.archived_universities ?? 0})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => applyTab(t.key)}
              className={cn(
                'px-3 py-1.5 rounded-xl text-xs font-medium transition-colors border',
                activeTab === t.key
                  ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-sm'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search + Sort + View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="البحث عن جامعة..."
              className="pr-9 h-9 text-xs"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-xs text-foreground"
            aria-label="الترتيب حسب"
          >
            <option value="name">ترتيب حسب الاسم الأبجدي</option>
            <option value="-created_at">الأحدث إنشاءً</option>
            <option value="created_at">الأقدم إنشاءً</option>
            <option value="-students">الأكثر طلاباً</option>
            <option value="-courses">الأكثر مقررات</option>
            <option value="-resources">الأعلى استهلاكاً للموارد</option>
            <option value="status">الحالة التشغيلية</option>
          </select>

          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-1.5 rounded-md transition-colors',
                viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-foreground'
              )}
              title="عرض البطاقات"
              aria-label="عرض البطاقات"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                'p-1.5 rounded-md transition-colors',
                viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-muted-foreground hover:text-foreground'
              )}
              title="عرض الجدول"
              aria-label="عرض الجدول"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* 5. Content States: Loading / Error / Empty / Grid / Table */}
      {loading && universities.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-6 space-y-3 flex flex-col items-center">
              <Skeleton className="w-14 h-14 rounded-2xl" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="p-6 border-destructive/40 bg-destructive/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-destructive">تعذر تحميل قائمة الجامعات</p>
              <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={fetchUniversities} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </Button>
        </Card>
      ) : universities.length === 0 ? (
        <Card className="p-10 text-center space-y-2 border-border/80">
          <Building2 className="w-10 h-10 text-muted-foreground mx-auto opacity-60" />
          <p className="text-sm font-bold text-foreground">
            {search
              ? 'لا توجد نتائج مطابقة لبحثك'
              : activeTab === 'archived'
              ? 'لا توجد جامعات مؤرشفة حالياً'
              : 'لا توجد جامعات مسجلة'}
          </p>
          <p className="text-xs text-muted-foreground">
            {search
              ? 'جرّب تعديل كلمات البحث أو مسح التصفية.'
              : 'يمكنك إضافة جامعة جديدة عبر زر «إضافة جامعة جديدة».'}
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW (Centered Cards matching uploaded design) */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {universities.map((uni) => {
            const st = getStatusBadge(uni.status);
            return (
              <Card
                key={uni.id}
                className="p-5 border-border/80 hover:border-blue-500/40 hover:shadow-md transition-all flex flex-col items-center text-center justify-between gap-4"
              >
                <div className="space-y-2.5 w-full flex flex-col items-center">
                  {/* University Logo */}
                  <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center overflow-hidden">
                    {uni.logo_url ? (
                      <img src={uni.logo_url} alt={uni.name} className="w-full h-full object-cover" />
                    ) : (
                      <Building2 className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>

                  {/* Name & Code */}
                  <div className="space-y-0.5 w-full">
                    <h3 className="text-sm font-extrabold text-foreground line-clamp-1">{uni.name}</h3>
                    <span className="text-[11px] font-mono text-muted-foreground block" dir="ltr">
                      {uni.code}
                    </span>
                  </div>

                  {/* Status Pill */}
                  <Badge variant="outline" className={cn('text-[11px] gap-1.5 px-2.5 py-0.5', st.cls)}>
                    <span className={cn('w-2 h-2 rounded-full', st.dot)} />
                    {st.label}
                  </Badge>

                  {/* Compact Summary (no individual accounts) */}
                  <div className="w-full pt-2 border-t border-border/50 grid grid-cols-3 gap-1 text-[11px] text-muted-foreground">
                    <div title="الطلاب النشطون">
                      <span className="font-mono font-bold text-foreground block">{uni.current_students_count}</span>
                      <span>طالب</span>
                    </div>
                    <div title="المدربون">
                      <span className="font-mono font-bold text-foreground block">{uni.active_instructors_count ?? 0}</span>
                      <span>مدرب</span>
                    </div>
                    <div title="المقررات">
                      <span className="font-mono font-bold text-foreground block">{uni.courses_count ?? 0}</span>
                      <span>مقرر</span>
                    </div>
                  </div>
                </div>

                <Link to={`/admin/universities/${uni.id}`} className="w-full">
                  <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs h-8 border-border hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400">
                    <Eye className="w-3.5 h-3.5" />
                    <span>عرض التفاصيل</span>
                  </Button>
                </Link>
              </Card>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW (matching bottom half of uploaded design) */
        <Card className="border-border/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-muted/50 border-b border-border/70 text-muted-foreground">
                <tr>
                  <th className="py-3 px-4 font-semibold">الجامعة</th>
                  <th className="py-3 px-4 font-semibold">المعرف الداخلي</th>
                  <th className="py-3 px-4 font-semibold">الحالة التشغيلية</th>
                  <th className="py-3 px-4 font-semibold">الطلاب النشطون</th>
                  <th className="py-3 px-4 font-semibold">عدد المقررات</th>
                  <th className="py-3 px-4 font-semibold">المدربون</th>
                  <th className="py-3 px-4 font-semibold">نسبة استخدام الموارد</th>
                  <th className="py-3 px-4 font-semibold">تاريخ الإنشاء</th>
                  <th className="py-3 px-4 font-semibold text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {universities.map((uni) => {
                  const st = getStatusBadge(uni.status);
                  const resPct = uni.resource_usage_percent;
                  return (
                    <tr key={uni.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 overflow-hidden">
                            {uni.logo_url ? (
                              <img src={uni.logo_url} alt={uni.name} className="w-full h-full object-cover" />
                            ) : (
                              <Building2 className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <span className="font-bold text-foreground block">{uni.name}</span>
                            <span className="text-[10px] text-muted-foreground">{uni.admin?.full_name || '—'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground" dir="ltr">
                        {uni.code}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className={cn('text-[10px] gap-1.5', st.cls)}>
                          <span className={cn('w-1.5 h-1.5 rounded-full', st.dot)} />
                          {st.label}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-foreground">
                        {uni.current_students_count}
                      </td>
                      <td className="py-3 px-4 font-mono text-foreground">
                        {uni.courses_count ?? 0}
                      </td>
                      <td className="py-3 px-4 font-mono text-foreground">
                        {uni.active_instructors_count ?? 0}
                      </td>
                      <td className="py-3 px-4">
                        {resPct !== null && resPct !== undefined ? (
                          <div className="flex items-center gap-2 min-w-[100px]">
                            <span className="font-mono font-semibold w-9">{resPct}%</span>
                            <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                              <div
                                className={cn(
                                  'h-full rounded-full',
                                  resPct >= 80 ? 'bg-rose-500' : resPct >= 50 ? 'bg-amber-500' : 'bg-emerald-500'
                                )}
                                style={{ width: `${Math.min(100, Math.max(resPct > 0 ? 6 : 0, resPct))}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">غير متاح</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground" dir="ltr">
                        {formatTimeAr(uni.created_at).split(',')[0]}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Link to={`/admin/universities/${uni.id}`}>
                          <Button variant="outline" size="sm" className="h-7 text-[11px] border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white">
                            عرض التفاصيل
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <AddUniversityModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={fetchUniversities}
      />
    </div>
  );
};
