import React, { useMemo } from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import {
  BarChart3,
  Users,
  FlaskConical,
  Activity,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const SESSION_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  RUNNING: { label: 'يعمل الآن', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  STOPPED: { label: 'مكتمل/منتهي', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  EXPIRED: { label: 'انتهى الوقت', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  FAILED: { label: 'فشل التشغيل', cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
  QUEUED: { label: 'في الانتظار', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  PROVISIONING: { label: 'جاري التجهيز', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
};

export const CourseReportsPage: React.FC = () => {
  const {
    course,
    students,
    studentsCount,
    labs,
    labsCount,
    progressSummary,
    recentSessions,
    getFilterState,
    setFilterState,
  } = useCourseWorkspace();

  const filterState = getFilterState('reports', {
    studentId: 'all',
    labId: 'all',
    sessionStatus: 'all',
  });

  const updateFilter = (patch: Record<string, any>) => {
    setFilterState('reports', patch);
  };

  const filteredSessions = useMemo(() => {
    return recentSessions.filter((s: any) => {
      const matchStudent = filterState.studentId === 'all' || s.student_id === filterState.studentId;
      const matchLab = filterState.labId === 'all' || s.lab_id === filterState.labId;
      const matchStatus = filterState.sessionStatus === 'all' || s.status === filterState.sessionStatus;
      return matchStudent && matchLab && matchStatus;
    });
  }, [recentSessions, filterState.studentId, filterState.labId, filterState.sessionStatus]);

  const studentsNeedingAttention = useMemo(() => {
    return students.filter(
      (s: any) =>
        (s.sessions_count || 0) === 0 &&
        (!s.progress || Number(s.progress.completion_percentage || 0) === 0)
    );
  }, [students]);

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-gold-400" />
          <h1 className="text-xl font-bold text-foreground">التقدم والنتائج</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          تحليل الأداء الفعلي للطلاب وجلسات المعامل في الشعبة ({course.section_code || 'العامة'}).
        </p>
      </div>

      {/* Real KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 bg-card border-border">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">إجمالي الطلاب</p>
            <Users className="w-4 h-4 text-gold-400" />
          </div>
          <h3 className="text-2xl font-bold font-mono text-foreground mt-2">{studentsCount}</h3>
          <p className="text-[11px] text-muted-foreground mt-1">
            {studentsNeedingAttention.length > 0
              ? `${studentsNeedingAttention.length} لم يبدأ التدريب بعد`
              : 'الجميع لديهم نشاط مسجل'}
          </p>
        </Card>

        <Card className="p-5 bg-card border-border">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">المعامل المعتمدة</p>
            <FlaskConical className="w-4 h-4 text-cyber-cyan" />
          </div>
          <h3 className="text-2xl font-bold font-mono text-gold-400 mt-2">{labsCount}</h3>
          <p className="text-[11px] text-muted-foreground mt-1">معامل مرتبطة بالمقرر</p>
        </Card>

        <Card className="p-5 bg-card border-border">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">إجمالي الجلسات</p>
            <Clock className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="text-2xl font-bold font-mono text-foreground mt-2">
            {progressSummary.total_sessions_count}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-1">
            {progressSummary.active_sessions_count} جلسة نشطة حالياً
          </p>
        </Card>

        <Card className="p-5 bg-card border-border">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">متوسط نسبة الإنجاز</p>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <h3 className="text-2xl font-bold font-mono text-emerald-400 mt-2">
            {progressSummary.avg_completion_percentage !== null
              ? `${progressSummary.avg_completion_percentage}%`
              : '—'}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-1">
            {progressSummary.avg_completion_percentage !== null
              ? `محسوب لـ ${progressSummary.students_with_progress_count} طالب`
              : 'لا توجد سجلات تقدم محسوبة بعد'}
          </p>
        </Card>
      </div>

      {/* Filters for Sessions & Breakdown */}
      <Card className="p-4 bg-card border-border/80 flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <select
          aria-label="تصفية حسب الطالب"
          value={filterState.studentId}
          onChange={(e) => updateFilter({ studentId: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500 flex-1"
        >
          <option value="all">جميع الطلاب</option>
          {students.map((s: any) => (
            <option key={s.id} value={s.id}>
              {s.name || s.username}
            </option>
          ))}
        </select>

        <select
          aria-label="تصفية حسب المعمل"
          value={filterState.labId}
          onChange={(e) => updateFilter({ labId: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500 flex-1"
        >
          <option value="all">جميع المعامل</option>
          {labs.map((l: any) => (
            <option key={l.lab_id} value={l.lab_id}>
              {l.name || l.title}
            </option>
          ))}
        </select>

        <select
          aria-label="تصفية حسب حالة الجلسة"
          value={filterState.sessionStatus}
          onChange={(e) => updateFilter({ sessionStatus: e.target.value })}
          className="h-9 rounded-md border border-border bg-navy-900 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500 flex-1"
        >
          <option value="all">جميع حالات الجلسات</option>
          {Object.entries(SESSION_STATUS_LABELS).map(([key, val]) => (
            <option key={key} value={key}>
              {val.label}
            </option>
          ))}
        </select>
      </Card>

      {/* Student Performance Table */}
      <Card className="bg-card border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground">ملخص أداء الطلاب في الشعبة</h2>
          <span className="text-xs text-muted-foreground font-mono">{students.length} طالب</span>
        </div>

        {students.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            لا يوجد طلاب مسجلون في هذه الشعبة لعرض تقاريرهم.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-navy-900/80 border-b border-border text-muted-foreground font-semibold">
                <tr>
                  <th className="p-3.5 pr-4">الطالب</th>
                  <th className="p-3.5">المعامل المكتملة</th>
                  <th className="p-3.5">الأنشطة المكتملة</th>
                  <th className="p-3.5">عدد الجلسات</th>
                  <th className="p-3.5">نسبة الإنجاز</th>
                  <th className="p-3.5 pl-4">آخر نشاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {students
                  .filter((s: any) => filterState.studentId === 'all' || s.id === filterState.studentId)
                  .map((s: any) => (
                    <tr key={s.id} className="hover:bg-navy-900/40 transition-colors">
                      <td className="p-3.5 pr-4 font-bold text-foreground">
                        {s.name || s.username}
                      </td>
                      <td className="p-3.5 font-mono text-muted-foreground">
                        {s.progress ? s.progress.labs_completed : '—'}
                      </td>
                      <td className="p-3.5 font-mono text-muted-foreground">
                        {s.progress ? s.progress.activities_completed : '—'}
                      </td>
                      <td className="p-3.5 font-mono text-foreground">{s.sessions_count || 0}</td>
                      <td className="p-3.5 font-mono font-bold text-gold-400">
                        {s.progress ? `${s.progress.completion_percentage}%` : '—'}
                      </td>
                      <td className="p-3.5 pl-4 font-mono text-muted-foreground text-[11px]">
                        {s.last_activity_at
                          ? new Date(s.last_activity_at).toLocaleDateString('ar-EG')
                          : '—'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recent Lab Sessions */}
      <Card className="bg-card border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground">سجل جلسات المعامل الأخيرة</h2>
          <span className="text-xs text-muted-foreground font-mono">
            {filteredSessions.length} جلسة
          </span>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <AlertCircle className="w-6 h-6 text-muted-foreground mx-auto" />
            <p className="text-xs font-bold text-foreground">لا توجد جلسات معامل مطابقة</p>
            <p className="text-[11px] text-muted-foreground">
              لم يقم الطلاب بتشغيل أي جلسة معملية مطابقة للمرشحات الحالية حتى الآن.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-navy-900/80 border-b border-border text-muted-foreground font-semibold">
                <tr>
                  <th className="p-3.5 pr-4">الطالب</th>
                  <th className="p-3.5">المعمل</th>
                  <th className="p-3.5">السيناريو</th>
                  <th className="p-3.5">الحالة</th>
                  <th className="p-3.5 pl-4">تاريخ الإنشاء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredSessions.map((sess: any) => {
                  const st = SESSION_STATUS_LABELS[sess.status] || {
                    label: sess.status,
                    cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
                  };
                  return (
                    <tr key={sess.id} className="hover:bg-navy-900/40 transition-colors">
                      <td className="p-3.5 pr-4 font-bold text-foreground">
                        {sess.student_name}
                      </td>
                      <td className="p-3.5 text-foreground">{sess.lab_name}</td>
                      <td className="p-3.5 text-muted-foreground">{sess.scenario_title || '—'}</td>
                      <td className="p-3.5">
                        <Badge className={`${st.cls} text-[10px]`}>{st.label}</Badge>
                      </td>
                      <td className="p-3.5 pl-4 font-mono text-muted-foreground text-[11px]">
                        {sess.created_at
                          ? new Date(sess.created_at).toLocaleString('ar-EG')
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
