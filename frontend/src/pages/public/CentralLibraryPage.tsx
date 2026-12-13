import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  BookOpen,
  Cpu,
  Server,
  FileCode,
  CheckSquare,
  Network,
  Globe,
  Terminal,
  ShieldAlert,
  Key,
  Clock,
  ArrowLeft,
  ChevronLeft,
  Layers,
  Sparkles,
  Building2,
  GraduationCap,
  Award,
  Play,
  UserPlus,
  Compass,
} from 'lucide-react';
import { libraryApi, coursesApi } from '../../api/client';
import {
  SecurityDomain,
  LibraryContentType,
  DifficultyLevel,
  Course,
} from '../../types';
import {
  SECURITY_DOMAINS,
  CONTENT_TYPES,
  AVAILABLE_COURSES,
} from '../../api/libraryData';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';

export const CentralLibraryPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Active view tab: 'courses' (all courses) or 'activities' (labs, simulations & exercises)
  const [viewMode, setViewMode] = useState<'courses' | 'activities'>('courses');

  // Filter params
  const initialDomain = (searchParams.get('domain') as SecurityDomain | 'ALL') || 'ALL';
  const initialType = (searchParams.get('type') as LibraryContentType | 'ALL') || 'ALL';
  const initialDiff = (searchParams.get('difficulty') as DifficultyLevel | 'ALL') || 'ALL';
  const initialSearch = searchParams.get('q') || '';
  const initialCourseType = searchParams.get('courseType') || 'ALL';

  const [selectedDomain, setSelectedDomain] = useState<SecurityDomain | 'ALL'>(initialDomain);
  const [selectedType, setSelectedType] = useState<LibraryContentType | 'ALL'>(initialType);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'ALL'>(initialDiff);
  const [selectedCourseType, setSelectedCourseType] = useState<string>(initialCourseType);
  const [searchTerm, setSearchTerm] = useState(initialSearch);

  // Sync to URL search params
  useEffect(() => {
    const params: Record<string, string> = {};
    if (selectedDomain !== 'ALL') params.domain = selectedDomain;
    if (selectedType !== 'ALL') params.type = selectedType;
    if (selectedDifficulty !== 'ALL') params.difficulty = selectedDifficulty;
    if (selectedCourseType !== 'ALL') params.courseType = selectedCourseType;
    if (searchTerm.trim()) params.q = searchTerm.trim();
    setSearchParams(params, { replace: true });
  }, [selectedDomain, selectedType, selectedDifficulty, selectedCourseType, searchTerm, setSearchParams]);

  // Filtered Library Items (Activities / Labs / Sims)
  const items = libraryApi.filter({
    domain: selectedDomain,
    type: selectedType,
    difficulty: selectedDifficulty,
    search: searchTerm,
  });

  // Filtered Courses
  const filteredCourses = AVAILABLE_COURSES.filter((course) => {
    const matchesSearch =
      !searchTerm.trim() ||
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (course.description && course.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesDomain = selectedDomain === 'ALL' || course.domain === selectedDomain;

    const matchesType =
      selectedCourseType === 'ALL' ||
      (selectedCourseType === 'university' && course.enrollment_type === 'university_assigned') ||
      (selectedCourseType === 'self_paced' && course.enrollment_type === 'self_paced');

    const matchesDifficulty = selectedDifficulty === 'ALL' || course.difficulty === selectedDifficulty;

    return matchesSearch && matchesDomain && matchesType && matchesDifficulty;
  });

  const getDomainIcon = (domain: SecurityDomain) => {
    switch (domain) {
      case 'network':
        return <Network className="w-4 h-4 text-gold-400" />;
      case 'web':
        return <Globe className="w-4 h-4 text-gold-400" />;
      case 'linux':
        return <Terminal className="w-4 h-4 text-gold-400" />;
      case 'forensics':
        return <Search className="w-4 h-4 text-gold-400" />;
      case 'soc':
        return <ShieldAlert className="w-4 h-4 text-gold-400" />;
      case 'crypto':
        return <Key className="w-4 h-4 text-gold-400" />;
      default:
        return <BookOpen className="w-4 h-4 text-gold-400" />;
    }
  };

  const getTypeIcon = (type: LibraryContentType) => {
    switch (type) {
      case 'lesson':
        return <BookOpen className="w-3.5 h-3.5" />;
      case 'simulation':
        return <Cpu className="w-3.5 h-3.5" />;
      case 'lab':
        return <Server className="w-3.5 h-3.5" />;
      case 'exercise':
        return <FileCode className="w-3.5 h-3.5" />;
      case 'quiz':
        return <CheckSquare className="w-3.5 h-3.5" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* ────────────────────────────────────────────────────────────
          1. INTRODUCTION SECTION (مقدمة المكتبة)
          ──────────────────────────────────────────────────────────── */}
      <div className="relative rounded-3xl p-6 sm:p-10 bg-gradient-to-l from-navy-900 via-navy-900/90 to-navy-950 border border-navy-750 shadow-navy-lg overflow-hidden">
        {/* Soft Background Radial Light */}
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-gold-500/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-72 h-72 bg-cyber-blue/10 blur-[90px] rounded-full pointer-events-none" />

        <div className="relative z-10 space-y-4 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="gold" size="sm" className="font-semibold">
              المستودع الأكاديمي المفتوح
            </Badge>
            <span className="text-xs text-gray-500 font-mono">•</span>
            <span className="text-xs text-gray-400 font-mono">
              الجامعة اليمنية • كلية الهندسة وعلوم الحاسوب
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight">
            المكتبة المركزية للمقررات والأنشطة السيبرانية
          </h1>

          <p className="text-xs sm:text-sm text-gray-300 leading-relaxed max-w-3xl">
            الدليل الشامل للتعليم والتدريب السيبراني؛ يضم جميع المقررات الأكاديمية المعتمدة ومسارات التعلم الذاتي الحر، بالإضافة إلى مستودع متكامل للأنشطة والسيناريوهات العملية ومحاكاة البروتوكولات الفورية ومختبرات الحاويات المعزولة.
          </p>

          {/* Quick Metrics Bar (راحة العين ومؤشرات الثقة) */}
          <div className="pt-4 border-t border-navy-800/80 flex flex-wrap items-center gap-6 text-xs font-mono text-gray-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold-400" />
              <span>
                <strong className="text-white">{AVAILABLE_COURSES.length}</strong> مقررات متاحة
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>
                <strong className="text-white">{libraryApi.getItems().length}</strong> أنشطة ومختبرات عملية
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span>
                <strong className="text-white">6</strong> مجالات سيبرانية متخصصة
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          2. VIEW MODE SWITCHER (دليل المقررات vs الأنشطة والمختبرات)
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-navy-750 pb-4">
        <div className="flex items-center gap-2">
          {/* Tab 1: All Courses */}
          <button
            onClick={() => setViewMode('courses')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              viewMode === 'courses'
                ? 'bg-gold-500 text-navy-950 font-bold shadow-gold-sm'
                : 'bg-navy-900/80 text-gray-400 hover:text-white hover:bg-navy-850 border border-navy-750'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>دليل المقررات والمسارات الأكاديمية</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                viewMode === 'courses' ? 'bg-navy-950 text-gold-400' : 'bg-navy-800 text-gray-400'
              }`}
            >
              {AVAILABLE_COURSES.length}
            </span>
          </button>

          {/* Tab 2: Activities & Labs */}
          <button
            onClick={() => setViewMode('activities')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              viewMode === 'activities'
                ? 'bg-gold-500 text-navy-950 font-bold shadow-gold-sm'
                : 'bg-navy-900/80 text-gray-400 hover:text-white hover:bg-navy-850 border border-navy-750'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>المكتبة المركزية للأنشطة والمختبرات</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                viewMode === 'activities' ? 'bg-navy-950 text-gold-400' : 'bg-navy-800 text-gray-400'
              }`}
            >
              {items.length}
            </span>
          </button>
        </div>

        {/* Quick Simulation Link */}
        <Link
          to="/student/simulations"
          className="text-xs text-gold-400 hover:text-gold-300 font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>المحاكاة الفورية المباشرة بالمتصفح</span>
          <ChevronLeft className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* ────────────────────────────────────────────────────────────
          3. EXPLORATION CONTROLS (Search, Domain Filters, Categories)
          ──────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        {/* Domain Navigation Horizontal Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedDomain('ALL')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedDomain === 'ALL'
                ? 'bg-gold-500 text-navy-950 font-bold shadow-gold-sm'
                : 'bg-navy-900 text-gray-400 hover:text-white hover:bg-navy-850 border border-navy-750'
            }`}
          >
            جميع المجالات
          </button>

          {SECURITY_DOMAINS.map((domain) => {
            const isSelected = selectedDomain === domain.key;
            return (
              <button
                key={domain.key}
                onClick={() => setSelectedDomain(domain.key)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isSelected
                    ? 'bg-gold-500 text-navy-950 font-bold shadow-gold-sm'
                    : 'bg-navy-900 text-gray-400 hover:text-white hover:bg-navy-850 border border-navy-750'
                }`}
              >
                {getDomainIcon(domain.key)}
                <span>{domain.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Sub-Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-navy-900/90 p-4 rounded-2xl border border-navy-750 shadow-navy-sm">
          {/* Search Box */}
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث باسم المقرر، الرمز، المفهوم، أو الكلمات المفتاحية..."
              className="w-full bg-navy-950 border border-navy-750 rounded-xl pr-10 pl-3 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 transition-colors"
            />
          </div>

          {/* View Specific Filter */}
          {viewMode === 'courses' ? (
            <div className="sm:col-span-3">
              <select
                value={selectedCourseType}
                onChange={(e) => setSelectedCourseType(e.target.value)}
                className="w-full bg-navy-950 border border-navy-750 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500"
              >
                <option value="ALL">جميع تصنيفات المقررات</option>
                <option value="university">مقرر جامعي مسند (معتمد)</option>
                <option value="self_paced">مقررات التعلم الذاتي الحر</option>
              </select>
            </div>
          ) : (
            <div className="sm:col-span-3">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as any)}
                className="w-full bg-navy-950 border border-navy-750 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500"
              >
                <option value="ALL">جميع أنواع المحتوى</option>
                {CONTENT_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Difficulty Filter */}
          <div className="sm:col-span-3">
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value as any)}
              className="w-full bg-navy-950 border border-navy-750 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500"
            >
              <option value="ALL">جميع المستويات</option>
              <option value="beginner">مبتدئ</option>
              <option value="intermediate">متوسط</option>
              <option value="advanced">متقدم</option>
            </select>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          4. TAB 1: ALL AVAILABLE COURSES CARDS SHOWCASE
          (المقررات الجامعية المسندة ومقررات التعلم الذاتي)
          ──────────────────────────────────────────────────────────── */}
      {viewMode === 'courses' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>
              المقررات المتاحة: <strong className="text-white font-mono">{filteredCourses.length}</strong> مقرر
            </span>
            {(selectedDomain !== 'ALL' || selectedCourseType !== 'ALL' || selectedDifficulty !== 'ALL' || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedDomain('ALL');
                  setSelectedCourseType('ALL');
                  setSelectedDifficulty('ALL');
                  setSearchTerm('');
                }}
                className="text-xs text-gold-400 hover:underline"
              >
                إعادة تعيين الفلاتر
              </button>
            )}
          </div>

          {filteredCourses.length === 0 ? (
            <div className="p-12 text-center bg-navy-900 rounded-2xl border border-navy-750 space-y-3">
              <BookOpen className="w-10 h-10 text-gray-500 mx-auto" />
              <h3 className="text-base font-bold text-white">لا توجد مقررات مطابقة لمعايير البحث</h3>
              <p className="text-xs text-gray-400">
                جرّب تعديل كلمات البحث أو اختيار تصنيف آخر من تصنيفات المقررات.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map((course) => {
                const isSelfPaced = course.enrollment_type === 'self_paced';
                const domain = SECURITY_DOMAINS.find((d) => d.key === course.domain);

                return (
                  <div
                    key={course.id}
                    className="flex flex-col justify-between rounded-2xl bg-navy-900/90 border border-navy-750 hover:border-gold-500/50 shadow-navy-md hover:shadow-gold-sm transition-all duration-300 overflow-hidden group"
                  >
                    <div>
                      {/* Course Card Banner Image / Visual Graphic */}
                      <div className="relative aspect-[16/9] w-full bg-navy-950 overflow-hidden border-b border-navy-750">
                        {/* Domain Cyber Gradient Art */}
                        <div
                          className={`absolute inset-0 bg-gradient-to-tr ${
                            course.banner_gradient || 'from-navy-800 via-navy-900 to-navy-950'
                          } opacity-70 group-hover:opacity-90 transition-opacity`}
                        />
                        <div className="absolute inset-0 cyber-grid opacity-30" />

                        {/* Top Overlay Badges */}
                        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2 z-10">
                          {/* Domain Pill */}
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-navy-950/85 backdrop-blur-md border border-navy-700 text-[11px] text-gray-200 font-medium">
                            {domain && getDomainIcon(domain.key)}
                            <span>{domain?.label}</span>
                          </span>

                          {/* Classification Badge: University Assigned vs Self Paced */}
                          {isSelfPaced ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-950/80 backdrop-blur-md text-emerald-400 border border-emerald-500/40 text-[11px] font-bold">
                              تعلم ذاتي حر
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-navy-950/90 backdrop-blur-md text-gold-400 border border-gold-500/40 text-[11px] font-bold shadow-gold-sm">
                              مقرر جامعي مسند
                            </span>
                          )}
                        </div>

                        {/* Bottom Banner Indicators */}
                        <div className="absolute bottom-3 right-3 left-3 flex items-center justify-between text-[11px] text-gray-300 z-10 font-mono">
                          <span className="font-bold text-gold-400 bg-navy-950/80 px-2 py-0.5 rounded border border-navy-750">
                            {course.code}
                          </span>
                          <span className="text-gray-400 bg-navy-950/80 px-2 py-0.5 rounded border border-navy-750">
                            {course.duration_weeks ? `${course.duration_weeks} أسابيع` : 'فصل دراسي'}
                          </span>
                        </div>
                      </div>

                      {/* Course Card Body */}
                      <div className="p-5 space-y-3">
                        <h3 className="text-base font-bold text-white group-hover:text-gold-400 transition-colors leading-snug">
                          <Link to={`/courses/${course.code.toLowerCase()}`}>
                            {course.title}
                          </Link>
                        </h3>

                        {/* Explanation / Synopsis */}
                        <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed">
                          {course.description}
                        </p>

                        {/* Classification Explanatory Note */}
                        <div className="pt-1">
                          {isSelfPaced ? (
                            <p className="text-[11px] text-emerald-400/90 flex items-center gap-1.5 font-medium">
                              <span>✓ متاح للجميع: أضف نفسك إلى المقرر وابدأ التعلم فوراً</span>
                            </p>
                          ) : (
                            <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
                              <span>• يتم إسناد الطالب إليه رسمياً من قبل كليته وجامعته</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Course Card Footer Actions */}
                    <div className="p-4 bg-navy-950/70 border-t border-navy-750 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-[11px] text-gray-400 font-mono">
                        <Server className="w-3.5 h-3.5 text-gold-400" />
                        <span>{course.labs_count || 4} مختبرات</span>
                      </div>

                      {/* Small "تفاصيل المقرر" Button */}
                      <Link to={`/courses/${course.code.toLowerCase()}`}>
                        <Button
                          variant="primary"
                          size="sm"
                          rightIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                          className="text-xs font-bold shadow-gold-sm px-4"
                        >
                          تفاصيل المقرر
                        </Button>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          5. TAB 2: ACTIVITIES, LABS & SIMULATIONS SHOWCASE
          (المواد التعليمية والتطبيقات العملية)
          ──────────────────────────────────────────────────────────── */}
      {viewMode === 'activities' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>
              الأنشطة والمختبرات المطابقة: <strong className="text-white font-mono">{items.length}</strong> عنصر
            </span>
            {(selectedDomain !== 'ALL' || selectedType !== 'ALL' || selectedDifficulty !== 'ALL' || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedDomain('ALL');
                  setSelectedType('ALL');
                  setSelectedDifficulty('ALL');
                  setSearchTerm('');
                }}
                className="text-xs text-gold-400 hover:underline"
              >
                إعادة تعيين الفلاتر
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="p-12 text-center bg-navy-900 rounded-2xl border border-navy-750 space-y-3">
              <BookOpen className="w-10 h-10 text-gray-500 mx-auto" />
              <h3 className="text-base font-bold text-white">لا توجد أنشطة مطابقة للبحث</h3>
              <p className="text-xs text-gray-400">
                جرّب تغيير كلمات البحث أو تخفيف محددات الفلاتر للمجال أو نوع المحتوى.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const typeMeta = CONTENT_TYPES.find((t) => t.key === item.content_type);
                const domainMeta = SECURITY_DOMAINS.find((d) => d.key === item.domain);

                return (
                  <Card
                    key={item.id}
                    variant="interactive"
                    className="flex flex-col justify-between p-5 border-navy-750 hover:border-gold-500/40 space-y-4"
                  >
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="primary" size="sm" className="flex items-center gap-1">
                            {getTypeIcon(item.content_type)}
                            <span>{typeMeta?.label}</span>
                          </Badge>
                          <Badge variant="secondary" size="sm">
                            {domainMeta?.label}
                          </Badge>
                        </div>

                        <Badge
                          variant={
                            item.difficulty === 'beginner'
                              ? 'success'
                              : item.difficulty === 'intermediate'
                              ? 'warning'
                              : 'danger'
                          }
                          size="sm"
                        >
                          {item.difficulty === 'beginner'
                            ? 'مبتدئ'
                            : item.difficulty === 'intermediate'
                            ? 'متوسط'
                            : 'متقدم'}
                        </Badge>
                      </div>

                      {/* Title */}
                      <h3 className="text-sm font-bold text-white leading-snug hover:text-gold-400 transition-colors">
                        <Link to={`/library/${item.id}`}>{item.title}</Link>
                      </h3>

                      {/* Description */}
                      <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>

                      {/* Practical Implementation & Access Requirements */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.is_playable_in_browser && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-400 border border-emerald-500/40 font-semibold">
                            محاكاة فورية بالمتصفح
                          </span>
                        )}
                        {item.requires_docker && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-navy-800 text-gold-400 border border-gold-500/30 font-mono">
                            مختبر Docker معزول
                          </span>
                        )}
                        {item.course_code && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy-800 text-gray-300 font-mono border border-navy-700">
                            مقرر: {item.course_code}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Metadata & Detail Action */}
                    <div className="pt-3 border-t border-navy-750 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1 text-gray-400 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-gold-400" />
                        <span>{item.estimated_duration_minutes} دقيقة</span>
                      </div>

                      <Link
                        to={`/library/${item.id}`}
                        className="text-gold-400 hover:text-gold-300 font-semibold flex items-center gap-1 text-xs"
                      >
                        <span>التفاصيل</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
