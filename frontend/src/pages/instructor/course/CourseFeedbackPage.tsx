import React from 'react';
import { useCourseWorkspace } from '@/components/layout/CourseWorkspaceLayout';
import { MessageSquare, HelpCircle, CheckCircle2, MessageCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const CourseFeedbackPage: React.FC = () => {
  const { course } = useCourseWorkspace();

  return (
    <div className="space-y-6 pb-12 select-none" dir="rtl">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-gold-400" />
          <h1 className="text-xl font-bold text-foreground">التغذية الراجعة واستفسارات الطلاب</h1>
        </div>
        <p className="text-xs text-muted-foreground">
          استقبال استفسارات الطلاب وملاحظاتهم حول معامل وتطبيقات المقرر ({course.code}).
        </p>
      </div>

      <Card className="p-12 text-center bg-card/60 border-dashed border-border rounded-2xl space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-navy-900 border border-border flex items-center justify-center mx-auto text-gold-400">
          <MessageCircle className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-foreground">
          قناة التغذية الراجعة الأكاديمية
        </h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
          تتيح هذه المساحة للطلاب طرح الاستفسارات حول التحديات المعملية، وسيتم تفعيل ميزة الاستقبال المباشر للملاحظات المربوطة بالأعلام والرايات في التحديث القادم للمقرر.
        </p>
      </Card>
    </div>
  );
};
