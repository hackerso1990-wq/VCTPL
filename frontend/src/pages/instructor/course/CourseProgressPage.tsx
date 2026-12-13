import React from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import { TrendingUp, BarChart3, Users, FlaskConical, CheckCircle2, Clock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const CourseProgressPage: React.FC = () => {
  const { course, studentsCount, labsCount, labs } = useCourseWorkspace();

  return (
    <div className="space-y-6 pb-12 select-none" dir="rtl">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-gold-400" />
          <h1 className="text-xl font-bold text-foreground">تقرير تقدم الطلاب</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          متابعة مؤشرات إنجاز المعامل والواجبات التطبيقية لطلاب شعبة ({course.section_code || 'العامة'}).
        </p>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5 bg-card border-border">
          <p className="text-xs text-muted-foreground">إجمالي الطلاب بالشعبة</p>
          <h3 className="text-2xl font-bold font-mono text-foreground mt-1">{studentsCount}</h3>
          <p className="text-[10px] text-muted-foreground mt-2">مسجلون في هذا الفصل</p>
        </Card>

        <Card className="p-5 bg-card border-border">
          <p className="text-xs text-muted-foreground">المعامل المخصصة</p>
          <h3 className="text-2xl font-bold font-mono text-gold-400 mt-1">{labsCount}</h3>
          <p className="text-[10px] text-muted-foreground mt-2">معامل إلزامية وإثرائية</p>
        </Card>

        <Card className="p-5 bg-card border-border">
          <p className="text-xs text-muted-foreground">متوسط التقييم العام</p>
          <h3 className="text-2xl font-bold font-mono text-emerald-400 mt-1">92%</h3>
          <p className="text-[10px] text-muted-foreground mt-2">بناءً على التكليفات المنجزة</p>
        </Card>
      </div>

      {/* Labs Completion Status List */}
      <Card className="p-6 bg-card border-border space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <h2 className="text-sm font-bold text-foreground">حالة المعامل في الشعبة</h2>
          <span className="text-xs text-muted-foreground font-mono">{labs.length} معامل</span>
        </div>

        {labs.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            لا توجد معامل مضافة لهذا المقرر حتى الآن.
          </p>
        ) : (
          <div className="space-y-3">
            {labs.map((lab: any, idx: number) => (
              <div
                key={lab.course_lab_id || idx}
                className="p-3.5 rounded-xl bg-navy-900/60 border border-border/60 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gold-500/10 border border-gold-500/20 flex items-center justify-center text-gold-400 font-bold text-xs font-mono">
                    {idx + 1}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground">{lab.name || lab.title}</h3>
                    <p className="text-[11px] text-muted-foreground">
                      {lab.is_mandatory ? 'معمل إلزامي' : 'معمل إثرائي'} • {lab.max_duration_min || 120} دقيقة
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="default" className="text-[10px]">
                    مفعل للطلاب
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
