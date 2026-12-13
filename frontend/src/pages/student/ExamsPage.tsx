import React, { useState, useEffect } from 'react';
import { examsApi } from '@/api/client';
import { Exam } from '@/types';
import {
  Calendar,
  AlertCircle,
  Play,
  ShieldAlert,
  Lock,
  Clock,
  CheckCircle2,
  FileQuestion,
  Award,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

export const ExamsPage: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [startModalOpen, setStartModalOpen] = useState(false);

  useEffect(() => {
    examsApi.getMyExams().then((res) => {
      setExams(res);
      setLoading(false);
    });
  }, []);

  const handleOpenStartModal = (exam: Exam) => {
    setSelectedExam(exam);
    setStartModalOpen(true);
  };

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-border pb-5 space-y-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>التقييمات الأكاديمية الرسمية</span>
        </span>
        <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
          الاختبارات والتقييمات الفصلية
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          الاختبارات الأكاديمية المقررة لشعبك الدراسية مع مراعاة الفصل الدقيق بين نافذة الإتاحة ومدة جلسة المحاولة
        </p>
      </div>

      {/* ────────────────────────────────────────────────────────────
          POLICY EXPLANATION BANNER
          ──────────────────────────────────────────────────────────── */}
      <div className="p-4 rounded-xl bg-card border border-border flex items-start gap-3.5 text-xs shadow-sm">
        <ShieldAlert className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-foreground">إيضاح الضوابط الأكاديمية للاختبارات الإلكترونية:</p>
          <p className="text-muted-foreground leading-relaxed text-[11px]">
            <strong>نافذة الإتاحة:</strong> هي الفترة الكلية التي يحق لك خلالها فتح وبدء الاختبار. أما <strong>مدة المحاولة:</strong> فهي الوقت الفعلي المخصص للإجابة فور بدء المحاولة، ويتم التحقق من الصلاحيات وأوقات التسليم بدقة عبر خادم المنصة.
          </p>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          EXAMS GRID
          ──────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <Card key={i} className="p-6 space-y-4">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-20 w-full" />
            </Card>
          ))}
        </div>
      ) : exams.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <FileQuestion className="w-12 h-12 mx-auto text-muted-foreground" />
          <h3 className="text-base font-bold text-foreground">لا توجد اختبارات مجدولة أو مفتوحة لشعبتك حالياً</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            سيتم إشعارك فور قيام منسق المقرر أو أستاذ الشعبة بجدولة ونشر أي اختبار أكاديمي رسمي على المنصة.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {exams.map((exam) => {
            const isOpen = exam.status === 'OPEN';
            const isScheduled = exam.status === 'SCHEDULED';
            const durationMinutes = Math.round(exam.duration_seconds / 60);

            return (
              <Card
                key={exam.id}
                className="flex flex-col justify-between hover:border-primary/40 transition-all duration-200 group shadow-sm"
              >
                <div>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between w-full">
                      <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-md bg-primary/15 text-primary border border-primary/30">
                        {exam.course_code}
                      </span>
                      <Badge
                        variant={isOpen ? 'default' : 'secondary'}
                        className={isOpen ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' : ''}
                      >
                        {isOpen ? 'متاح للتقديم الآن' : isScheduled ? 'مجدول لاحقاً' : 'مغلق'}
                      </Badge>
                    </div>

                    <CardTitle className="text-base font-bold text-foreground group-hover:text-primary transition-colors mt-2">
                      {exam.title}
                    </CardTitle>
                    {exam.description && (
                      <CardDescription className="text-xs leading-relaxed mt-1 line-clamp-2">
                        {exam.description}
                      </CardDescription>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="grid grid-cols-2 gap-2.5 p-3 bg-muted/40 rounded-xl border border-border text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">مدة المحاولة:</span>
                        <span className="text-primary font-bold">{durationMinutes} دقيقة</span>
                      </div>

                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">الدرجة القصوى:</span>
                        <span className="text-foreground font-bold">{exam.max_score} نقطة</span>
                      </div>

                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">المحاولات:</span>
                        <span className="text-muted-foreground">
                          {exam.attempts_count || 0} من {exam.max_attempts}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-muted-foreground block font-sans">عدد الأسئلة:</span>
                        <span className="text-muted-foreground">{exam.questions_count} سؤال</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
                      <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>
                        نافذة الإتاحة: من{' '}
                        {exam.available_from
                          ? new Date(exam.available_from).toLocaleDateString('ar-SA')
                          : 'الآن'}{' '}
                        حتى{' '}
                        {exam.available_until
                          ? new Date(exam.available_until).toLocaleDateString('ar-SA')
                          : 'نهاية الفصل'}
                      </span>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="pt-3 border-t border-border flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground font-mono">
                    درجة النجاح: {exam.passing_score} نقطة
                  </span>

                  {isOpen ? (
                    <Button
                      size="sm"
                      onClick={() => handleOpenStartModal(exam)}
                      className="gap-1.5 text-xs bg-primary text-primary-foreground hover:opacity-90"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>بدء محاولة الاختبار</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" disabled className="gap-1.5 text-xs opacity-60">
                      <Lock className="w-3.5 h-3.5" />
                      <span>غير متاح حالياً</span>
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          START EXAM CONFIRMATION DIALOG (shadcn Dialog)
          ──────────────────────────────────────────────────────────── */}
      <Dialog open={startModalOpen} onOpenChange={setStartModalOpen}>
        <DialogContent className="sm:max-w-md text-right" dir="rtl">
          <DialogHeader className="text-right">
            <DialogTitle className="text-base font-bold text-foreground">
              تأكيد بدء محاولة الاختبار الأكاديمي
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              {selectedExam?.title}
            </DialogDescription>
          </DialogHeader>

          {selectedExam && (
            <div className="space-y-3.5 text-xs py-2">
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 space-y-1.5">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span>تنبيه زمني هام:</span>
                </div>
                <p className="leading-relaxed text-[11px] text-foreground">
                  بمجرد الضغط على تأكيد البدء، يبدأ احتساب الوقت المخصص للمحاولة (
                  <strong>{Math.round(selectedExam.duration_seconds / 60)} دقيقة</strong>). تأكد من استقرار اتصالك بالإنترنت وتواجدك في بيئة ملائمة.
                </p>
              </div>

              <div className="space-y-1.5 p-3 bg-muted/40 rounded-xl border border-border text-foreground text-xs font-mono">
                <p>• عدد الأسئلة: {selectedExam.questions_count} أسئلة متنوعة</p>
                <p>• الدرجة الإجمالية: {selectedExam.max_score} نقطة</p>
                <p>• المحاولات المتاحة: {selectedExam.max_attempts} محاولة فقط</p>
              </div>
            </div>
          )}

          <DialogFooter className="flex-row items-center justify-end gap-2 pt-2 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setStartModalOpen(false)}>
              إلغاء والعودة
            </Button>
            <Button
              size="sm"
              className="bg-primary text-primary-foreground hover:opacity-90"
              onClick={() => {
                alert('تم فتح واجهة الإجابة عن الاختبار. بالتوفيق!');
                setStartModalOpen(false);
              }}
            >
              تأكيد والبدء الفوري
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
