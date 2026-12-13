import React, { useMemo, useState } from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import { AddCourseLabModal } from '@/components/instructor/AddCourseLabModal';
import { BrowseLabLibraryModal } from '@/components/instructor/BrowseLabLibraryModal';
import { coursesApi } from '@/api/client';
import {
  FlaskConical,
  Plus,
  Search,
  Clock,
  Shield,
  CheckCircle2,
  AlertCircle,
  Send,
  Layers,
  Info,
  Eye,
  Power,
  PowerOff,
  BookOpen,
  CheckSquare,
  Square,
  Trash2,
  Users,
  Activity,
  Cpu,
  Loader2,
  X,
  AlertTriangle,
  Radio,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

const CATEGORY_LABELS: Record<string, string> = {
  web: 'أمن الويب',
  network: 'أمن الشبكات',
  crypto: 'التشفير',
  forensics: 'الأدلة الجنائية',
  system: 'أمن الأنظمة',
  reverse: 'الهندسة العكسية',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: 'مبتدئ',
  easy: 'مبتدئ',
  medium: 'متوسط',
  intermediate: 'متوسط',
  advanced: 'متقدم',
  hard: 'متقدم',
};

export const CourseLabsPage: React.FC = () => {
  const {
    course,
    labs,
    labsCount,
    proposals,
    proposalsCount,
    reload,
    getFilterState,
    setFilterState,
  } = useCourseWorkspace();

  const filterState = getFilterState('labs', {
    tab: 'approved', // 'approved' | 'proposals'
    search: '',
    category: 'all',
    availability: 'all', // 'all' | 'published' | 'closed'
    sortBy: 'order', // 'order' | 'name' | 'completion' | 'sessions'
  });

  const [browseLibraryOpen, setBrowseLibraryOpen] = useState(false);
  const [proposeModalOpen, setProposeModalOpen] = useState(false);
  const [selectedLab, setSelectedLab] = useState<any>(null);

  // Multi-selection state
  const [selectedLabIds, setSelectedLabIds] = useState<string[]>([]);
  const [togglingLabId, setTogglingLabId] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  // Request Removal Dialog state
  const [removalModalOpen, setRemovalModalOpen] = useState(false);
  const [removalReason, setRemovalReason] = useState('');

  const updateFilter = (patch: Record<string, any>) => {
    setFilterState('labs', patch);
  };

  const courseId = course.university_course_id || course.id;

  // Compute operational statistics
  const activeCount = useMemo(() => {
    return labs.filter(
      (l: any) =>
        l.course_status === 'published' ||
        (l.is_available_to_students && l.course_status !== 'closed')
    ).length;
  }, [labs]);

  const suspendedCount = useMemo(() => {
    return labs.length - activeCount;
  }, [labs, activeCount]);

  // Central status badge
  const getCentralStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'published':
      case 'active':
        return (
          <Badge className="bg-sky-500/15 text-sky-300 border-sky-500/30 text-[10px] font-medium">
            معتمد مركزياً
          </Badge>
        );
      case 'draft':
        return (
          <Badge variant="secondary" className="bg-slate-500/15 text-slate-300 border-slate-500/30 text-[10px]">
            مسودة مركزية
          </Badge>
        );
      case 'archived':
        return (
          <Badge variant="outline" className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]">
            مؤرشف
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px]">
            {status || 'غير محدد'}
          </Badge>
        );
    }
  };

  // Local Section Availability badge
  const getCourseAvailabilityBadge = (lab: any) => {
    const isAvailable =
      lab.course_status === 'published' ||
      (lab.is_available_to_students && lab.course_status !== 'closed');

    if (isAvailable) {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] font-bold gap-1.5 flex items-center">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>متاح للطلاب</span>
        </Badge>
      );
    }

    return (
      <Badge className="bg-rose-500/15 text-rose-300 border-rose-500/30 text-[10px] font-bold gap-1.5 flex items-center">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
        <span>معلّق داخل المقرر</span>
      </Badge>
    );
  };

  const getProposalStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return (
          <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px]">
            قيد المراجعة
          </Badge>
        );
      case 'needs_info':
        return (
          <Badge className="bg-sky-500/15 text-sky-300 border-sky-500/30 text-[10px]">
            بحاجة لتوضيحات
          </Badge>
        );
      case 'approved':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">
            معتمد ومفعّل
          </Badge>
        );
      case 'rejected':
        return (
          <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30 text-[10px]">
            مرفوض
          </Badge>
        );
      default:
        return <Badge variant="outline" className="text-[10px]">{status}</Badge>;
    }
  };

  // Filter & Sort Approved Labs
  const filteredLabs = useMemo(() => {
    const term = (filterState.search || '').trim().toLowerCase();
    const cat = filterState.category || 'all';
    const avail = filterState.availability || 'all';

    const list = labs.filter((lab: any) => {
      const matchesSearch =
        !term ||
        (lab.name || '').toLowerCase().includes(term) ||
        (lab.description || '').toLowerCase().includes(term);

      const matchesCat = cat === 'all' || (lab.category || '').toLowerCase() === cat;

      const isAvail =
        lab.course_status === 'published' ||
        (lab.is_available_to_students && lab.course_status !== 'closed');

      let matchesAvail = true;
      if (avail === 'published') matchesAvail = isAvail;
      if (avail === 'closed') matchesAvail = !isAvail;

      return matchesSearch && matchesCat && matchesAvail;
    });

    return [...list].sort((a: any, b: any) => {
      if (filterState.sortBy === 'name') {
        return (a.name || '').localeCompare(b.name || '', 'ar');
      }
      if (filterState.sortBy === 'completion') {
        return (b.completion_rate || 0) - (a.completion_rate || 0);
      }
      if (filterState.sortBy === 'sessions') {
        return (b.sessions_count || 0) - (a.sessions_count || 0);
      }
      return (a.order_index || 0) - (b.order_index || 0);
    });
  }, [labs, filterState.search, filterState.category, filterState.availability, filterState.sortBy]);

  const filteredProposals = useMemo(() => {
    const term = (filterState.search || '').trim().toLowerCase();
    const cat = filterState.category || 'all';
    return proposals.filter((p: any) => {
      const matchesSearch =
        !term ||
        (p.title || '').toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term);
      const matchesCat = cat === 'all' || (p.category || '').toLowerCase() === cat;
      return matchesSearch && matchesCat;
    });
  }, [proposals, filterState.search, filterState.category]);

  // Handle single lab status toggle
  const handleToggleLabStatus = async (lab: any) => {
    const isCurrentlyAvailable =
      lab.course_status === 'published' ||
      (lab.is_available_to_students && lab.course_status !== 'closed');
    const targetStatus = isCurrentlyAvailable ? 'closed' : 'published';

    setTogglingLabId(lab.lab_id);
    try {
      const res = await coursesApi.updateCourseLabStatus(courseId, {
        lab_id: lab.lab_id,
        status: targetStatus,
      });

      if (res && res.ok) {
        toast.success(
          targetStatus === 'published'
            ? `تم تفعيل إتاحة معمل "${lab.name}" للطلاب بنجاح.`
            : `تم تعليق إتاحة معمل "${lab.name}" عن الطلاب بنجاح.`
        );
        reload();
      } else {
        toast.error(res?.message || res?.error || 'تعذر تحديث حالة إتاحة المعمل.');
      }
    } catch (err: any) {
      console.error('Failed to toggle lab status:', err);
      toast.error('حدث خطأ أثناء تعديل حالة إتاحة المعمل.');
    } finally {
      setTogglingLabId(null);
    }
  };

  // Selection helpers
  const toggleSelectAll = () => {
    if (selectedLabIds.length === filteredLabs.length) {
      setSelectedLabIds([]);
    } else {
      setSelectedLabIds(filteredLabs.map((l: any) => l.lab_id));
    }
  };

  const toggleSelectLab = (labId: string) => {
    setSelectedLabIds((prev) =>
      prev.includes(labId) ? prev.filter((id) => id !== labId) : [...prev, labId]
    );
  };

  // Bulk actions
  const handleBulkAction = async (action: 'activate' | 'suspend') => {
    if (selectedLabIds.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await coursesApi.bulkCourseLabAction(courseId, {
        lab_ids: selectedLabIds,
        action,
      });

      if (res && res.ok) {
        toast.success(res.message);
        setSelectedLabIds([]);
        reload();
      } else {
        toast.error(res?.message || res?.error || 'تعذر تنفيذ الإجراء الجماعي.');
      }
    } catch (err: any) {
      console.error('Bulk action error:', err);
      toast.error('حدث خطأ أثناء تنفيذ الإجراء الجماعي.');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleConfirmRemovalRequest = async () => {
    if (selectedLabIds.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await coursesApi.bulkCourseLabAction(courseId, {
        lab_ids: selectedLabIds,
        action: 'request_removal',
        reason: removalReason.trim(),
      });

      if (res && res.ok) {
        toast.success(res.message);
        setRemovalModalOpen(false);
        setRemovalReason('');
        setSelectedLabIds([]);
        reload();
      } else {
        toast.error(res?.message || res?.error || 'تعذر إرسال طلب إزالة المعامل.');
      }
    } catch (err: any) {
      console.error('Failed to submit removal request:', err);
      toast.error('حدث خطأ أثناء إرسال طلب الإزالة.');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 relative" dir="rtl">
      {/* Page Header with Action Split & KPI Pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-card border border-border/80 shadow-sm">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-400">
              <FlaskConical className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold text-foreground">إدارة معامل المقرر والجاهزية التدريبية</h1>
            <Badge variant="outline" className="text-xs font-mono bg-navy-900 border-border">
              {course.code} - {course.section_code || 'الشعبة 01'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
            مساحة عمل متكاملة لإدارة المعامل التدريبية، التحكم في إتاحتها لشعبة المقرر، استكشاف بنك المعامل المركزي، ومتابعة مؤشرات إنجاز الطلاب بدقة.
          </p>

          {/* KPI Status Badges */}
          <div className="flex items-center gap-2 pt-1 flex-wrap text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-navy-900 border border-border/70 text-foreground font-mono">
              إجمالي المعامل: <strong className="text-gold-400">{labsCount}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono">
              متاح للطلاب: <strong>{activeCount}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 font-mono">
              معلّق: <strong>{suspendedCount}</strong>
            </span>
            {proposalsCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 font-mono">
                مقترحات قيد المراجعة: <strong>{proposalsCount}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons Split: Path A vs Path B */}
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {/* Path A: Browse Central Library */}
          <Button
            onClick={() => setBrowseLibraryOpen(true)}
            className="gap-2 text-xs bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold shadow-md shadow-gold-500/10"
          >
            <BookOpen className="w-4 h-4" />
            <span>استكشاف بنك المعامل المركزي</span>
          </Button>

          {/* Path B: Propose New Lab */}
          <Button
            variant="outline"
            onClick={() => setProposeModalOpen(true)}
            className="gap-2 text-xs border-gold-500/30 text-gold-400 hover:bg-gold-500/10 font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>اقتراح معمل جديد</span>
          </Button>
        </div>
      </div>

      {/* Tabs: Approved Course Labs vs Lab Proposals */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-3">
        <button
          type="button"
          onClick={() => updateFilter({ tab: 'approved' })}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60 ${
            filterState.tab === 'approved'
              ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40'
              : 'bg-navy-900/50 text-muted-foreground border border-border/60 hover:text-foreground'
          }`}
        >
          معامل المقرر والشعبة ({labsCount})
        </button>

        <button
          type="button"
          onClick={() => updateFilter({ tab: 'proposals' })}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60 ${
            filterState.tab === 'proposals'
              ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40'
              : 'bg-navy-900/50 text-muted-foreground border border-border/60 hover:text-foreground'
          }`}
        >
          مقترحات المعامل والمراجعة ({proposalsCount})
        </button>
      </div>

      {/* Tab 1: Approved Course Labs */}
      {filterState.tab === 'approved' && (
        <div className="space-y-4">
          {/* Search, Filter & Sort Toolbar */}
          <div className="p-4 rounded-xl bg-card/70 border border-border/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Input
                  placeholder="بحث باسم المعمل أو الوصف..."
                  value={filterState.search}
                  onChange={(e) => updateFilter({ search: e.target.value })}
                  className="bg-navy-950 border-border text-xs pl-8 pr-3 h-9"
                />
                <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-2.5" />
              </div>

              {/* Category Filter */}
              <select
                aria-label="تصفية حسب المجال"
                value={filterState.category}
                onChange={(e) => updateFilter({ category: e.target.value })}
                className="h-9 rounded-md border border-border bg-navy-950 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
              >
                <option value="all">جميع المجالات</option>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>

              {/* Availability Filter */}
              <select
                aria-label="تصفية حسب حالة الإتاحة"
                value={filterState.availability}
                onChange={(e) => updateFilter({ availability: e.target.value })}
                className="h-9 rounded-md border border-border bg-navy-950 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
              >
                <option value="all">جميع حالات الإتاحة</option>
                <option value="published">متاح للطلاب فقط</option>
                <option value="closed">معلّق داخل المقرر فقط</option>
              </select>

              {/* Sort By */}
              <select
                aria-label="ترتيب المعامل"
                value={filterState.sortBy}
                onChange={(e) => updateFilter({ sortBy: e.target.value })}
                className="h-9 rounded-md border border-border bg-navy-950 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
              >
                <option value="order">الترتيب الأكاديمي</option>
                <option value="completion">الأعلى في نسبة إنجاز الطلاب</option>
                <option value="sessions">الأكثر في الجلسات الطلابية</option>
                <option value="name">الاسم (أبجدياً)</option>
              </select>
            </div>

            {/* Select All Checkbox Trigger */}
            {filteredLabs.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleSelectAll}
                className="text-xs text-muted-foreground hover:text-foreground gap-1.5 shrink-0"
              >
                {selectedLabIds.length === filteredLabs.length ? (
                  <CheckSquare className="w-4 h-4 text-gold-400" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
                <span>
                  {selectedLabIds.length === filteredLabs.length
                    ? 'إلغاء تحديد الكل'
                    : 'تحديد جميع المعامل'}
                </span>
              </Button>
            )}
          </div>

          {/* Cards Grid */}
          {filteredLabs.length === 0 ? (
            <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-gold-400">
                <FlaskConical className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-foreground">
                {labs.length === 0
                  ? 'لا توجد معامل ملحقة بهذا المقرر حالياً'
                  : 'لا توجد معامل مطابقة لمعايير البحث والتصفية'}
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                {labs.length === 0
                  ? 'يمكنك استكشاف بنك المعامل المركزي لإضافة معامل جاهزة ومعتمدة، أو تقديم مقترح معمل جديد.'
                  : 'جرّب إعادة تعيين فلاتر البحث أو تصفية حالة الإتاحة والمجال.'}
              </p>
              {labs.length === 0 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button
                    size="sm"
                    onClick={() => setBrowseLibraryOpen(true)}
                    className="gap-2 bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold text-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>استعراض بنك المعامل المركزي</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setProposeModalOpen(true)}
                    className="gap-2 border-gold-500/30 text-gold-400 hover:bg-gold-500/10 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>اقتراح معمل جديد</span>
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLabs.map((lab: any, idx: number) => {
                const isSelected = selectedLabIds.includes(lab.lab_id);
                const isAvailable =
                  lab.course_status === 'published' ||
                  (lab.is_available_to_students && lab.course_status !== 'closed');
                const isToggling = togglingLabId === lab.lab_id;

                return (
                  <Card
                    key={lab.course_lab_id || lab.lab_id || idx}
                    className={`bg-card border-border/80 hover:border-gold-500/40 transition-all flex flex-col justify-between overflow-hidden group shadow-sm ${
                      isSelected ? 'ring-2 ring-gold-500/70 border-gold-500/80 bg-navy-900/30' : ''
                    }`}
                  >
                    <div>
                      {/* Top Bar: Checkbox + Academic Order + Dual Statuses */}
                      <div className="p-3.5 border-b border-border/60 bg-navy-900/40 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleSelectLab(lab.lab_id)}
                            className="text-muted-foreground hover:text-gold-400 focus:outline-none transition-colors"
                            aria-label={`تحديد معمل ${lab.name}`}
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-gold-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-navy-950 border border-border text-foreground">
                            #{lab.order_index || idx + 1}
                          </span>
                          {lab.is_mandatory && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold">
                              إلزامي
                            </span>
                          )}
                        </div>

                        {/* Dual Statuses: Central Status & Local Availability */}
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          {getCentralStatusBadge(lab.central_status || lab.status)}
                          {getCourseAvailabilityBadge(lab)}
                        </div>
                      </div>

                      {/* Card Content */}
                      <div className="p-4 space-y-3">
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="px-2 py-0.5 rounded-full bg-navy-900 border border-border/70">
                            {CATEGORY_LABELS[lab.category?.toLowerCase()] || lab.category || 'عام'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-navy-900 border border-border/70">
                            {DIFFICULTY_LABELS[lab.difficulty?.toLowerCase()] || lab.difficulty || 'متوسط'}
                          </span>
                          {lab.active_sessions_count > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] flex items-center gap-1">
                              <Radio className="w-2.5 h-2.5 animate-pulse text-emerald-400" />
                              <span>{lab.active_sessions_count} نشط</span>
                            </span>
                          )}
                        </div>

                        <h3
                          className="text-sm font-bold text-foreground group-hover:text-gold-400 transition-colors line-clamp-1"
                          title={lab.name || lab.title}
                        >
                          {lab.name || lab.title}
                        </h3>

                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed min-h-[36px]">
                          {lab.description || 'لا يوجد وصف مسجل لهذا المعمل.'}
                        </p>

                        {/* Educational Impact & Metrics Bar */}
                        <div className="p-2.5 rounded-xl bg-navy-950/60 border border-border/50 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-sky-400" />
                              <span>بدأوا: {lab.students_started_count ?? 0}</span>
                            </span>
                            <span className="flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>أتموا: {lab.students_completed_count ?? 0}</span>
                            </span>
                            <span className="font-bold text-foreground">
                              {lab.completion_rate ?? 0}%
                            </span>
                          </div>

                          <Progress
                            value={lab.completion_rate ?? 0}
                            variant="emerald"
                            className="h-1.5 bg-navy-900"
                          />
                        </div>

                        {/* Metadata row */}
                        <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-gold-400" />
                            <span>{lab.max_duration_min || 120} دقيقة</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Activity className="w-3.5 h-3.5 text-indigo-400" />
                            <span>{lab.sessions_count || 0} جلسة طلابية</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="p-3.5 pt-0 border-t border-border/40 mt-3 flex items-center justify-between gap-2">
                      {/* Availability Toggle Button */}
                      <Button
                        size="sm"
                        variant={isAvailable ? 'outline' : 'secondary'}
                        disabled={isToggling}
                        onClick={() => handleToggleLabStatus(lab)}
                        className={`text-xs gap-1.5 h-8 font-semibold ${
                          isAvailable
                            ? 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10'
                            : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/40'
                        }`}
                      >
                        {isToggling ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isAvailable ? (
                          <PowerOff className="w-3.5 h-3.5" />
                        ) : (
                          <Power className="w-3.5 h-3.5" />
                        )}
                        <span>{isAvailable ? 'تعليق الإتاحة' : 'تفعيل للطلاب'}</span>
                      </Button>

                      {/* Detail Sheet Button */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedLab(lab)}
                        className="text-xs gap-1 text-muted-foreground hover:text-foreground h-8"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>التفاصيل</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Lab Proposals */}
      {filterState.tab === 'proposals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-gold-500/25 bg-gold-500/5 p-3.5 flex items-start gap-3 text-xs">
            <Info className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
            <p className="text-muted-foreground leading-relaxed">
              تتيح هذه المساحة للأستاذ تقديم مقترحات لمعامل جديدة غير متوفرة في بنك المعامل المركزي. يتم تدقيق المقترحات فنياً واعتمادها ونشرها من قِبل إدارة المنصة وفق معايير الأمان والتوافقية المعمول بها.
            </p>
          </div>

          {filteredProposals.length === 0 ? (
            <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-gold-400">
                <Send className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-foreground">لا توجد مقترحات معامل مسجلة لهذا المقرر</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                يمكنك تقديم مقترح معمل تدريبي جديد ليخضع للمراجعة الفنية والاعتماد.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setProposeModalOpen(true)}
                className="gap-2 border-gold-500/30 text-gold-400 hover:bg-gold-500/10 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>تقديم أول مقترح</span>
              </Button>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredProposals.map((p: any) => (
                <Card key={p.id} className="p-4 bg-card border-border/80 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm font-bold text-foreground">{p.title}</h3>
                      {getProposalStatusBadge(p.status)}
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {p.proposed_at ? new Date(p.proposed_at).toLocaleDateString('ar-EG') : '—'}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">{p.description}</p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                    <span>المجال: {CATEGORY_LABELS[p.category?.toLowerCase()] || p.category}</span>
                    <span>•</span>
                    <span>الصعوبة: {DIFFICULTY_LABELS[p.difficulty?.toLowerCase()] || p.difficulty}</span>
                    <span>•</span>
                    <span>المدة المقترحة: {p.max_duration_min} دقيقة</span>
                  </div>

                  {p.rejection_reason && (
                    <div className="mt-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>ملاحظات المراجع: {p.rejection_reason}</span>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Floating Sticky Bulk Actions Bar */}
      {selectedLabIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-2xl bg-navy-950/95 border border-gold-500/40 rounded-2xl shadow-2xl backdrop-blur-md p-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-2">
            <Badge className="bg-gold-500 text-navy-950 font-bold text-xs">
              {selectedLabIds.length}
            </Badge>
            <span className="text-foreground font-semibold">
              تم تحديد {selectedLabIds.length} معامل
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Bulk Activate */}
            <Button
              size="sm"
              disabled={bulkLoading}
              onClick={() => handleBulkAction('activate')}
              className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8"
            >
              <Power className="w-3.5 h-3.5" />
              <span>تفعيل للطلاب</span>
            </Button>

            {/* Bulk Suspend */}
            <Button
              size="sm"
              variant="outline"
              disabled={bulkLoading}
              onClick={() => handleBulkAction('suspend')}
              className="gap-1.5 text-xs border-amber-500/40 text-amber-300 hover:bg-amber-500/10 h-8"
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>تعليق الإتاحة</span>
            </Button>

            {/* Bulk Request Removal */}
            <Button
              size="sm"
              variant="outline"
              disabled={bulkLoading}
              onClick={() => setRemovalModalOpen(true)}
              className="gap-1.5 text-xs border-rose-500/40 text-rose-300 hover:bg-rose-500/10 h-8"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>طلب إزالة من المقرر</span>
            </Button>

            {/* Clear Selection */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedLabIds([])}
              className="text-xs text-muted-foreground hover:text-foreground h-8 px-2"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Lab Details Drawer / Sheet */}
      <Sheet open={!!selectedLab} onOpenChange={(open) => !open && setSelectedLab(null)}>
        <SheetContent
          side="left"
          className="w-full sm:max-w-lg bg-navy-950 border-border text-foreground overflow-y-auto"
          dir="rtl"
        >
          {selectedLab && (
            <div className="space-y-6 pt-4">
              <SheetHeader className="text-right space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    معمل #{selectedLab.order_index || 1}
                  </Badge>
                  {getCentralStatusBadge(selectedLab.central_status || selectedLab.status)}
                  {getCourseAvailabilityBadge(selectedLab)}
                </div>
                <SheetTitle className="text-lg font-bold text-foreground">
                  {selectedLab.name || selectedLab.title}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {CATEGORY_LABELS[selectedLab.category?.toLowerCase()] || selectedLab.category} •{' '}
                  {DIFFICULTY_LABELS[selectedLab.difficulty?.toLowerCase()] || selectedLab.difficulty}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 text-xs">
                {/* Description */}
                <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-2">
                  <h4 className="font-bold text-foreground flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-gold-400" />
                    <span>التوصيف التعليمي والعملي</span>
                  </h4>
                  <p className="text-muted-foreground leading-relaxed">
                    {selectedLab.description || 'لا يوجد وصف تفصيلي مسجل لهذا المعمل.'}
                  </p>
                </div>

                {/* Technical Specs */}
                <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-2.5">
                  <h4 className="font-bold text-foreground flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-indigo-400" />
                    <span>المواصفات الفنية وبيئة التشغيل</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-muted-foreground font-mono">
                    <div className="p-2 rounded bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] block text-muted-foreground">صورة الحاوية Docker:</span>
                      <span className="text-xs font-bold text-foreground truncate block" title={selectedLab.docker_image}>
                        {selectedLab.docker_image || 'vctp/standard-lab:latest'}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] block text-muted-foreground">الذاكرة المخصصة RAM:</span>
                      <span className="text-xs font-bold text-foreground">
                        {selectedLab.memory_limit_mb || 512} MB
                      </span>
                    </div>
                    <div className="p-2 rounded bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] block text-muted-foreground">المعالج المخصص CPU:</span>
                      <span className="text-xs font-bold text-foreground">
                        {selectedLab.cpu_limit || 1.0} vCPU
                      </span>
                    </div>
                    <div className="p-2 rounded bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] block text-muted-foreground">المدة القصوى للجلسة:</span>
                      <span className="text-xs font-bold text-foreground">
                        {selectedLab.max_duration_min || 120} دقيقة
                      </span>
                    </div>
                  </div>
                </div>

                {/* Educational Impact Breakdown */}
                <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-3">
                  <h4 className="font-bold text-foreground flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>مؤشرات أداء الشعبة الدراسية</span>
                  </h4>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">بدأوا المعمل</span>
                      <span className="font-mono font-bold text-base text-sky-400">
                        {selectedLab.students_started_count || 0}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">أتموا الحل</span>
                      <span className="font-mono font-bold text-base text-emerald-400">
                        {selectedLab.students_completed_count || 0}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-navy-950/60 border border-border/40">
                      <span className="text-[10px] text-muted-foreground block">نسبة الإنجاز</span>
                      <span className="font-mono font-bold text-base text-gold-400">
                        {selectedLab.completion_rate || 0}%
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-muted-foreground font-mono">
                      <span>إجمالي الجلسات: {selectedLab.sessions_count || 0}</span>
                      <span>نشط الآن: {selectedLab.active_sessions_count || 0}</span>
                    </div>
                    <Progress
                      value={selectedLab.completion_rate || 0}
                      variant="emerald"
                      className="h-2 bg-navy-950"
                    />
                  </div>
                </div>

                {/* Course Syllabus Objectives */}
                {Array.isArray(course.educational_objectives) && course.educational_objectives.length > 0 && (
                  <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-2">
                    <h4 className="font-bold text-foreground flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-cyan-400" />
                      <span>مخرجات التعلم الأكاديمية المرتبطة</span>
                    </h4>
                    <ul className="space-y-1.5 list-disc list-inside text-muted-foreground">
                      {course.educational_objectives.map((obj: string, i: number) => (
                        <li key={i} className="leading-relaxed">
                          {obj}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Fast Action inside sheet */}
                <div className="pt-2">
                  <Button
                    size="sm"
                    className="w-full gap-2 text-xs font-bold"
                    variant={
                      selectedLab.course_status === 'published' ||
                      (selectedLab.is_available_to_students && selectedLab.course_status !== 'closed')
                        ? 'outline'
                        : 'default'
                    }
                    onClick={() => {
                      handleToggleLabStatus(selectedLab);
                      setSelectedLab(null);
                    }}
                  >
                    {selectedLab.course_status === 'published' ||
                    (selectedLab.is_available_to_students && selectedLab.course_status !== 'closed') ? (
                      <>
                        <PowerOff className="w-3.5 h-3.5 text-amber-400" />
                        <span>تعليق إتاحة المعمل داخل الشعبة</span>
                      </>
                    ) : (
                      <>
                        <Power className="w-3.5 h-3.5" />
                        <span>تفعيل وإتاحة المعمل للطلاب الآن</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Path A: Browse Central Lab Library Modal */}
      <BrowseLabLibraryModal
        courseId={courseId}
        courseTitle={course.title}
        courseCode={course.code}
        open={browseLibraryOpen}
        onOpenChange={setBrowseLibraryOpen}
        onSuccess={reload}
        onProposeNewLab={() => setProposeModalOpen(true)}
      />

      {/* Path B: Propose New Lab Modal */}
      <AddCourseLabModal
        courseId={course.course_id || course.id}
        courseTitle={course.title}
        courseCode={course.code}
        open={proposeModalOpen}
        onOpenChange={setProposeModalOpen}
        onSuccess={reload}
      />

      {/* Request Removal Confirmation Modal */}
      <Dialog open={removalModalOpen} onOpenChange={setRemovalModalOpen}>
        <DialogContent className="max-w-md bg-navy-950 border-border text-foreground" dir="rtl">
          <DialogHeader className="text-right space-y-2">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <DialogTitle className="text-base font-bold">
                طلب إزالة {selectedLabIds.length} معامل من المقرر
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              وفقاً لسياسة الحوكمة الأكاديمية للمنصة، لا يتم حذف المعامل مباشرة من المقررات الأكاديمية لحماية سجلات إنجاز الطلاب. سيتم إرسال طلب إداري رسمي إلى إدارة المنصة لمراجعته واعتماده.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <label className="font-semibold text-foreground block">
              مبررات طلب الإزالة (اختياري للمشرف):
            </label>
            <textarea
              rows={3}
              value={removalReason}
              onChange={(e) => setRemovalReason(e.target.value)}
              placeholder="اكتب أسباب طلب إزالة المعامل أو التغيير في الخطة الدراسية..."
              className="w-full rounded-md border border-border bg-navy-900 p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500 resize-none"
            />
          </div>

          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={bulkLoading}
              onClick={() => setRemovalModalOpen(false)}
              className="text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={bulkLoading}
              onClick={handleConfirmRemovalRequest}
              className="text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold gap-1.5"
            >
              {bulkLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>إرسال طلب الإزالة للمنصة</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
