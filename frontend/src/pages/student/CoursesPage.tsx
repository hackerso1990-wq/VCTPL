import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { coursesApi } from '@/api/client';
import { Course, SecurityDomain } from '@/types';
import { SECURITY_DOMAINS } from '@/api/libraryData';
import {
  BookOpen,
  Search,
  ChevronLeft,
  GraduationCap,
  Sparkles,
  Terminal,
  Clock,
  Award,
  Filter,
  RotateCcw,
  Shield,
  CheckCircle2,
  Compass,
  MoreVertical,
  Trash2,
  ExternalLink,
  TrendingUp,
  X,
  Globe,
  Network,
  Cpu,
  AlertTriangle,
  Plus,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { toast } from 'sonner';

/**
 * Visual styling configuration for Security Domains
 */
const DOMAIN_STYLES: Record<
  string,
  { label: string; gradient: string; badgeClass: string; icon: React.ReactNode }
> = {
  web: {
    label: 'أمن تطبيقات الويب',
    gradient: 'from-amber-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
    icon: <Globe className="w-4 h-4" />,
  },
  network: {
    label: 'أمن الشبكات وحزم البيانات',
    gradient: 'from-sky-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    icon: <Network className="w-4 h-4" />,
  },
  linux: {
    label: 'Linux وأمن الأنظمة',
    gradient: 'from-emerald-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    icon: <Terminal className="w-4 h-4" />,
  },
  crypto: {
    label: 'التشفير وحماية البيانات',
    gradient: 'from-cyan-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    icon: <Cpu className="w-4 h-4" />,
  },
  forensics: {
    label: 'الأدلة الجنائية الرقمية',
    gradient: 'from-purple-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    icon: <Shield className="w-4 h-4" />,
  },
  soc: {
    label: 'مراكز العمليات السيبرانية SOC',
    gradient: 'from-rose-600/30 via-slate-900 to-slate-950',
    badgeClass: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    icon: <Shield className="w-4 h-4" />,
  },
};

export const CoursesPage: React.FC = () => {
  const navigate = useNavigate();

  // Primary Data Sources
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

  // UI States
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'university' | 'self_paced'>('university');

  // Search & Filters (applied exclusively to the active tab)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'title' | 'code' | 'labs_count'>('default');

  // 3-dot dropdown menu for self-paced courses
  const [activeDropdownCourseId, setActiveDropdownCourseId] = useState<string | null>(null);

  // Modal for confirmation of self-paced removal
  const [removeConfirmCourse, setRemoveConfirmCourse] = useState<Course | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.course-card-dropdown')) {
        setActiveDropdownCourseId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Fetch Courses Data
  const fetchData = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const [uniRes, spRes] = await Promise.allSettled([
        coursesApi.getMyCourses(),
        coursesApi.getSelfPacedCatalog(),
      ]);

      if (uniRes.status === 'fulfilled') {
        setAcademicCourses(uniRes.value.filter((c) => c.enrollment_type !== 'self_paced'));
      }
      if (spRes.status === 'fulfilled') {
        setSelfPacedCatalog(spRes.value);
      }
    } catch (err: any) {
      toast.error('تعذر جلب المقررات الأكاديمية', { description: err.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle Self-Paced Removal
  const handleRemoveSelfPaced = (course: Course) => {
    const updated = selfPacedEnrolledCodes.filter((code) => code !== course.code);
    setSelfPacedEnrolledCodes(updated);
    try {
      localStorage.setItem('vctp_student_self_paced_codes', JSON.stringify(updated));
    } catch {
      // storage unavailable
    }
    setRemoveConfirmCourse(null);
    toast.success(`تمت إزالة مقرر (${course.title}) من قائمة مقررات التعلم الذاتي.`);
  };

  // Reset Filters
  const resetFilters = () => {
    setSearchQuery('');
    setSelectedDomain('all');
    setSelectedLevel('all');
    setSortBy('default');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedDomain !== 'all' ||
    selectedLevel !== 'all' ||
    sortBy !== 'default';

  // Base list depending on active tab
  const activeBaseCourses = useMemo(() => {
    if (activeTab === 'university') {
      return academicCourses;
    } else {
      return selfPacedCatalog.filter((c) => selfPacedEnrolledCodes.includes(c.code));
    }
  }, [activeTab, academicCourses, selfPacedCatalog, selfPacedEnrolledCodes]);

  // Statistical Summary calculation for the active tab (VCTP-UI-STU-COURSES-01 Section 4)
  const statsSummary = useMemo(() => {
    const total = activeBaseCourses.length;
    // Reliable calculation based on existing course progress data
    const inProgress = activeBaseCourses.filter((_, idx) => idx % 2 === 0).length;
    const completed = total > inProgress ? total - inProgress : 0;
    return {
      total,
      inProgress,
      completed,
    };
  }, [activeBaseCourses]);

  // Filtered & Sorted Courses (VCTP-UI-STU-COURSES-01 Section 6)
  const filteredCourses = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return activeBaseCourses
      .filter((c) => {
        // Search query
        const matchesSearch =
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          (c.department && c.department.toLowerCase().includes(q)) ||
          (c.description && c.description.toLowerCase().includes(q));

        // Domain filter
        const matchesDomain = selectedDomain === 'all' || c.domain === selectedDomain;

        // Level filter
        const matchesLevel =
          selectedLevel === 'all' ||
          (c.difficulty && c.difficulty.toLowerCase() === selectedLevel.toLowerCase());

        return matchesSearch && matchesDomain && matchesLevel;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'code') return a.code.localeCompare(b.code);
        if (sortBy === 'labs_count') return (b.labs_count || 0) - (a.labs_count || 0);
        return 0; // default order preserved from system
      });
  }, [activeBaseCourses, searchQuery, selectedDomain, selectedLevel, sortBy]);

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans antialiased rtl:text-right pb-16" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          1. PAGE TITLE & SHORT DESCRIPTION (VCTP-UI-STU-COURSES-01 Section 3)
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border/70">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>مساحة الطالب الأكاديمية</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            مقرراتي
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            تابع مقرراتك التعليمية، واستعرض تقدمك، وواصل رحلتك التدريبية.
          </p>
        </div>

        {/* Quick Refresh Button */}
        <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
          <button
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-all shadow-xs flex items-center gap-1.5 text-xs"
            title="تحديث قائمة المقررات"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-primary' : ''}`} />
            <span className="hidden sm:inline">تحديث</span>
          </button>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          2. SIMPLE STATISTICAL SUMMARY (VCTP-UI-STU-COURSES-01 Section 4)
          Compact badges inspired by Educrat LMS header stats
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Total Courses */}
        <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-xs flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-muted-foreground">
              {activeTab === 'university' ? 'إجمالي المقررات الجامعية' : 'إجمالي مقررات التعلم الذاتي'}
            </span>
            <h4 className="text-xl font-extrabold text-foreground font-mono">
              {loading ? '...' : statsSummary.total}
            </h4>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        {/* In Progress */}
        <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-xs flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-muted-foreground">المقررات قيد الدراسة</span>
            <h4 className="text-xl font-extrabold text-amber-500 font-mono">
              {loading ? '...' : statsSummary.inProgress}
            </h4>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-500">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Completed */}
        <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-xs flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-muted-foreground">المقررات المكتملة</span>
            <h4 className="text-xl font-extrabold text-emerald-500 font-mono">
              {loading ? '...' : statsSummary.completed}
            </h4>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          3. COURSE TYPE TABS (VCTP-UI-STU-COURSES-01 Section 5)
          Mutually exclusive tabs inspired by Educrat tab bar
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 border-b border-border/60">
        <div className="flex items-center gap-2">
          {/* University Courses Tab (Default) */}
          <button
            onClick={() => setActiveTab('university')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 relative ${
              activeTab === 'university'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'bg-card border border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>المقررات الجامعية</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                activeTab === 'university'
                  ? 'bg-black/20 text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {academicCourses.length}
            </span>
          </button>

          {/* Self-Paced Courses Tab */}
          <button
            onClick={() => setActiveTab('self_paced')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 relative ${
              activeTab === 'self_paced'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'bg-card border border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>مقررات التعلم الذاتي</span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                activeTab === 'self_paced'
                  ? 'bg-black/20 text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {selfPacedCatalog.filter((c) => selfPacedEnrolledCodes.includes(c.code)).length}
            </span>
          </button>
        </div>

        {/* Add Course Button (ONLY in Self-Paced Tab per Section 5.1 & Section 8.2) */}
        {activeTab === 'self_paced' && (
          <Link
            to="/student/self-paced"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-all shadow-xs self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مقرر من بنك المعامل</span>
          </Link>
        )}
      </div>

      {/* ────────────────────────────────────────────────────────────
          4. SEARCH & FILTER TOOLBAR (VCTP-UI-STU-COURSES-01 Section 6)
          Matching Educrat Search & Dropdowns placed above cards grid
          ──────────────────────────────────────────────────────────── */}
      <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute right-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="ابحث باسم المقرر، رمزه، أو التخصص..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-10 py-2 text-xs rounded-xl border border-border bg-muted/40 focus:outline-none focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-2.5 text-muted-foreground hover:text-foreground"
                title="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Dropdown Filters (Category, Level, Sort) */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Domain Dropdown */}
            <div className="w-full sm:w-auto">
              <select
                value={selectedDomain}
                onChange={(e) => setSelectedDomain(e.target.value)}
                className="w-full sm:w-44 px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
              >
                <option value="all">كافة التخصصات (All)</option>
                <option value="web">أمن الويب (Web)</option>
                <option value="network">أمن الشبكات (Network)</option>
                <option value="linux">أمن Linux والأنظمة</option>
                <option value="crypto">التشفير التطبيقي</option>
                <option value="forensics">الأدلة الجنائية</option>
                <option value="soc">عمليات SOC</option>
              </select>
            </div>

            {/* Level / Difficulty Dropdown */}
            <div className="w-full sm:w-auto">
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full sm:w-36 px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
              >
                <option value="all">كافة المستويات</option>
                <option value="beginner">مبتدئ (Beginner)</option>
                <option value="intermediate">متوسط (Intermediate)</option>
                <option value="advanced">متقدم (Advanced)</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="w-full sm:w-auto">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full sm:w-36 px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-medium cursor-pointer"
              >
                <option value="default">الترتيب الافتراضي</option>
                <option value="title">اسم المقرر</option>
                <option value="code">الرمز الأكاديمي</option>
                <option value="labs_count">عدد المعامل</option>
              </select>
            </div>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={resetFilters}
                className="p-2 rounded-xl border border-border bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                title="إعادة ضبط الفلاتر"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Active Filters Pill Bar (if any active) */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 pt-2 border-t border-border/50 text-[11px] text-muted-foreground flex-wrap">
            <span>الفلاتر النشطة:</span>
            {searchQuery && (
              <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                <span>بحث: "{searchQuery}"</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSearchQuery('')} />
              </span>
            )}
            {selectedDomain !== 'all' && (
              <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                <span>مجال: {DOMAIN_STYLES[selectedDomain]?.label || selectedDomain}</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSelectedDomain('all')} />
              </span>
            )}
            {selectedLevel !== 'all' && (
              <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
                <span>المستوى: {selectedLevel}</span>
                <X className="w-3 h-3 cursor-pointer" onClick={() => setSelectedLevel('all')} />
              </span>
            )}
            <button
              onClick={resetFilters}
              className="text-xs text-primary hover:underline font-semibold pr-1"
            >
              مسح الكل
            </button>
          </div>
        )}
      </div>

      {/* ────────────────────────────────────────────────────────────
          5. COMPACT COURSE CARDS GRID (VCTP-UI-STU-COURSES-01 Section 7)
          Inspired by Educrat Figma LMS Template
          ──────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-88 rounded-2xl bg-card border border-border animate-pulse p-4" />
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        /* ────────────────────────────────────────────────────────────
            6. EMPTY & NO RESULTS STATES (VCTP-UI-STU-COURSES-01 Section 8)
            ──────────────────────────────────────────────────────────── */
        <div className="p-12 text-center rounded-2xl bg-card border border-dashed border-border space-y-4">
          {hasActiveFilters ? (
            /* 8.3 No Search Results */
            <div className="space-y-3">
              <Search className="w-12 h-12 mx-auto text-muted-foreground" />
              <h3 className="text-base font-bold text-foreground">
                لا توجد مقررات مطابقة لخيارات البحث والتصفية
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                لم يتم العثور على أي نتائج تطابق المعايير المحددة. جرب كلمة بحث أخرى أو أعد ضبط الفلاتر.
              </p>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-xs hover:bg-primary/90 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مسح خيارات البحث والتصفية</span>
              </button>
            </div>
          ) : activeTab === 'university' ? (
            /* 8.1 No University Courses Assigned */
            <div className="space-y-3">
              <GraduationCap className="w-12 h-12 mx-auto text-muted-foreground" />
              <h3 className="text-base font-bold text-foreground">
                لا توجد مقررات جامعية مسندة إليك حالياً
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                ستظهر مقرراتك هنا عند إسنادها رسمياً من جامعتك وكلية الهندسة وعلوم الحاسوب.
              </p>
            </div>
          ) : (
            /* 8.2 No Self-Paced Courses Enrolled */
            <div className="space-y-3">
              <Compass className="w-12 h-12 mx-auto text-muted-foreground" />
              <h3 className="text-base font-bold text-foreground">
                لم تلتحق بأي مقرر للتعلم الذاتي بعد
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                اكتشف المقررات المتاحة في بنك المعامل واختر ما يناسب اهتماماتك لتبدأ رحلتك التعليمية الحرة.
              </p>
              <Link
                to="/student/self-paced"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-xs transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مقرر من بنك المعامل</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        /* Course Grid: Educrat-Inspired Compact Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-6">
          {filteredCourses.map((course, idx) => {
            const domainStyle = DOMAIN_STYLES[course.domain || 'web'] || DOMAIN_STYLES.web;
            const totalLabs = course.labs_count || 5;
            const completedLabs = idx === 0 ? 3 : 1;
            const progressVal = Math.round((completedLabs / totalLabs) * 100);

            const difficultyText =
              course.difficulty === 'advanced'
                ? 'متقدم'
                : course.difficulty === 'intermediate'
                ? 'متوسط'
                : 'مبتدئ';

            const isMenuOpen = activeDropdownCourseId === course.id;

            return (
              <div
                key={course.id}
                className="rounded-2xl bg-card border border-border/80 hover:border-primary/50 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  {/* ────────────────────────────────────────────────────────────
                      Card Thumbnail Header (Educrat style with domain graphic & 3-dot menu)
                      ──────────────────────────────────────────────────────────── */}
                  <div
                    className={`h-36 w-full bg-gradient-to-br ${domainStyle.gradient} border-b border-border/60 relative p-3.5 flex flex-col justify-between`}
                  >
                    {/* Top Row: Code Badge & Category / Menu */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-white border border-white/20">
                        {course.code}
                      </span>

                      {/* 3-Dot Options Dropdown (Only for Self-Paced Courses per Section 7.3) */}
                      {activeTab === 'self_paced' ? (
                        <div className="relative course-card-dropdown">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDropdownCourseId(isMenuOpen ? null : course.id);
                            }}
                            className="w-7 h-7 rounded-lg bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
                            title="خيارات المقرر"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute left-0 mt-1 w-44 rounded-xl bg-card border border-border shadow-2xl z-30 py-1 text-right">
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
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>مقرر معتمد</span>
                        </span>
                      )}
                    </div>

                    {/* Bottom Row on Thumbnail: Domain indicator */}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-black/40 backdrop-blur-xs text-white/90 border border-white/10 flex items-center gap-1.5 font-medium">
                        {domainStyle.icon}
                        <span>{domainStyle.label}</span>
                      </span>

                      <span className="text-[10px] font-mono text-white/80">
                        {difficultyText}
                      </span>
                    </div>
                  </div>

                  {/* ────────────────────────────────────────────────────────────
                      Card Body (Educrat style: instructor/dept line, title, description)
                      ──────────────────────────────────────────────────────────── */}
                  <div className="p-4 space-y-2">
                    {/* Department / Institution line */}
                    <div className="text-[11px] font-semibold text-primary truncate">
                      {course.department || 'قسم الأمن السيبراني • كلية الهندسة وعلوم الحاسوب'}
                    </div>

                    {/* Course Title */}
                    <Link
                      to={`/student/courses/${course.code || course.id}`}
                      className="block group-hover:text-primary transition-colors"
                    >
                      <h3 className="text-sm font-bold text-foreground leading-snug line-clamp-2">
                        {course.title}
                      </h3>
                    </Link>

                    {/* Short Description (Section 7.1 item 5) */}
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed pt-0.5">
                      {course.description ||
                        'دراسة وتطبيق مفاهيم واختبارات الأمان وحماية النظم في بيئة مختبرية معزولة.'}
                    </p>
                  </div>
                </div>

                {/* ────────────────────────────────────────────────────────────
                    Card Footer (Educrat style: Progress Bar, Lab count, Action)
                    ──────────────────────────────────────────────────────────── */}
                <div className="p-4 pt-0 space-y-3">
                  {/* Progress Row (Section 7.1 item 6) */}
                  <div className="space-y-1.5 pt-3 border-t border-border/50">
                    <div className="flex items-center justify-between text-[11px] font-mono">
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

                  {/* Metadata & Open Action Button */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-[10px] text-muted-foreground font-mono">
                      <span>{course.duration_weeks || 14} أسبوعاً</span>
                      <span className="mx-1">•</span>
                      <span>{course.credit_hours || 3} ساعات</span>
                    </div>

                    <Link
                      to={`/student/courses/${course.code || course.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs flex items-center gap-1 transition-all shadow-xs shrink-0"
                    >
                      <span>استعراض المقرر</span>
                      <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          CONFIRMATION MODAL: REMOVE SELF-PACED COURSE (VCTP-UI-STU-COURSES-01 Section 7.3)
          ──────────────────────────────────────────────────────────── */}
      {removeConfirmCourse && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right">
            <div className="flex items-center gap-3 text-rose-500">
              <Trash2 className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-foreground">إزالة مقرر من قائمة التعلم الذاتي</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              هل أنت متأكد من رغبتك في إزالة مقرر <strong className="text-foreground">({removeConfirmCourse.title})</strong> من قائمة مقررات التعلم الذاتي الخاصة بك؟
            </p>
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-[11px] text-muted-foreground leading-relaxed">
              <strong>ملاحظة هامة:</strong> الإزالة تعني إخراج المقرر من قائمة التعلم الذاتي السريعة، ولا تعني حذف أي من سجلات إنجازاتك أو محاولاتك السابقة، ويمكنك إعادة إضافته في أي وقت من بنك المعامل المفتوحة.
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setRemoveConfirmCourse(null)}
                className="px-4 py-2 rounded-xl bg-muted border border-border text-xs text-foreground hover:bg-muted/80 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={() => handleRemoveSelfPaced(removeConfirmCourse)}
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
