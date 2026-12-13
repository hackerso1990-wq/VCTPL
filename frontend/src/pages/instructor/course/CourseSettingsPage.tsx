import React from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import { BookOpen, Building2, Shield, Lock, CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const CourseSettingsPage: React.FC = () => {
  const { course } = useCourseWorkspace();

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-foreground">إعدادات وبيانات المقرر</h1>
            <Badge variant="outline" className="gap-1 text-[11px] border-gold-500/30 text-gold-300">
              <Lock className="w-3 h-3" />
              <span>للاستعراض فقط</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            استعراض البيانات الأكاديمية والتشغيلية المعتمدة للمقرر وصلاحيات الأستاذ داخل الشعبة.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Core Academic Metadata */}
        <Card className="p-6 bg-card border-border space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <BookOpen className="w-5 h-5 text-gold-400" />
            <h2 className="text-sm font-bold text-foreground">البيانات الأكاديمية</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">اسم المقرر:</span>
              <span className="font-bold text-foreground">{course.title}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">الرمز الأكاديمي:</span>
              <span className="font-mono font-bold text-gold-400">{course.code}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">المستوى الأكاديمي:</span>
              <span className="text-foreground">{course.level || 'المستوى الرابع'}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">الساعات المعتمدة:</span>
              <span className="font-mono text-foreground">{course.credit_hours || 3} ساعات</span>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-muted-foreground">حالة المقرر:</span>
              <Badge variant="default" className="text-[10px]">
                {String(course.status).toLowerCase() === 'active' ? 'نشط' : course.status || 'نشط'}
              </Badge>
            </div>
          </div>
        </Card>

        {/* University & Offering Metadata */}
        <Card className="p-6 bg-card border-border space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-border">
            <Building2 className="w-5 h-5 text-cyber-cyan" />
            <h2 className="text-sm font-bold text-foreground">بيانات الشعبة والجامعة</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">الجامعة:</span>
              <span className="font-bold text-foreground">
                {course.university?.name || 'جامعة معتمدة'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">رمز الجامعة:</span>
              <span className="font-mono text-muted-foreground">
                {course.university?.code || 'UNIV'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">رمز الشعبة التدريسية:</span>
              <span className="font-mono font-bold text-foreground">
                {course.section_code || 'SEC-01'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-border/50">
              <span className="text-muted-foreground">العام الجامعي:</span>
              <span className="font-mono text-foreground">
                {course.academic_year || '—'}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5">
              <span className="text-muted-foreground">الفصل الدراسي:</span>
              <span className="text-foreground">{course.term || '—'}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Description */}
      {course.description && (
        <Card className="p-6 bg-card border-border space-y-2">
          <h3 className="text-xs font-bold text-foreground">وصف المقرر العام</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {course.description}
          </p>
        </Card>
      )}

      {/* Instructor Permissions Scope */}
      <Card className="p-6 bg-card border-border space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-border">
          <Shield className="w-4 h-4 text-gold-400" />
          <h3 className="text-sm font-bold text-foreground">نطاق صلاحيات الأستاذ في المقرر</h3>
        </div>
        <ul className="space-y-2 text-xs text-muted-foreground">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>استعراض الطلاب المسجلين في الشعبة ومتابعة تقدمهم وجلساتهم المعملية.</span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>استعراض المعامل المعتمدة واقتراح معامل جديدة للمراجعة من إدارة المنصة.</span>
          </li>
          <li className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>تعديل بيانات المقرر المركزية أو اعتماد ونشر المعامل يتم حصرياً عبر إدارة المنصة والجامعة.</span>
          </li>
        </ul>
      </Card>
    </div>
  );
};
