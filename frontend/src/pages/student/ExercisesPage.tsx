import React, { useState, useEffect } from 'react';
import { exercisesApi } from '@/api/client';
import { Exercise } from '@/types';
import {
  FileCode,
  Clock,
  CheckCircle2,
  ChevronDown,
  Award,
  Lightbulb,
  Sparkles,
  ArrowLeft,
  Check,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export const ExercisesPage: React.FC = () => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);

  useEffect(() => {
    exercisesApi.getExercises().then((res) => {
      setExercises(res);
      setLoading(false);
    });
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedExerciseId(expandedExerciseId === id ? null : id);
  };

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-border pb-5 space-y-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
          <Sparkles className="w-3.5 h-3.5" />
          <span>التمارين التطبيقية الموجهة</span>
        </span>
        <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
          التمارين والتحديات المهارية
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          تمارين عملية موجهة لتثبيت المهارات التقنية مع تمييز دقيق بين المدة الاسترشادية والحدود الزمنية الإلزامية
        </p>
      </div>

      {/* ────────────────────────────────────────────────────────────
          DISTINCTION BANNER
          ──────────────────────────────────────────────────────────── */}
      <div className="p-4 rounded-xl bg-card border border-border text-xs text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-primary shrink-0" />
          <span className="text-foreground">
            <strong>مرونة في التطبيق:</strong> المدة المعروضة لمعظم التمارين هي مدة استرشادية مقترحة للحل الذاتي.
          </span>
        </div>
        <Badge variant="outline" className="text-emerald-500 border-emerald-500/30 font-mono text-[11px] self-start sm:self-auto">
          تدريب موجه
        </Badge>
      </div>

      {/* ────────────────────────────────────────────────────────────
          EXERCISES LIST
          ──────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
          ))}
        </div>
      ) : exercises.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <FileCode className="w-12 h-12 mx-auto text-muted-foreground" />
          <h3 className="text-base font-bold text-foreground">لا توجد تمارين منشورة حالياً</h3>
          <p className="text-xs text-muted-foreground">تابع مع أستاذ المقرر لإتاحة التمارين التطبيقية.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {exercises.map((ex) => {
            const isExpanded = expandedExerciseId === ex.id;

            return (
              <Card
                key={ex.id}
                className={cn(
                  'overflow-hidden transition-all duration-200',
                  isExpanded ? 'border-primary/50 shadow-sm' : 'hover:border-primary/30'
                )}
              >
                <div
                  className="p-5 cursor-pointer hover:bg-muted/40 transition-colors"
                  onClick={() => toggleExpand(ex.id)}
                >
                  <div className="flex items-start justify-between w-full gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0 mt-0.5">
                        <FileCode className="w-5 h-5" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-foreground text-sm sm:text-base leading-snug">
                            {ex.title}
                          </h3>
                          <Badge
                            variant="secondary"
                            className={cn(
                              'text-[10px] font-medium',
                              ex.difficulty === 'beginner'
                                ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                            )}
                          >
                            {ex.difficulty === 'beginner' ? 'مبتدئ' : 'متوسط'}
                          </Badge>
                        </div>

                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {ex.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>
                              مدة إرشادية: <strong className="text-foreground">{ex.recommended_duration_minutes} دقيقة</strong>
                            </span>
                          </span>

                          {ex.mandatory_time_limit_minutes && (
                            <span className="flex items-center gap-1.5 text-primary font-semibold">
                              <Clock className="w-3.5 h-3.5 text-primary" />
                              <span>حد إلزامي: {ex.mandatory_time_limit_minutes} دقيقة</span>
                            </span>
                          )}

                          <span className="flex items-center gap-1.5 text-emerald-500">
                            <Award className="w-3.5 h-3.5" />
                            <span>الدرجة التقديرية: {ex.max_score} نقطة</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pt-1">
                      <span className="text-[11px] text-muted-foreground hidden sm:inline">
                        {isExpanded ? 'إخفاء التفاصيل' : 'عرض الخطوات'}
                      </span>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-muted-foreground transition-transform duration-200',
                          isExpanded && 'rotate-180 text-primary'
                        )}
                      />
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <CardContent className="p-5 bg-muted/30 border-t border-border space-y-4 text-xs">
                    <div>
                      <h4 className="font-bold text-foreground text-xs mb-2 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>خطوات تنفيذ التمرين:</span>
                      </h4>
                      <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground pr-1 leading-relaxed">
                        {ex.instructions.map((inst, i) => (
                          <li key={i} className="text-foreground">
                            {inst}
                          </li>
                        ))}
                      </ol>
                    </div>

                    {ex.hints && ex.hints.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-primary/10 border border-primary/25 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-primary font-bold">
                          <Lightbulb className="w-4 h-4" />
                          <span>إرشادات وتلميحات الحل:</span>
                        </div>
                        {ex.hints.map((hint, i) => (
                          <p key={i} className="text-[11px] text-foreground pr-4 leading-relaxed">
                            {hint}
                          </p>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 flex items-center justify-end">
                      <Button
                        size="sm"
                        className="bg-primary text-primary-foreground hover:opacity-90 gap-1.5 text-xs"
                        onClick={() => alert('تم تسجيل بدء محاولة التمرين بنجاح!')}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تسجيل إكمال التمرين</span>
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
