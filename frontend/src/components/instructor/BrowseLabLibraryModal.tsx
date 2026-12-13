import React, { useState, useEffect, useMemo } from 'react';
import { coursesApi } from '@/api/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Search,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Plus,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  Info,
  Boxes,
} from 'lucide-react';
import { toast } from 'sonner';

interface BrowseLabLibraryModalProps {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onProposeNewLab?: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  web: 'أمن الويب',
  network: 'أمن الشبكات',
  crypto: 'التشفير',
  forensics: 'الأدلة الجنائية',
  system: 'أمن الأنظمة',
  reverse: 'الهندسة العكسية',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: 'مبتدئ',
  easy: 'مبتدئ',
  medium: 'متوسط',
  intermediate: 'متوسط',
  advanced: 'متقدم',
  hard: 'متقدم',
};

export const BrowseLabLibraryModal: React.FC<BrowseLabLibraryModalProps> = ({
  courseId,
  courseCode,
  courseTitle,
  open,
  onOpenChange,
  onSuccess,
  onProposeNewLab,
}) => {
  const [labs, setLabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [addingLabId, setAddingLabId] = useState<string | null>(null);
  const [mandatoryFlags, setMandatoryFlags] = useState<Record<string, boolean>>({});
  const [previewLab, setPreviewLab] = useState<any | null>(null);

  const fetchLibrary = async () => {
    if (!open) return;
    setLoading(true);
    try {
      const res = await coursesApi.getCentralLabLibrary(courseId, {
        search: search.trim() || undefined,
        category: category !== 'all' ? category : undefined,
        difficulty: difficulty !== 'all' ? difficulty : undefined,
      });
      if (res && res.ok) {
        setLabs(res.labs || []);
      } else {
        toast.error('تعذر جلب قائمة بنك المعامل المركزي.');
      }
    } catch (err: any) {
      console.error('Failed to load lab library:', err);
      toast.error('حدث خطأ أثناء تحميل المعامل من البنك المركزي.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchLibrary();
    } else {
      setSearch('');
      setCategory('all');
      setDifficulty('all');
      setPreviewLab(null);
    }
  }, [open, category, difficulty]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLibrary();
  };

  const handleAddLab = async (lab: any) => {
    setAddingLabId(lab.id);
    const isMandatory = !!mandatoryFlags[lab.id];
    try {
      const res = await coursesApi.addLabToCourse(courseId, {
        lab_id: lab.id,
        is_mandatory: isMandatory,
      });

      if (res && res.ok) {
        toast.success(`تمت إضافة معمل "${lab.name}" للمقرر وتفعيله للطلاب بنجاح.`);
        // Update local status so the button turns into assigned immediately
        setLabs((prev) =>
          prev.map((item) => (item.id === lab.id ? { ...item, is_assigned: true } : item))
        );
        onSuccess();
      } else {
        toast.error(res?.message || res?.error || 'تعذر إضافة المعمل للمقرر.');
      }
    } catch (err: any) {
      console.error('Failed to add lab to course:', err);
      toast.error(err?.message || 'حدث خطأ أثناء إضافة المعمل.');
    } finally {
      setAddingLabId(null);
    }
  };

  const toggleMandatory = (labId: string) => {
    setMandatoryFlags((prev) => ({
      ...prev,
      [labId]: !prev[labId],
    }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-4xl max-h-[90vh] bg-navy-950 border-border text-foreground flex flex-col p-0 overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="p-5 border-b border-border/80 bg-navy-900/60">
          <DialogHeader className="text-right space-y-1">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-gold-500/15 border border-gold-500/30 text-gold-400">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-foreground">
                    بنك المعامل المركزي — استكشاف وإضافة معامل
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                    اختر من المعامل الجاهزة والمعتمدة مركزياً لإلحاقها بمقرر{' '}
                    <span className="font-mono font-bold text-gold-300">
                      [{courseCode}] {courseTitle}
                    </span>
                  </DialogDescription>
                </div>
              </div>

              {onProposeNewLab && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onProposeNewLab();
                  }}
                  className="hidden sm:inline-flex gap-1.5 text-xs border-gold-500/30 text-gold-400 hover:bg-gold-500/10 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>اقتراح معمل غير موجود</span>
                </Button>
              )}
            </div>
          </DialogHeader>

          {/* Search & Filter Toolbar */}
          <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Input
                placeholder="بحث بالاسم أو الكلمات المفتاحية..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-navy-950 border-border text-xs pl-8 pr-3 h-9"
              />
              <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-2.5" />
            </div>

            <select
              aria-label="تصفية حسب المجال"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-md border border-border bg-navy-950 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
            >
              <option value="all">جميع المجالات</option>
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="تصفية حسب مستوى الصعوبة"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="h-9 rounded-md border border-border bg-navy-950 px-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
            >
              <option value="all">جميع مستويات الصعوبة</option>
              {Object.entries(DIFFICULTY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <Button
              type="submit"
              size="sm"
              variant="secondary"
              className="h-9 text-xs gap-1.5 font-bold"
              disabled={loading}
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>تطبيق</span>
            </Button>
          </form>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="w-8 h-8 animate-spin text-gold-400" />
              <p className="text-xs">جاري فحص وتصفية بنك المعامل المركزي...</p>
            </div>
          ) : labs.length === 0 ? (
            <Card className="p-10 text-center bg-navy-900/40 border-dashed border-border rounded-xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-navy-950 border border-border flex items-center justify-center mx-auto text-gold-400">
                <Boxes className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-foreground">لا توجد معامل مطابقة لخيارات البحث والتصفية</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                لم يتم العثور على معامل معتمدة في بنك المعامل المركزي تطابق المعايير المحددة. يمكنك تعديل البحث أو اقتراح إضافة معمل جديد.
              </p>
              {onProposeNewLab && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onProposeNewLab();
                  }}
                  className="gap-2 border-gold-500/30 text-gold-400 hover:bg-gold-500/10 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>اقتراح معمل جديد الآن</span>
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {labs.map((lab) => {
                const isAssigned = !!lab.is_assigned;
                const isAdding = addingLabId === lab.id;
                const isMandatory = !!mandatoryFlags[lab.id];

                return (
                  <Card
                    key={lab.id}
                    className={`bg-navy-900/50 border-border/80 hover:border-gold-500/40 transition-all flex flex-col justify-between overflow-hidden shadow-sm ${
                      isAssigned ? 'opacity-90 bg-navy-900/25' : ''
                    }`}
                  >
                    <div>
                      {/* Card Top Banner */}
                      <div className="p-3.5 border-b border-border/50 bg-navy-950/60 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="outline" className="text-[10px] bg-navy-900 border-border">
                            {CATEGORY_LABELS[lab.category?.toLowerCase()] || lab.category || 'عام'}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] bg-navy-900 border-border">
                            {DIFFICULTY_LABELS[lab.difficulty?.toLowerCase()] || lab.difficulty || 'متوسط'}
                          </Badge>
                        </div>

                        {isAssigned ? (
                          <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>مضاف للمقرر</span>
                          </Badge>
                        ) : (
                          <Badge className="bg-sky-500/15 text-sky-300 border-sky-500/30 text-[10px]">
                            معتمد مركزياً
                          </Badge>
                        )}
                      </div>

                      {/* Card Body */}
                      <div className="p-4 space-y-2.5">
                        <h4 className="text-sm font-bold text-foreground leading-snug line-clamp-1" title={lab.name}>
                          {lab.name}
                        </h4>

                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed min-h-[36px]">
                          {lab.description || 'لا يوجد وصف مسجل لهذا المعمل.'}
                        </p>

                        {/* Specs grid */}
                        <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-muted-foreground border-t border-border/40 font-mono">
                          <div className="flex items-center gap-1.5 truncate">
                            <Clock className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                            <span>المدة: {lab.max_duration_min || 120} د</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate">
                            <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span>الذاكرة: {lab.memory_limit_mb || 512} ميجا</span>
                          </div>
                          <div className="flex items-center gap-1.5 truncate col-span-2">
                            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate text-[10px]">الحاوية: {lab.docker_image || 'vctp/standard-lab:latest'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="p-3.5 pt-0 border-t border-border/40 mt-3 flex items-center justify-between gap-2">
                      {!isAssigned ? (
                        <>
                          <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={isMandatory}
                              onChange={() => toggleMandatory(lab.id)}
                              className="rounded border-border text-gold-500 focus:ring-gold-500 w-3.5 h-3.5 bg-navy-950"
                            />
                            <span>معمل إلزامي</span>
                          </label>

                          <Button
                            size="sm"
                            disabled={isAdding}
                            onClick={() => handleAddLab(lab)}
                            className="gap-1.5 text-xs bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold"
                          >
                            {isAdding ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                            <span>إضافة للمقرر</span>
                          </Button>
                        </>
                      ) : (
                        <div className="w-full flex items-center justify-between text-xs text-emerald-400/90 py-1">
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>متاح في خطة المقرر الدراسية</span>
                          </span>
                          <span className="text-[10px] text-muted-foreground">نشط في الشعبة</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Bottom Bar */}
        <div className="p-3.5 border-t border-border/80 bg-navy-900/60 flex items-center justify-between text-xs text-muted-foreground">
          <span>إجمالي المعامل المتاحة في البنك: {labs.length}</span>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            إغلاق
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
