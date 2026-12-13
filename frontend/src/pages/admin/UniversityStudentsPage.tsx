import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  RefreshCw,
  Plus,
  Mail,
  GraduationCap,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  Shield,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  universitiesApi,
  UniversityInfo,
  UniversityStudent,
} from '../../api/client';
import { BulkStudentImportModal } from '../../components/admin/BulkStudentImportModal';
import { toast } from 'sonner';

export const UniversityStudentsPage: React.FC = () => {
  const [universities, setUniversities] = useState<UniversityInfo[]>([]);
  const [selectedUniv, setSelectedUniv] = useState<UniversityInfo | null>(null);
  const [students, setStudents] = useState<UniversityStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Fetch universities
  const loadUniversities = async () => {
    try {
      const data = await universitiesApi.getUniversities();
      setUniversities(data);
      if (data.length > 0 && !selectedUniv) {
        setSelectedUniv(data[0]);
      } else if (selectedUniv) {
        // Refresh selected university data
        const updated = data.find((u) => u.id === selectedUniv.id);
        if (updated) setSelectedUniv(updated);
      }
    } catch (err: any) {
      toast.error('تعذر جلب بيانات الجامعات.');
    }
  };

  // Fetch students for selected university
  const loadStudents = async () => {
    if (!selectedUniv) return;
    setLoading(true);
    try {
      const res = await universitiesApi.getUniversityStudents(selectedUniv.id, {
        search: searchTerm,
        department: departmentFilter,
        page: currentPage,
        page_size: 15,
      });
      setStudents(res.students);
      setTotalPages(res.total_pages);
      setTotalCount(res.total_count);
      if (res.university) {
        setSelectedUniv((prev) => ({ ...prev!, ...res.university }));
      }
    } catch (err: any) {
      toast.error('تعذر جلب قائمة الطلاب.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUniversities();
  }, []);

  useEffect(() => {
    if (selectedUniv) {
      loadStudents();
    }
  }, [selectedUniv?.id, currentPage, searchTerm, departmentFilter]);

  const handleUniversityChange = (univId: string) => {
    const found = universities.find((u) => u.id === univId);
    if (found) {
      setSelectedUniv(found);
      setCurrentPage(1);
    }
  };

  const quota = selectedUniv?.student_quota || 500;
  const currentStudents = selectedUniv?.current_students_count || 0;
  const remaining = selectedUniv?.remaining_quota ?? quota - currentStudents;
  const quotaPercent = Math.min(100, Math.round((currentStudents / quota) * 100));

  return (
    <div className="space-y-6 text-foreground font-sans rtl:text-right" dir="rtl">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                إدارة الجامعات والطلاب (Multi-Tenancy)
              </h1>
              <p className="text-xs text-muted-foreground">
                إسناد الحصص الاستيعابية، وإدارة المستأجرين، والاستيراد المجمّع عبر Excel
              </p>
            </div>
          </div>
        </div>

        {/* University Selector & Primary Action */}
        <div className="flex flex-wrap items-center gap-2.5">
          {universities.length > 1 && (
            <select
              value={selectedUniv?.id || ''}
              onChange={(e) => handleUniversityChange(e.target.value)}
              className="px-3 py-2 rounded-lg border border-border bg-card text-foreground text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.code})
                </option>
              ))}
            </select>
          )}

          <a
            href={universitiesApi.getTemplateDownloadUrl(selectedUniv?.id)}
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted/50 text-xs font-semibold text-foreground transition-all"
          >
            <Download className="w-3.5 h-3.5 text-muted-foreground" />
            <span>تحميل النموذج (Template)</span>
          </a>

          <Button
            onClick={() => setIsImportModalOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs gap-1.5 h-9"
          >
            <FileSpreadsheet className="w-4 h-4 ml-1" />
            <span>استيراد مجمّع (Excel)</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Quota */}
        <Card className="bg-card border-border/80 shadow-sm">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground font-medium">الحصة الاستيعابية المعتمدة</div>
              <div className="text-2xl font-bold text-foreground mt-1">{quota}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">مقعد طالب معتمد</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Shield className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Current Enrolled */}
        <Card className="bg-card border-border/80 shadow-sm">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground font-medium">الطلاب المسجلون فعلياً</div>
              <div className="text-2xl font-bold text-foreground mt-1">{currentStudents}</div>
              <div className="text-[11px] text-emerald-500 font-medium mt-0.5">حسابات نشطة في المنصة</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Remaining Quota */}
        <Card className="bg-card border-border/80 shadow-sm">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground font-medium">المقاعد المتبقية</div>
              <div className="text-2xl font-bold text-primary mt-1">{remaining}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">متاحة للاستيراد الجديد</div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-500">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Quota Utilization Gauge */}
        <Card className="bg-card border-border/80 shadow-sm">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground font-medium">نسبة الاستهلاك</span>
              <span className="text-xs font-bold text-foreground font-mono">{quotaPercent}%</span>
            </div>
            <Progress value={quotaPercent} className="h-2" />
            <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-0.5">
              <span>{selectedUniv?.official_domain || 'النطاق الجامعي'}</span>
              <Badge variant="outline" className="text-[10px] py-0 border-emerald-500/30 text-emerald-400">
                {selectedUniv?.status === 'active' ? 'نشط' : 'موقوف'}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="bg-card border-border/80">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="البحث بالرقم الأكاديمي، الاسم، أو البريد..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pr-9 text-xs h-9 bg-background"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Input
                placeholder="تصفية حسب القسم..."
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs h-9 w-44 bg-background"
              />

              <Button
                variant="outline"
                size="sm"
                onClick={loadStudents}
                className="h-9 text-xs gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>تحديث</span>
              </Button>
            </div>
          </div>

          {/* Students Table */}
          <div className="rounded-lg border border-border/80 overflow-hidden">
            <table className="w-full text-xs text-right">
              <thead className="bg-muted/60 text-muted-foreground border-b border-border/80">
                <tr>
                  <th className="p-3 font-semibold">الرقم الأكاديمي</th>
                  <th className="p-3 font-semibold">اسم الطالب الكامل</th>
                  <th className="p-3 font-semibold">البريد الإلكتروني الجامعي</th>
                  <th className="p-3 font-semibold">القسم / التخصص</th>
                  <th className="p-3 font-semibold">المستوى</th>
                  <th className="p-3 font-semibold">تاريخ الانضمام</th>
                  <th className="p-3 font-semibold text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      <RefreshCw className="w-5 h-5 mx-auto animate-spin text-primary mb-2" />
                      جاري تحميل سجلات الطلاب...
                    </td>
                  </tr>
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      لا يوجد طلاب مسجلون يطابقون معايير البحث الحالية.
                    </td>
                  </tr>
                ) : (
                  students.map((st) => (
                    <tr key={st.id} className="hover:bg-muted/30 transition-colors">
                      <td className="p-3">
                        <span className="font-mono text-primary font-medium bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                          {st.academic_number}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-foreground">{st.full_name}</div>
                        <div className="text-[11px] font-mono text-muted-foreground">{st.username}</div>
                      </td>
                      <td className="p-3 font-mono text-muted-foreground">{st.email}</td>
                      <td className="p-3">
                        <div className="text-foreground">{st.department || '—'}</div>
                        {st.major && <div className="text-[11px] text-muted-foreground">{st.major}</div>}
                      </td>
                      <td className="p-3 text-muted-foreground">{st.academic_level || '—'}</td>
                      <td className="p-3 text-muted-foreground font-mono text-[11px]">
                        {st.joined_at ? new Date(st.joined_at).toLocaleDateString('ar-YE') : '—'}
                      </td>
                      <td className="p-3 text-center">
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 text-emerald-400 bg-emerald-500/10 text-[10px]"
                        >
                          {st.status === 'active' ? 'نشط' : st.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-muted-foreground">
            <div>
              إجمالي الطلاب: <span className="font-bold text-foreground font-mono">{totalCount}</span> طالب
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => p - 1)}
                  className="h-8 px-2 text-xs"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <span className="px-2 font-mono">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="h-8 px-2 text-xs"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Import Modal */}
      <BulkStudentImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        university={selectedUniv}
        onSuccess={() => {
          loadUniversities();
          loadStudents();
        }}
      />
    </div>
  );
};
