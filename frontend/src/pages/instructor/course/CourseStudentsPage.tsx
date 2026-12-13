import React, { useMemo, useState } from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import {
  Users,
  Search,
  Mail,
  Calendar,
  Eye,
  Clock,
  CheckCircle2,
  Activity,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';

const SESSION_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  RUNNING: { label: 'قيد التشغيل', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  STOPPED: { label: 'منتهية', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  EXPIRED: { label: 'انتهى الوقت', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  FAILED: { label: 'فشل', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  QUEUED: { label: 'في الانتظار', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  PROVISIONING: { label: 'جاري التجهيز', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
};

export const CourseStudentsPage: React.FC = () => {
  const {
    students,
    studentsCount,
    course,
    recentSessions,
    getFilterState,
    setFilterState,
  } = useCourseWorkspace();

  const filterState = getFilterState('students', {
    search: '',
    activityFilter: 'all', // 'all' | 'active' | 'inactive'
    sortBy: 'name', // 'name' | 'progress' | 'sessions'
  });

  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const updateFilter = (patch: Record<string, any>) => {
    setFilterState('students', patch);
  };

  const filteredStudents = useMemo(() => {
    const term = (filterState.search || '').trim().toLowerCase();
    const list = students.filter((s: any) => {
      const matchesSearch =
        !term ||
        (s.name || '').toLowerCase().includes(term) ||
        (s.username || '').toLowerCase().includes(term) ||
        (s.email || '').toLowerCase().includes(term) ||
        (s.student_number || '').toLowerCase().includes(term);

      const hasActivity = (s.sessions_count || 0) > 0 || (s.progress?.completion_percentage || 0) > 0;
      const matchesActivity =
        filterState.activityFilter === 'all' ||
        (filterState.activityFilter === 'active' && hasActivity) ||
        (filterState.activityFilter === 'inactive' && !hasActivity);

      return matchesSearch && matchesActivity;
    });

    return [...list].sort((a: any, b: any) => {
      if (filterState.sortBy === 'progress') {
        const pa = a.progress?.completion_percentage ?? -1;
        const pb = b.progress?.completion_percentage ?? -1;
        return pb - pa;
      }
      if (filterState.sortBy === 'sessions') {
        return (b.sessions_count || 0) - (a.sessions_count || 0);
      }
      return (a.name || a.username || '').localeCompare(b.name || b.username || '', 'ar');
    });
  }, [students, filterState.search, filterState.activityFilter, filterState.sortBy]);

  const selectedStudentSessions = useMemo(() => {
    if (!selectedStudent) return [];
    return recentSessions.filter((sess: any) => sess.student_id === selectedStudent.id);
  }, [selectedStudent, recentSessions]);

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-gold-400" />
            <h1 className="text-xl font-bold text-foreground">طلاب المقرر</h1>
            <Badge variant="outline" className="text-xs font-mono">
              {studentsCount} طالب
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            إدارة الطلاب المسجلين رسمياً في الشعبة الأكاديمية ({course.section_code || 'العامة'}) ومتابعة تقدمهم.
          </p>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Input
            placeholder="بحث بالاسم أو الرقم الجامعي أو البريد..."
            value={filterState.search}
            onChange={(e) => updateFilter({ search: e.target.value })}
            className="bg-navy-900 border-border text-xs pl-9 pr-3"
          />
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
        </div>

        <select
          aria-label="تصفية حسب النشاط"
          value={filterState.activityFilter}
          onChange={(e) => updateFilter({ activityFilter: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
        >
          <option value="all">جميع الطلاب</option>
          <option value="active">لديهم نشاط تدريبي</option>
          <option value="inactive">لم يبدؤوا التدريب بعد</option>
        </select>

        <select
          aria-label="ترتيب الطلاب"
          value={filterState.sortBy}
          onChange={(e) => updateFilter({ sortBy: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
        >
          <option value="name">الاسم (أبجدياً)</option>
          <option value="progress">الأعلى إنجازاً</option>
          <option value="sessions">الأكثر جلسات</option>
        </select>
      </div>

      {/* Students Table or Empty State */}
      {students.length === 0 ? (
        <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-muted-foreground">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-foreground">لا يوجد طلاب مسجلون حالياً</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            لم يقم مشرف الجامعة أو منسق الكلية بربط طلاب بهذه الشعبة حتى الآن.
          </p>
        </Card>
      ) : filteredStudents.length === 0 ? (
        <Card className="p-10 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-2">
          <h3 className="text-sm font-bold text-foreground">لا توجد نتائج مطابقة</h3>
          <p className="text-xs text-muted-foreground">
            جرّب تعديل عبارة البحث أو مرشح النشاط.
          </p>
        </Card>
      ) : (
        <Card className="bg-card border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-navy-900/80 border-b border-border text-muted-foreground font-semibold">
                <tr>
                  <th className="p-3.5 pr-4">الطالب</th>
                  <th className="p-3.5">الرقم الجامعي</th>
                  <th className="p-3.5">القسم</th>
                  <th className="p-3.5">نسبة التقدم</th>
                  <th className="p-3.5">الجلسات</th>
                  <th className="p-3.5">آخر نشاط</th>
                  <th className="p-3.5">الحالة</th>
                  <th className="p-3.5 pl-4 text-center">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredStudents.map((s: any, idx: number) => {
                  const pct = s.progress ? s.progress.completion_percentage : null;
                  return (
                    <tr key={s.id || idx} className="hover:bg-navy-900/40 transition-colors">
                      <td className="p-3.5 pr-4 font-bold text-foreground">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 font-bold text-[11px] shrink-0">
                            {(s.name || s.username || 'ط')[0]}
                          </div>
                          <div>
                            <div>{s.name || s.username}</div>
                            <div className="text-[10px] text-muted-foreground font-mono">@{s.username}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-muted-foreground">
                        {s.student_number || '—'}
                      </td>
                      <td className="p-3.5 text-muted-foreground">
                        {s.department || 'أمن سيبراني'}
                      </td>
                      <td className="p-3.5 font-mono">
                        {pct !== null ? (
                          <div className="flex items-center gap-2 min-w-[90px]">
                            <div className="flex-1 h-1.5 rounded-full bg-navy-900 overflow-hidden">
                              <div
                                className="h-full bg-gold-400 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-foreground">{pct}%</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-muted-foreground">
                        {s.sessions_count || 0}
                      </td>
                      <td className="p-3.5 font-mono text-muted-foreground text-[11px]">
                        {s.last_activity_at
                          ? new Date(s.last_activity_at).toLocaleDateString('ar-EG')
                          : '—'}
                      </td>
                      <td className="p-3.5">
                        <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">
                          {s.status === 'active' ? 'مسجل ونشط' : s.status || 'نشط'}
                        </Badge>
                      </td>
                      <td className="p-3.5 pl-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedStudent(s)}
                          className="gap-1 text-xs text-gold-400 hover:text-gold-300 hover:bg-gold-500/10"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>عرض</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Student Detail Sheet */}
      <Sheet open={!!selectedStudent} onOpenChange={(open) => !open && setSelectedStudent(null)}>
        <SheetContent side="left" className="w-full sm:max-w-lg bg-navy-950 border-border text-foreground overflow-y-auto" dir="rtl">
          {selectedStudent && (
            <div className="space-y-6 pt-4">
              <SheetHeader className="text-right space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 font-bold text-base">
                    {(selectedStudent.name || selectedStudent.username || 'ط')[0]}
                  </div>
                  <div>
                    <SheetTitle className="text-base font-bold text-foreground">
                      {selectedStudent.name || selectedStudent.username}
                    </SheetTitle>
                    <SheetDescription className="text-xs font-mono text-muted-foreground">
                      @{selectedStudent.username} • {selectedStudent.student_number || 'بدون رقم جامعي'}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              {/* Basic Academic Info */}
              <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-2.5 text-xs">
                <h4 className="font-bold text-foreground">البيانات الأساسية</h4>
                <div className="flex items-center justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    البريد الإلكتروني
                  </span>
                  <span className="font-mono text-foreground">{selectedStudent.email || '—'}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-border/50">
                  <span className="text-muted-foreground">القسم / المستوى</span>
                  <span className="text-foreground">
                    {selectedStudent.department || 'أمن سيبراني'}
                    {selectedStudent.academic_level ? ` • ${selectedStudent.academic_level}` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-muted-foreground inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    تاريخ التسجيل
                  </span>
                  <span className="font-mono text-foreground">
                    {selectedStudent.enrolled_at
                      ? new Date(selectedStudent.enrolled_at).toLocaleDateString('ar-EG')
                      : '—'}
                  </span>
                </div>
              </div>

              {/* Progress Metrics */}
              <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-3 text-xs">
                <h4 className="font-bold text-foreground flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-gold-400" />
                  <span>مؤشرات التقدم في المقرر</span>
                </h4>
                {selectedStudent.progress ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-navy-950 border border-border/60">
                      <span className="text-muted-foreground block">نسبة الإنجاز</span>
                      <span className="text-lg font-bold font-mono text-gold-400">
                        {selectedStudent.progress.completion_percentage}%
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-navy-950 border border-border/60">
                      <span className="text-muted-foreground block">المعامل المكتملة</span>
                      <span className="text-lg font-bold font-mono text-emerald-400">
                        {selectedStudent.progress.labs_completed}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-navy-950 border border-border/60">
                      <span className="text-muted-foreground block">الأنشطة المكتملة</span>
                      <span className="text-lg font-bold font-mono text-foreground">
                        {selectedStudent.progress.activities_completed}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-navy-950 border border-border/60">
                      <span className="text-muted-foreground block">الاختبارات المكتملة</span>
                      <span className="text-lg font-bold font-mono text-foreground">
                        {selectedStudent.progress.exams_completed}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    لم يتم تسجيل سجل تقدم رقمي لهذا الطالب في الشعبة بعد.
                  </p>
                )}
              </div>

              {/* Recent Sessions for this Student */}
              <div className="p-4 rounded-xl bg-navy-900/70 border border-border/80 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-foreground flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-cyber-cyan" />
                    <span>جلسات المعامل ({selectedStudent.sessions_count || 0})</span>
                  </h4>
                </div>
                {selectedStudentSessions.length === 0 ? (
                  <p className="text-muted-foreground">لا توجد جلسات تشغيل مسجلة لهذا الطالب في المقرر.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedStudentSessions.map((sess: any) => {
                      const st = SESSION_STATUS_LABELS[sess.status] || {
                        label: sess.status,
                        cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
                      };
                      return (
                        <div
                          key={sess.id}
                          className="p-2.5 rounded-lg bg-navy-950 border border-border/60 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate">{sess.lab_name}</p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {sess.created_at
                                ? new Date(sess.created_at).toLocaleString('ar-EG')
                                : '—'}
                            </p>
                          </div>
                          <Badge className={`${st.cls} text-[10px] shrink-0`}>{st.label}</Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
