import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { coursesApi } from '@/api/client';
import {
  Users,
  BookOpen,
  FlaskConical,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  GraduationCap,
  Building2,
  Calendar,
  Layers,
  RefreshCw,
  AlertCircle,
  FileCode,
  Shield,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export const InstructorDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load instructor assigned courses from Backend
  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await coursesApi.getInstructorCourses();
      if (res && res.ok) {
        setCourses(res.courses || []);
      } else {
        setError('تعذر استرجاع المقررات المسندة.');
      }
    } catch (err: any) {
      console.error('Failed to load instructor courses:', err);
      if (err?.status === 403) {
        setError('غير مصرح لك بالوصول: حسابك لا يملك صلاحية عضو هيئة تدريس نشط.');
      } else {
        setError(err?.message || 'حدث خطأ أثناء تحميل المقررات المسندة.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // Dynamic Time Greeting
  const currentHour = new Date().getHours();
  const timeGreeting =
    currentHour >= 5 && currentHour < 12
      ? 'صباح الخير'
      : currentHour >= 12 && currentHour < 17
      ? 'طاب يومك'
      : 'مساء الخير';

  // Instructor User Name
  const instructorFullName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.username ||
    'أستاذ المقرر';

  // University Affiliation from actual user data
  const instructorMembership =
    user?.memberships?.find((m: any) => m.membership_type === 'instructor') ||
    user?.memberships?.[0];
  const universityName = instructorMembership?.university?.name || 'جامعة معتمدة';
  const universityCode = instructorMembership?.university?.code || 'UNIV';
  const universityLogoUrl = (instructorMembership?.university as any)?.logo_url;
  const departmentName = user?.instructor_profile?.department;
  const jobTitle = user?.instructor_profile?.job_title || 'عضو هيئة تدريس';

  // Featured Pedagogical Suggestion (3.3)
  const hasCoursesWithZeroLabs = courses.some((c) => (c.labs_count || 0) === 0);
  const firstCourseWithZeroLabs = courses.find((c) => (c.labs_count || 0) === 0);

  const featuredSuggestion = hasCoursesWithZeroLabs && firstCourseWithZeroLabs
    ? {
        badge: 'توصية تعليمية',
        title: `إضافة أول معمل تطبيقي لمقرر (${firstCourseWithZeroLabs.code})`,
        description: `المقرر الأكاديمي «${firstCourseWithZeroLabs.title}» لا يحتوي حالياً على معامل تدريبية مرتبطة. يمكنك إضافة معمل تطبيقي لتمكين الطلاب من الممارسة العملية.`,
        actionText: 'دخول المقرر وإضافة معمل',
        actionUrl: `/instructor/courses/${firstCourseWithZeroLabs.id}`,
        icon: FlaskConical,
      }
    : {
        badge: 'توصية تعليمية',
        title: 'تقديم مقترح معمل تدريبي أو سيناريو سيبراني جديد',
        description: 'يمكنك المساهمة في إثراء بنك المعامل المركزية للمنصة من خلال تقديم مقترح سيناريو هجوم ودفاع معتمد وفق إطار عمل NICE السيبراني.',
        actionText: 'إرسال مقترح معمل',
        actionUrl: '/instructor/proposals',
        icon: Sparkles,
      };

  return (
    <div className="space-y-8 pb-16 select-none" dir="rtl">
      {/* 3.2 Welcome Hero Section (منطقة الترحيب بالمدرب) */}
      <section className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-navy-900/90 via-navy-950 to-navy-900/80 p-6 sm:p-8 shadow-sm">
        <div className="absolute -left-12 -top-12 h-48 w-48 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-cyber-blue/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Instructor & University Info */}
          <div className="flex items-start sm:items-center gap-4">
            {/* University Logo or Institutional Emblem */}
            <div className="relative shrink-0">
              {universityLogoUrl ? (
                <img
                  src={universityLogoUrl}
                  alt={universityName}
                  className="w-16 h-16 rounded-2xl object-contain bg-navy-950 p-2 border border-gold-500/30 shadow-md"
                />
              ) : (
                <div
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-navy-900 via-navy-950 to-navy-900 border border-gold-500/30 flex flex-col items-center justify-center text-center p-1.5 shadow-md shadow-gold-500/5"
                  title={universityName}
                >
                  <Building2 className="w-6 h-6 text-gold-400 mb-0.5" />
                  <span className="text-[10px] font-mono font-bold text-gold-300 leading-none">
                    {universityCode}
                  </span>
                </div>
              )}
            </div>

            {/* Welcome Text */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-gold-400 font-mono">
                  {timeGreeting}، {jobTitle}
                </span>
                <Badge variant="gold" className="text-[10px] px-2 py-0.5">
                  حساب أكاديمي معتمد
                </Badge>
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                د. {instructorFullName}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-0.5">
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <Building2 className="w-3.5 h-3.5 text-gold-400" />
                  {universityName}
                </span>

                {departmentName && (
                  <>
                    <span className="text-muted-foreground/40">•</span>
                    <span className="flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-cyber-cyan" />
                      {departmentName}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats or Actions */}
          <div className="flex items-center gap-3 self-start md:self-auto shrink-0">
            <Link to="/instructor/proposals">
              <Button variant="outline" size="sm" className="gap-2 text-xs border-border bg-navy-900/60 hover:bg-navy-900">
                <FileCode className="w-3.5 h-3.5 text-gold-400" />
                <span>مقترحات المحتوى</span>
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={loadCourses}
              disabled={loading}
              className="gap-2 text-xs border-border bg-navy-900/60 hover:bg-navy-900"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">تحديث</span>
            </Button>
          </div>
        </div>

        {/* Short Pedagogical Context Line */}
        <p className="text-xs text-muted-foreground mt-4 pt-4 border-t border-border/50 max-w-2xl leading-relaxed">
          أهلاً بك في مساحتك التدريسية المركزية لمنصة VCTP. يمكنك متابعة مقرراتك الأكاديمية المسندة، والاطلاع على أداء الطلاب وإدارة المعامل التطبيقية للشعب.
        </p>
      </section>

      {/* 3.3 Featured Suggestion Area (منطقة الاقتراح المميز) */}
      <section>
        <Card className="relative overflow-hidden bg-gradient-to-r from-gold-500/10 via-card to-card border-gold-500/25 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                <featuredSuggestion.icon className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] bg-gold-500/10 text-gold-400 border-gold-500/30">
                    {featuredSuggestion.badge}
                  </Badge>
                  <h3 className="text-sm font-bold text-foreground">
                    {featuredSuggestion.title}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed max-w-3xl">
                  {featuredSuggestion.description}
                </p>
              </div>
            </div>

            <Link to={featuredSuggestion.actionUrl} className="shrink-0 self-end sm:self-center">
              <Button size="sm" className="gap-2 text-xs bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold shadow-gold-sm">
                <span>{featuredSuggestion.actionText}</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* 3.4 My Courses Section (قسم مقرراتي - المحور الأساسي) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-gold-400" />
              <h2 className="text-lg font-bold text-foreground">
                مقرراتي المسندة
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              المقررات الأكاديمية والشعب الدراسية المكلف بتدريسها خلال العام الجامعي الحالي.
            </p>
          </div>

          {!loading && courses.length > 0 && (
            <span className="text-xs font-mono text-muted-foreground bg-navy-900 px-2.5 py-1 rounded-lg border border-border">
              {courses.length} مقرر نشط
            </span>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="p-5 space-y-4 bg-card border-border">
                <Skeleton className="h-32 w-full rounded-xl" />
                <Skeleton className="h-5 w-3/4 rounded" />
                <Skeleton className="h-4 w-1/2 rounded" />
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Skeleton className="h-10 rounded" />
                  <Skeleton className="h-10 rounded" />
                </div>
                <Skeleton className="h-10 w-full rounded-xl" />
              </Card>
            ))}
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <Card className="p-8 text-center bg-card border-rose-500/30 space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
            <h3 className="text-sm font-bold text-foreground">تعذر استرجاع المقررات المسندة</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">{error}</p>
            <Button variant="outline" size="sm" onClick={loadCourses} className="gap-2 text-xs">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </Button>
          </Card>
        )}

        {/* Empty State */}
        {!loading && !error && courses.length === 0 && (
          <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-muted-foreground">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              لم يتم إسناد أي مقررات دراسية لحسابك حتى الآن
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              يرجى التواصل مع منسق الكلية أو مشرف النظام في جامعتك ({universityName}) لإسناد الشعب والمقررات الأكاديمية الخاصة بك في المنصة.
            </p>
          </Card>
        )}

        {/* Courses Grid */}
        {!loading && !error && courses.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course: any) => {
              // Cyber Gradient for thumbnail based on code
              const isWeb = course.code?.toLowerCase().includes('sec') || course.code?.toLowerCase().includes('web');
              const bannerGradient = isWeb
                ? 'from-blue-600/30 via-navy-900 to-navy-950'
                : 'from-amber-600/25 via-navy-900 to-navy-950';

              return (
                <Card
                  key={course.id || course.university_course_id}
                  className="bg-card border-border/80 hover:border-gold-500/40 transition-all duration-300 flex flex-col justify-between overflow-hidden group shadow-sm hover:shadow-lg hover:shadow-gold-500/5"
                >
                  <div>
                    {/* Course Thumbnail / Header Visual (1) */}
                    <div className={`h-36 bg-gradient-to-br ${bannerGradient} p-4 flex flex-col justify-between relative overflow-hidden border-b border-border/60`}>
                      <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-gold-500/10 rounded-full blur-2xl group-hover:bg-gold-500/20 transition-all duration-500" />

                      {/* Top Badges */}
                      <div className="flex items-center justify-between z-10">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-navy-950/90 text-gold-300 border border-gold-500/30 shadow-sm">
                          {course.code}
                        </span>

                        {/* Status (3) */}
                        <Badge
                          variant="default"
                          className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] font-bold"
                        >
                          {course.status === 'active' ? 'نشط' : course.status || 'نشط'}
                        </Badge>
                      </div>

                      {/* Bottom Info inside thumbnail */}
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground z-10">
                        <span className="font-mono bg-navy-950/60 px-2 py-0.5 rounded border border-border/60 text-foreground">
                          شعبة: {course.section_code || 'SEC-01'}
                        </span>
                        <span>{course.university_name || universityName}</span>
                      </div>
                    </div>

                    {/* Course Body */}
                    <div className="p-5 space-y-4">
                      {/* Course Title (2) */}
                      <div>
                        <h3 className="text-base font-bold text-foreground group-hover:text-gold-400 transition-colors line-clamp-2 leading-snug min-h-[44px]">
                          {course.title}
                        </h3>
                        {course.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5 leading-relaxed">
                            {course.description}
                          </p>
                        )}
                      </div>

                      {/* Course Details Grid (4, 5, 6) */}
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/60 text-xs">
                        {/* Enrolled Students (4) */}
                        <div className="p-2.5 rounded-xl bg-navy-900/60 border border-border/60 flex items-center gap-2">
                          <Users className="w-4 h-4 text-gold-400 shrink-0" />
                          <div>
                            <div className="text-[10px] text-muted-foreground">الطلاب المسجلون</div>
                            <div className="font-bold text-foreground font-mono">
                              {course.students_count || 0} طالب
                            </div>
                          </div>
                        </div>

                        {/* Labs Count */}
                        <div className="p-2.5 rounded-xl bg-navy-900/60 border border-border/60 flex items-center gap-2">
                          <FlaskConical className="w-4 h-4 text-cyber-cyan shrink-0" />
                          <div>
                            <div className="text-[10px] text-muted-foreground">المعامل المرتبطة</div>
                            <div className="font-bold text-foreground font-mono">
                              {course.labs_count || 0} معمل
                            </div>
                          </div>
                        </div>

                        {/* Level (5) */}
                        <div className="p-2.5 rounded-xl bg-navy-900/40 border border-border/40 flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div>
                            <div className="text-[10px] text-muted-foreground">المستوى الأكاديمي</div>
                            <div className="font-semibold text-foreground text-[11px] truncate">
                              {course.level || 'المستوى الرابع'}
                            </div>
                          </div>
                        </div>

                        {/* Semester / Academic Year (6) */}
                        <div className="p-2.5 rounded-xl bg-navy-900/40 border border-border/40 flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
                          <div>
                            <div className="text-[10px] text-muted-foreground">الفصل الدراسي</div>
                            <div className="font-semibold text-foreground text-[11px] truncate">
                              {course.term || 'الفصل الأول'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Course Action Button (7) */}
                  <div className="p-5 pt-0">
                    <Button
                      onClick={() => navigate(`/instructor/courses/${course.id || course.university_course_id}`)}
                      className="w-full gap-2 bg-gradient-to-r from-gold-500 to-gold-600 hover:from-gold-600 hover:to-gold-700 text-navy-950 font-bold text-xs py-2.5 shadow-gold-sm group-hover:shadow-gold-md transition-all"
                    >
                      <span>دخول المقرر</span>
                      <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
