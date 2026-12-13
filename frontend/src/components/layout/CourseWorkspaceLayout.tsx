import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Outlet, useParams, Link, useLocation } from 'react-router-dom';
import { coursesApi } from '@/api/client';
import { CourseSidebar } from './CourseSidebar';
import {
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Menu,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';

export interface ProgressSummary {
  total_sessions_count: number;
  active_sessions_count: number;
  students_with_progress_count: number;
  avg_completion_percentage: number | null;
  completed_labs_total: number;
}

export interface CourseWorkspaceContextType {
  courseId: string;
  course: any;
  studentsCount: number;
  labsCount: number;
  proposalsCount: number;
  activitiesCount: number;
  labs: any[];
  students: any[];
  proposals: any[];
  activities: any[];
  progressSummary: ProgressSummary;
  recentSessions: any[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  getFilterState: <T extends Record<string, any>>(section: string, defaults: T) => T;
  setFilterState: (section: string, next: Record<string, any>) => void;
}

export const CourseWorkspaceContext = createContext<CourseWorkspaceContextType | null>(null);

export const useCourseWorkspace = () => {
  const context = useContext(CourseWorkspaceContext);
  if (!context) {
    throw new Error('useCourseWorkspace must be used within CourseWorkspaceLayout');
  }
  return context;
};

const EMPTY_PROGRESS_SUMMARY: ProgressSummary = {
  total_sessions_count: 0,
  active_sessions_count: 0,
  students_with_progress_count: 0,
  avg_completion_percentage: null,
  completed_labs_total: 0,
};

const getSectionBreadcrumb = (pathname: string, courseId: string): string | null => {
  const base = `/instructor/courses/${courseId}`;
  if (pathname === base || pathname === `${base}/`) return 'نظرة عامة';
  if (pathname.startsWith(`${base}/labs`)) return 'المعامل';
  if (pathname.startsWith(`${base}/students`)) return 'الطلاب';
  if (pathname.startsWith(`${base}/activities`)) return 'الأنشطة والتكليفات';
  if (pathname.startsWith(`${base}/reports`) || pathname.startsWith(`${base}/progress`)) return 'التقدم والنتائج';
  if (pathname.startsWith(`${base}/settings`)) return 'إعدادات المقرر';
  return null;
};

export const CourseWorkspaceLayout: React.FC = () => {
  const { courseId = '' } = useParams<{ courseId: string }>();
  const location = useLocation();
  const [courseData, setCourseData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vctp_course_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const storageKey = `vctp_course_filters_${courseId}`;
  const [filtersStore, setFiltersStore] = useState<Record<string, Record<string, any>>>(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      setFiltersStore(raw ? JSON.parse(raw) : {});
    } catch {
      setFiltersStore({});
    }
  }, [storageKey]);

  const getFilterState = useCallback(
    <T extends Record<string, any>>(section: string, defaults: T): T => {
      return { ...defaults, ...(filtersStore[section] || {}) };
    },
    [filtersStore]
  );

  const setFilterState = useCallback(
    (section: string, next: Record<string, any>) => {
      setFiltersStore((prev) => {
        const updated = {
          ...prev,
          [section]: { ...(prev[section] || {}), ...next },
        };
        try {
          sessionStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {
          // ignore storage quota errors
        }
        return updated;
      });
    },
    [storageKey]
  );

  const fetchCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await coursesApi.getInstructorCourseDetail(courseId);
      if (res && res.ok) {
        setCourseData(res);
      } else {
        setError('تعذر استرجاع بيانات المقرر الدراسي.');
      }
    } catch (err: any) {
      console.error('Failed to load instructor course detail:', err);
      if (err?.status === 403) {
        setError('غير مصرح لك بالوصول: هذا المقرر الأكاديمي غير مسند إلى حسابك التدريسي.');
      } else if (err?.status === 404) {
        setError('المقرر الأكاديمي المطلوب غير موجود.');
      } else {
        setError(err?.message || 'حدث خطأ أثناء تحميل بيانات المقرر.');
      }
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vctp_course_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const course = courseData?.course;
  const studentsCount = courseData?.students_count || 0;
  const labsCount = courseData?.labs_count || 0;
  const proposalsCount = courseData?.proposals_count || 0;
  const activitiesCount = courseData?.activities_count || 0;
  const labs = courseData?.labs || [];
  const students = courseData?.students || [];
  const proposals = courseData?.proposals || [];
  const activities = courseData?.activities || [];
  const progressSummary = courseData?.progress_summary || EMPTY_PROGRESS_SUMMARY;
  const recentSessions = courseData?.recent_sessions || [];

  const currentSectionLabel = useMemo(
    () => getSectionBreadcrumb(location.pathname, courseId),
    [location.pathname, courseId]
  );

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground" dir="rtl">
        <div className="h-16 border-b border-border px-6 flex items-center justify-between bg-navy-950/80">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
        <div className="flex-1 flex">
          <div className="w-64 border-l border-border p-4 space-y-3 hidden lg:block bg-navy-950/50">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-9 w-full rounded-xl" />
            <Skeleton className="h-9 w-full rounded-xl" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
          <div className="flex-1 p-6 space-y-6">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
              <Skeleton className="h-32 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground" dir="rtl">
        <div className="h-16 border-b border-border px-6 flex items-center justify-between bg-navy-950/80">
          <Link to="/instructor" className="flex items-center gap-2 text-sm font-bold text-foreground">
            <ArrowRight className="w-4 h-4 text-gold-400" />
            <span>العودة إلى لوحة الأستاذ</span>
          </Link>
        </div>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-foreground">تعذر فتح مساحة المقرر</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {error || 'المقرر المطلوب غير متاح أو ليس لديك صلاحية الوصول إليه.'}
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={() => fetchCourse()} className="gap-2">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </Button>
              <Link to="/instructor">
                <Button variant="default" size="sm">
                  لوحة المقررات
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <CourseWorkspaceContext.Provider
      value={{
        courseId,
        course,
        studentsCount,
        labsCount,
        proposalsCount,
        activitiesCount,
        labs,
        students,
        proposals,
        activities,
        progressSummary,
        recentSessions,
        loading,
        error,
        reload: fetchCourse,
        getFilterState,
        setFilterState,
      }}
    >
      <div className="min-h-screen flex bg-background text-foreground antialiased selection:bg-gold-500/30 selection:text-gold-200" dir="rtl">
        {/* Desktop Course Sidebar */}
        <div className="hidden lg:block shrink-0 h-screen sticky top-0">
          <CourseSidebar
            courseId={courseId}
            courseCode={course.code}
            courseTitle={course.title}
            collapsed={collapsed}
            onToggleCollapse={handleToggleCollapse}
            className="h-full"
          />
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Custom Header for Course Workspace */}
          <header className="sticky top-0 z-20 h-16 w-full border-b border-border/80 bg-navy-950/85 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 select-none">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile Drawer Trigger for Course Sidebar */}
              <div className="lg:hidden">
                <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
                  <SheetTrigger asChild>
                    <button
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-navy-900/80 text-muted-foreground hover:bg-navy-800 hover:text-foreground transition-colors"
                      aria-label="فتح قائمة المقرر"
                    >
                      <Menu className="h-4 w-4" />
                    </button>
                  </SheetTrigger>
                  <SheetContent side="right" className="p-0 w-72 bg-navy-950 border-border">
                    <CourseSidebar
                      courseId={courseId}
                      courseCode={course.code}
                      courseTitle={course.title}
                      collapsed={false}
                      onToggleCollapse={() => setMobileDrawerOpen(false)}
                      className="w-full h-full border-0"
                    />
                  </SheetContent>
                </Sheet>
              </div>

              {/* Breadcrumb Context */}
              <nav aria-label="مسار التنقل" className="flex items-center gap-2 text-xs min-w-0">
                <Link
                  to="/instructor"
                  className="text-muted-foreground hover:text-gold-400 transition-colors hidden sm:inline shrink-0"
                >
                  لوحة الأستاذ
                </Link>
                <span className="text-muted-foreground/50 hidden sm:inline">/</span>
                <Link
                  to={`/instructor/courses/${courseId}`}
                  className="flex items-center gap-1.5 min-w-0 hover:text-gold-400 transition-colors"
                >
                  <span className="font-mono text-gold-400 font-bold px-1.5 py-0.5 rounded bg-gold-500/10 border border-gold-500/20 text-[11px] shrink-0">
                    {course.code}
                  </span>
                  <span className="font-bold text-foreground truncate max-w-[160px] sm:max-w-xs">
                    {course.title}
                  </span>
                </Link>
                {currentSectionLabel && (
                  <>
                    <span className="text-muted-foreground/50 shrink-0">/</span>
                    <span className="text-gold-300 font-semibold truncate">{currentSectionLabel}</span>
                  </>
                )}
              </nav>
            </div>

            {/* Quick Actions & University Tag */}
            <div className="flex items-center gap-3 shrink-0">
              {course.university?.name && (
                <span className="text-[11px] text-muted-foreground hidden md:inline font-medium">
                  {course.university.name}
                </span>
              )}
              <Link to="/instructor">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs border-border">
                  <ArrowRight className="w-3.5 h-3.5 text-gold-400" />
                  <span className="hidden sm:inline">العودة للمقررات</span>
                </Button>
              </Link>
            </div>
          </header>

          {/* Child Page Content */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </CourseWorkspaceContext.Provider>
  );
};
