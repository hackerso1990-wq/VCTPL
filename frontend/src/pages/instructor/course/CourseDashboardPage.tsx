import React from 'react';
import { Link } from 'react-router-dom';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import {
  Users,
  FlaskConical,
  ClipboardList,
  BarChart3,
  Settings,
  ArrowLeft,
  Shield,
  Clock,
  Building2,
  BookOpen,
  Layers,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const CourseDashboardPage: React.FC = () => {
  const {
    courseId,
    course,
    studentsCount,
    labsCount,
    proposalsCount,
    activitiesCount,
    labs,
    proposals,
    progressSummary,
  } = useCourseWorkspace();

  const isCourseActive = String(course.status || 'active').toLowerCase() === 'active';
  const pendingProposalsCount = proposals.filter(
    (p: any) => p.status === 'pending' || p.status === 'needs_info'
  ).length;

  const progressMetricDisplay =
    progressSummary.avg_completion_percentage !== null
      ? `${progressSummary.avg_completion_percentage}%`
      : progressSummary.total_sessions_count > 0
      ? `${progressSummary.total_sessions_count}`
      : '—';

  const progressMetricSubtext =
    progressSummary.avg_completion_percentage !== null
      ? `متوسط إنجاز (${progressSummary.students_with_progress_count} طالب)`
      : progressSummary.total_sessions_count > 0
      ? 'جلسة تدريبية مسجلة'
      : 'لا توجد جلسات مسجلة بعد';

  const summaryCards = [
    {
      id: 'students',
      title: 'الطلاب',
      value: studentsCount,
      unit: studentsCount === 1 ? 'طالب مسجل' : 'طالب مسجل',
      description: 'استعراض قائمة طلاب الشعبة، البحث والتصفية، ومتابعة ملف كل طالب.',
      href: `/instructor/courses/${courseId}/students`,
      icon: Users,
      accentClass: 'bg-gold-500/15 border-gold-500/30 text-gold-400',
      hoverBorderClass: 'hover:border-gold-500/50',
      badge: null,
    },
    {
      id: 'labs',
      title: 'المعامل',
      value: labsCount,
      unit: 'معمل معتمد',
      description: 'إدارة المعامل المرتبطة بالمقرر، استعراض أهدافها، واقتراح معامل جديدة.',
      href: `/instructor/courses/${courseId}/labs`,
      icon: FlaskConical,
      accentClass: 'bg-cyber-blue/15 border-cyber-blue/30 text-cyber-cyan',
      hoverBorderClass: 'hover:border-cyber-cyan/50',
      badge:
        pendingProposalsCount > 0
          ? `${pendingProposalsCount} مقترح قيد المراجعة`
          : proposalsCount > 0
          ? `${proposalsCount} مقترح`
          : null,
    },
    {
      id: 'activities',
      title: 'الأنشطة والتكليفات',
      value: activitiesCount,
      unit: 'تكليف ونشاط',
      description: 'متابعة التكليفات المعملية والأنشطة التفاعلية ومواعيد التسليم والمحاولات.',
      href: `/instructor/courses/${courseId}/activities`,
      icon: ClipboardList,
      accentClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
      hoverBorderClass: 'hover:border-emerald-500/50',
      badge: null,
    },
    {
      id: 'reports',
      title: 'التقدم والنتائج',
      value: progressMetricDisplay,
      unit: progressMetricSubtext,
      description: 'تحليل أداء الطلاب في المعامل، الجلسات الحية، ومؤشرات الإنجاز الفعلية.',
      href: `/instructor/courses/${courseId}/reports`,
      icon: BarChart3,
      accentClass: 'bg-amber-500/15 border-amber-500/30 text-amber-400',
      hoverBorderClass: 'hover:border-amber-500/50',
      badge:
        progressSummary.active_sessions_count > 0
          ? `${progressSummary.active_sessions_count} جلسة نشطة`
          : null,
    },
  ];

  const getCategoryLabel = (category: string) => {
    switch (category?.toLowerCase()) {
      case 'web':
        return 'أمن الويب';
      case 'network':
        return 'أمن الشبكات';
      case 'crypto':
        return 'التشفير';
      case 'forensics':
        return 'الأدلة الجنائية';
      case 'system':
        return 'أمن الأنظمة';
      case 'reverse':
        return 'الهندسة العكسية';
      default:
        return category || 'عام';
    }
  };

  return (
    <div className="space-y-8 pb-12" dir="rtl">
      {/* A. Course Header (رأس المقرر) */}
      <Card className="p-6 bg-card border-border/80 relative overflow-hidden shadow-sm">
        <div className="absolute -left-16 -top-16 w-48 h-48 bg-gold-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-gold-500/20 to-navy-900 border border-gold-500/30 flex items-center justify-center text-gold-400 shrink-0 shadow-sm">
              <Shield className="w-7 h-7" />
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-gold-500/15 text-gold-300 border border-gold-500/30">
                  {course.code}
                </span>
                <Badge
                  variant={isCourseActive ? 'default' : 'secondary'}
                  className={
                    isCourseActive
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[11px]'
                      : 'bg-slate-500/15 text-slate-300 border-slate-500/30 text-[11px]'
                  }
                >
                  {isCourseActive ? 'نشط' : course.status || 'غير نشط'}
                </Badge>
                {course.assignment_type && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-navy-900 border border-border text-muted-foreground font-medium">
                    {course.assignment_type === 'LEAD' ? 'أستاذ المقرر الرئيسي' : course.assignment_type}
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
                {course.title}
              </h1>

              {course.description && (
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-3xl">
                  {course.description}
                </p>
              )}

              {/* Contextual Metadata */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted-foreground">
                {course.university?.name && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-gold-400" />
                    <span>{course.university.name}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyber-cyan" />
                  <span>الشعبة: <strong className="font-mono text-foreground">{course.section_code || '—'}</strong></span>
                </span>
                {(course.term || course.academic_year) && (
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {[course.term, course.academic_year].filter(Boolean).join(' • ')}
                    </span>
                  </span>
                )}
                {course.credit_hours && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{course.credit_hours} ساعات معتمدة</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Course Settings Gear Button */}
          <div className="flex items-center gap-2 shrink-0 self-start">
            <Link
              to={`/instructor/courses/${courseId}/settings`}
              aria-label="إعدادات المقرر"
              title="إعدادات المقرر"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-border bg-navy-900/80 text-muted-foreground hover:text-gold-400 hover:border-gold-500/40 hover:bg-navy-900 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60"
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </Card>

      {/* B. Interactive Summary Cards (مربعات ملخص المقرر التفاعلية) */}
      <section className="space-y-3" aria-labelledby="course-sections-heading">
        <div className="flex items-center justify-between">
          <h2 id="course-sections-heading" className="text-sm font-bold text-foreground">
            أقسام مساحة المقرر
          </h2>
          <span className="text-[11px] text-muted-foreground">
            اختر القسم للانتقال المباشر إلى أدواته وتفاصيله
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.id}
                to={card.href}
                className={`group block rounded-2xl border border-border/80 bg-card p-6 transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70 ${card.hoverBorderClass}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${card.accentClass}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-foreground group-hover:text-gold-400 transition-colors">
                        {card.title}
                      </h3>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-black font-mono text-foreground">
                          {card.value}
                        </span>
                        <span className="text-xs text-muted-foreground">{card.unit}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-navy-900/70 border border-border/70 text-muted-foreground group-hover:text-gold-400 group-hover:border-gold-500/40 transition-all">
                      <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                    </span>
                    {card.badge && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gold-500/15 text-gold-300 border border-gold-500/30">
                        {card.badge}
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed mt-4 pt-3 border-t border-border/50">
                  {card.description}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* C. Quick Labs Preview (معاينة مختصرة للمعامل المعتمدة) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-gold-400" />
            <h2 className="text-sm font-bold text-foreground">معاينة المعامل المرتبطة</h2>
          </div>
          <Link to={`/instructor/courses/${courseId}/labs`}>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-gold-400 hover:text-gold-300">
              <span>إدارة كافة المعامل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {labs.length === 0 ? (
          <Card className="p-6 bg-card/60 border-dashed border-border rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-right">
              <p className="text-xs font-bold text-foreground">لا توجد معامل معتمدة مرتبطة بهذا المقرر بعد</p>
              <p className="text-[11px] text-muted-foreground">
                يمكنك الانتقال إلى صفحة المعامل لاقتراح معمل جديد أو متابعة حالة مقترحاتك السابقة.
              </p>
            </div>
            <Link to={`/instructor/courses/${courseId}/labs`}>
              <Button variant="outline" size="sm" className="text-xs border-gold-500/30 text-gold-400 hover:bg-gold-500/10">
                الانتقال إلى صفحة المعامل
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {labs.slice(0, 3).map((lab: any, idx: number) => (
              <Link
                key={lab.course_lab_id || lab.lab_id || idx}
                to={`/instructor/courses/${courseId}/labs`}
                className="block rounded-xl border border-border/80 bg-card p-4 hover:border-gold-500/40 transition-all group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-navy-900 border border-border text-muted-foreground">
                    معمل #{lab.order_index || idx + 1}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {getCategoryLabel(lab.category)}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-foreground group-hover:text-gold-400 transition-colors line-clamp-1">
                  {lab.name || lab.title}
                </h3>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/40 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gold-400" />
                    {lab.max_duration_min || 120} د
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    {lab.sessions_count || 0} جلسة
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
