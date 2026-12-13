import React, { useMemo, useState } from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import {
  ClipboardList,
  Search,
  Calendar,
  Award,
  Users,
  Eye,
  Info,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

export const CourseActivitiesPage: React.FC = () => {
  const {
    course,
    activities,
    activitiesCount,
    getFilterState,
    setFilterState,
  } = useCourseWorkspace();

  const filterState = getFilterState('activities', {
    search: '',
    status: 'all',
    kind: 'all',
  });

  const [selectedActivity, setSelectedActivity] = useState<any>(null);

  const updateFilter = (patch: Record<string, any>) => {
    setFilterState('activities', patch);
  };

  const getStatusBadge = (status: string) => {
    const s = String(status || '').toUpperCase();
    if (s === 'PUBLISHED' || s === 'ACTIVE') {
      return (
        <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">
          منشور للطلاب
        </Badge>
      );
    }
    if (s === 'DRAFT') {
      return (
        <Badge variant="secondary" className="bg-slate-500/15 text-slate-300 border-slate-500/30 text-[10px]">
          مسودة
        </Badge>
      );
    }
    if (s === 'CLOSED') {
      return (
        <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px]">
          مغلق
        </Badge>
      );
    }
    return <Badge variant="outline" className="text-[10px]">{status || 'غير محدد'}</Badge>;
  };

  const filteredActivities = useMemo(() => {
    const term = (filterState.search || '').trim().toLowerCase();
    return activities.filter((act: any) => {
      const matchesSearch =
        !term ||
        (act.title || '').toLowerCase().includes(term) ||
        (act.description || '').toLowerCase().includes(term) ||
        (act.lab_name || '').toLowerCase().includes(term);

      const matchesStatus =
        filterState.status === 'all' ||
        String(act.status || '').toUpperCase() === filterState.status;

      const matchesKind =
        filterState.kind === 'all' || act.kind === filterState.kind;

      return matchesSearch && matchesStatus && matchesKind;
    });
  }, [activities, filterState.search, filterState.status, filterState.kind]);

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-gold-400" />
            <h1 className="text-xl font-bold text-foreground">الأنشطة والتكليفات</h1>
            <Badge variant="outline" className="text-xs font-mono">
              {activitiesCount} نشاط
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            استعراض التكليفات المعملية والأنشطة التفاعلية المعتمدة في الشعبة ({course.section_code || 'العامة'}).
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Input
            placeholder="بحث بعنوان النشاط أو المعمل..."
            value={filterState.search}
            onChange={(e) => updateFilter({ search: e.target.value })}
            className="bg-navy-900 border-border text-xs pl-9 pr-3"
          />
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
        </div>

        <select
          aria-label="تصفية حسب النوع"
          value={filterState.kind}
          onChange={(e) => updateFilter({ kind: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
        >
          <option value="all">جميع الأنواع</option>
          <option value="lab_assignment">تكليفات المعامل</option>
          <option value="activity_assignment">الأنشطة التفاعلية</option>
        </select>

        <select
          aria-label="تصفية حسب الحالة"
          value={filterState.status}
          onChange={(e) => updateFilter({ status: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
        >
          <option value="all">جميع الحالات</option>
          <option value="PUBLISHED">منشور</option>
          <option value="DRAFT">مسودة</option>
          <option value="CLOSED">مغلق</option>
        </select>
      </div>

      {/* Activities List or Honest Empty State */}
      {activities.length === 0 ? (
        <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-gold-400">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-foreground">
            لا توجد أنشطة أو تكليفات مسندة لهذه الشعبة حالياً
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
            عند ربط تكليفات معامل أو أنشطة تفاعلية بالشعبة من قِبل الإدارة الأكاديمية أو عبر واجهة إنشاء التكليفات، ستظهر هنا مع مواعيد التسليم وإحصائيات المحاولات.
          </p>
        </Card>
      ) : filteredActivities.length === 0 ? (
        <Card className="p-10 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-2">
          <h3 className="text-sm font-bold text-foreground">لا توجد أنشطة مطابقة للتصفية</h3>
          <p className="text-xs text-muted-foreground">جرّب تعديل كلمات البحث أو المرشحات.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredActivities.map((act: any) => (
            <Card
              key={act.id}
              className="p-5 bg-card border-border/80 hover:border-gold-500/40 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-navy-900 border border-border text-muted-foreground font-medium">
                    {act.activity_type}
                  </span>
                  {getStatusBadge(act.status)}
                </div>

                <h3 className="text-sm font-bold text-foreground">{act.title}</h3>

                {act.lab_name && (
                  <p className="text-[11px] text-gold-400 font-medium">
                    المعمل المرتبط: {act.lab_name}
                  </p>
                )}

                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {act.description || 'لا توجد تعليمات إضافية مسجلة.'}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-border/50">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-gold-400" />
                    <span>{act.submissions_count || 0} مشارك ({act.attempts_count || 0} محاولة)</span>
                  </span>
                  {act.max_score !== null && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Award className="w-3.5 h-3.5 text-emerald-400" />
                      <span>الدرجة: {act.max_score}</span>
                    </span>
                  )}
                </div>

                {act.due_at && (
                  <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-400" />
                    <span>موعد التسليم: {new Date(act.due_at).toLocaleDateString('ar-EG')}</span>
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedActivity(act)}
                  className="w-full gap-1.5 text-xs border-border hover:border-gold-500/40 hover:text-gold-400"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>عرض تفاصيل النشاط</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Activity Detail Sheet */}
      <Sheet open={!!selectedActivity} onOpenChange={(open) => !open && setSelectedActivity(null)}>
        <SheetContent side="left" className="w-full sm:max-w-lg bg-navy-950 border-border text-foreground overflow-y-auto" dir="rtl">
          {selectedActivity && (
            <div className="space-y-6 pt-4">
              <SheetHeader className="text-right space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px]">{selectedActivity.activity_type}</Badge>
                  {getStatusBadge(selectedActivity.status)}
                </div>
                <SheetTitle className="text-lg font-bold text-foreground">
                  {selectedActivity.title}
                </SheetTitle>
                {selectedActivity.lab_name && (
                  <SheetDescription className="text-xs text-gold-400">
                    المعمل المرتبط: {selectedActivity.lab_name}
                  </SheetDescription>
                )}
              </SheetHeader>

              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-2">
                  <h4 className="font-bold text-foreground">التعليمات والوصف</h4>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                    {selectedActivity.description || 'لا توجد تعليمات مسجلة.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-navy-900/60 border border-border/60">
                    <span className="text-muted-foreground block">الطلاب المشاركون</span>
                    <span className="font-mono font-bold text-sm text-foreground">
                      {selectedActivity.submissions_count || 0}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-navy-900/60 border border-border/60">
                    <span className="text-muted-foreground block">إجمالي المحاولات</span>
                    <span className="font-mono font-bold text-sm text-gold-400">
                      {selectedActivity.attempts_count || 0}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-navy-900/60 border border-border/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">تاريخ الإتاحة</span>
                    <span className="font-mono text-foreground">
                      {selectedActivity.available_from
                        ? new Date(selectedActivity.available_from).toLocaleString('ar-EG')
                        : 'غير محدد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">موعد التسليم</span>
                    <span className="font-mono text-foreground">
                      {selectedActivity.due_at
                        ? new Date(selectedActivity.due_at).toLocaleString('ar-EG')
                        : 'غير محدد'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">الدرجة القصوى</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {selectedActivity.max_score ?? '—'}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-navy-900/40 p-3 flex items-start gap-2.5 text-muted-foreground">
                  <Info className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                  <span>
                    إنشاء وتعديل التكليفات مباشرة من واجهة الأستاذ سيتوفر عند إضافة واجهات الكتابة المعتمدة في الخادم.
                  </span>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
