import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { assignmentsApi } from '@/api/client';
import { LabAssignment } from '@/types';
import {
  FileCheck2,
  Calendar,
  Award,
  Terminal,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  LayoutGrid,
  List,
  ArrowUpDown,
  Sparkles,
} from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/common/Skeleton';
import { cn } from '@/lib/utils';

type SortField = 'title' | 'course' | 'difficulty' | 'max_score' | 'due_at';
type SortOrder = 'asc' | 'desc';

export const AssignmentsPage: React.FC = () => {
  const [assignments, setAssignments] = useState<LabAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('due_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        setLoading(true);
        const data = await assignmentsApi.getMyAssignments();
        setAssignments(data);
      } finally {
        setLoading(false);
      }
    };
    fetchAssignments();
  }, []);

  // Distinct courses for filter dropdown
  const courseCodes = useMemo(() => {
    return Array.from(
      new Set(assignments.map((a) => a.course?.code || a.course_code).filter(Boolean))
    );
  }, [assignments]);

  // Difficulty badge styling
  const renderDifficultyBadge = (diff?: string) => {
    const d = (diff || '').toLowerCase();
    if (d.includes('adv') || d.includes('متقدم')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
          متقدم
        </span>
      );
    }
    if (d.includes('med') || d.includes('inter') || d.includes('متوسط')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gold-500/15 text-gold-400 border border-gold-500/30">
          متوسط
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
        مبتدئ
      </span>
    );
  };

  // Toggle sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filtered and Sorted Assignments
  const filteredAndSorted = useMemo(() => {
    let result = [...assignments];

    // Course filter
    if (selectedCourse !== 'ALL') {
      result = result.filter(
        (a) => (a.course?.code || a.course_code) === selectedCourse
      );
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          (a.lab_name && a.lab_name.toLowerCase().includes(q)) ||
          (a.course?.code && a.course.code.toLowerCase().includes(q)) ||
          (a.course_code && a.course_code.toLowerCase().includes(q))
      );
    }

    // Sort
    result.sort((a, b) => {
      let valA: any = a[sortField as keyof LabAssignment];
      let valB: any = b[sortField as keyof LabAssignment];

      if (sortField === 'course') {
        valA = a.course?.code || a.course_code || '';
        valB = b.course?.code || b.course_code || '';
      } else if (sortField === 'due_at') {
        valA = a.due_at ? new Date(a.due_at).getTime() : 0;
        valB = b.due_at ? new Date(b.due_at).getTime() : 0;
      } else if (sortField === 'max_score') {
        valA = a.max_score || 0;
        valB = b.max_score || 0;
      }

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [assignments, selectedCourse, searchQuery, sortField, sortOrder]);

  // Pagination calculation
  const totalItems = filteredAndSorted.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, currentPage, pageSize]);

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-gold-500/15 text-gold-400 border border-gold-500/30">
            <Sparkles className="w-3 h-3" />
            <span>السيناريوهات العملية والتطبيقية</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            التكليفات والمختبرات المقررة
          </h1>
          <p className="text-xs text-muted-foreground">
            تصفح السيناريوهات التدريبية وشغل حاويات Docker المعزولة لتنفيذ مهام الاختراق والدفاع السيبراني.
          </p>
        </div>

        {/* View Toggle (Table / Grid) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-1 rounded-xl bg-navy-900/80 border border-border">
            <button
              onClick={() => setViewMode('table')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                viewMode === 'table'
                  ? 'bg-navy-800 text-gold-400 shadow-sm border border-gold-500/25'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title="عرض كجدول بيانات تفاعلي"
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all',
                viewMode === 'cards'
                  ? 'bg-navy-800 text-gold-400 shadow-sm border border-gold-500/25'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              title="عرض كبطاقات بنتو"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="البحث في التكليفات..."
            className="pr-9 h-9 text-xs bg-navy-900/60 border-border"
          />
        </div>

        {/* Course Filter Dropdown */}
        {courseCodes.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 bg-navy-900/80 border border-border rounded-xl px-3 text-xs text-foreground focus:outline-none focus:border-gold-500/40 transition-colors"
            >
              <option value="ALL">جميع المقررات ({assignments.length})</option>
              {courseCodes.map((code) => (
                <option key={code} value={code}>
                  مقرر {code}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="p-12 rounded-2xl bg-card/60 border border-border text-center space-y-3">
          <FileCheck2 className="w-12 h-12 text-muted-foreground mx-auto" />
          <h3 className="text-base font-bold text-foreground">لا توجد تكليفات مطابقة للبحث</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            لم نتمكن من العثور على أي تكليفات معملية تطابق معايير التصفية المحددة.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* Modern Interactive Table View */
        <div className="rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md overflow-hidden shadow-navy-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">
                  <button
                    onClick={() => handleSort('title')}
                    className="flex items-center gap-1.5 font-bold hover:text-foreground transition-colors"
                  >
                    <span>التكليف والسيناريو المعملي</span>
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    onClick={() => handleSort('course')}
                    className="flex items-center gap-1.5 font-bold hover:text-foreground transition-colors"
                  >
                    <span>المقرر الأكاديمي</span>
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    onClick={() => handleSort('difficulty')}
                    className="flex items-center gap-1.5 font-bold hover:text-foreground transition-colors"
                  >
                    <span>مستوى الصعوبة</span>
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    onClick={() => handleSort('max_score')}
                    className="flex items-center gap-1.5 font-bold hover:text-foreground transition-colors"
                  >
                    <span>الدرجة</span>
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                  </button>
                </TableHead>
                <TableHead className="text-right">
                  <button
                    onClick={() => handleSort('due_at')}
                    className="flex items-center gap-1.5 font-bold hover:text-foreground transition-colors"
                  >
                    <span>الموعد النهائي</span>
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                  </button>
                </TableHead>
                <TableHead className="text-left">الإجراء</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.map((item) => {
                const code = item.course?.code || item.course_code;
                const courseTitle = item.course?.title;
                const due = item.due_at || item.due_date;

                return (
                  <TableRow
                    key={item.id}
                    className="hover:bg-navy-900/60 transition-colors"
                  >
                    <TableCell className="py-3">
                      <div className="space-y-1">
                        <Link
                          to={`/student/assignments/${item.id}`}
                          className="font-bold text-xs text-foreground hover:text-gold-400 transition-colors line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Terminal className="w-3 h-3 text-gold-400" />
                            <span>{item.lab_name}</span>
                          </span>
                          {item.description && (
                            <>
                              <span>•</span>
                              <span className="truncate max-w-[240px]">{item.description}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="space-y-0.5">
                        <span className="font-mono text-xs font-bold text-gold-400 bg-gold-500/10 px-2 py-0.5 rounded border border-gold-500/25">
                          {code}
                        </span>
                        {courseTitle && (
                          <p className="text-[10px] text-muted-foreground truncate max-w-[160px]">
                            {courseTitle}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>{renderDifficultyBadge(item.difficulty)}</TableCell>

                    <TableCell>
                      <span className="font-mono text-xs font-bold text-foreground">
                        {item.max_score || 100} ن
                      </span>
                    </TableCell>

                    <TableCell>
                      {due ? (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                          <Calendar className="w-3.5 h-3.5 text-amber-400" />
                          <span>{new Date(due).toLocaleDateString('ar-EG')}</span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">مفتوح للممارسة</span>
                      )}
                    </TableCell>

                    <TableCell className="text-left">
                      <Link
                        to={`/student/assignments/${item.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-navy-900 border border-border hover:border-gold-500/40 text-gold-400 hover:text-gold-300 transition-colors shadow-sm"
                      >
                        <span>فتح التكليف</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Table Pagination */}
          <div className="p-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono">
              إجمالي النتائج: {totalItems} تكليف
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-navy-900 text-foreground hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>السابق</span>
              </button>
              <span className="font-mono px-2">
                صفحة {currentPage} من {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border bg-navy-900 text-foreground hover:bg-navy-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <span>التالي</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Bento Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {paginatedData.map((assignment) => (
            <div
              key={assignment.id}
              className="p-5 rounded-2xl bg-card/70 border border-border/80 hover:border-gold-500/40 backdrop-blur-md transition-all duration-200 flex flex-col justify-between group shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30">
                    {assignment.course?.code || assignment.course_code}
                  </span>
                  {renderDifficultyBadge(assignment.difficulty)}
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-gold-300 transition-colors">
                    {assignment.title}
                  </h3>
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {assignment.description || assignment.instructions || 'سيناريو معملي تطبيقي.'}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-[11px] text-muted-foreground pt-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-gold-400">
                    <Award className="w-3.5 h-3.5" />
                    <span>{assignment.max_score || 100} نقطة</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />
                    <span>{assignment.lab_name}</span>
                  </span>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-border/60 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground font-mono">
                  {assignment.due_at
                    ? `الموعد: ${new Date(assignment.due_at).toLocaleDateString('ar-EG')}`
                    : 'مفتوح للممارسة'}
                </span>

                <Link
                  to={`/student/assignments/${assignment.id}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gold-500 text-navy-950 hover:bg-gold-400 transition-colors shadow-gold-sm"
                >
                  <span>بدء التكليف</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
