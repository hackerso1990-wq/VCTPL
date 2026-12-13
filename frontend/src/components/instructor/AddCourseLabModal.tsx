import React, { useState } from 'react';
import { labProposalsApi } from '@/api/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  FlaskConical,
  Sparkles,
  Layers,
  Clock,
  Shield,
  Send,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

interface AddCourseLabModalProps {
  courseId: string;
  courseTitle: string;
  courseCode: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export const AddCourseLabModal: React.FC<AddCourseLabModalProps> = ({
  courseId,
  courseTitle,
  courseCode,
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('web');
  const [difficulty, setDifficulty] = useState('medium');
  const [durationMin, setDurationMin] = useState(120);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error('يرجى كتابة عنوان المعمل ووصفه التعليمي.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await labProposalsApi.submitProposal({
        title: title.trim(),
        description: description.trim(),
        category,
        difficulty,
        max_duration_min: Number(durationMin) || 120,
        course_id: courseId,
        course_code: courseCode,
      });

      if (res && res.ok !== false) {
        toast.success(`تم تسجيل مقترح المعمل بنجاح للمقرر (${courseCode}).`);
        onOpenChange(false);
        setTitle('');
        setDescription('');
        setDurationMin(120);
        onSuccess();
      } else {
        toast.error(res?.error || 'تعذر تسجيل المعمل للمقرر.');
      }
    } catch (err: any) {
      console.error('Failed to submit lab proposal:', err);
      toast.error(err?.message || 'حدث خطأ أثناء إرسال بيانات المعمل.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-navy-950 border-border text-foreground" dir="rtl">
        <DialogHeader className="text-right space-y-1.5">
          <div className="flex items-center gap-2 text-gold-400">
            <FlaskConical className="w-5 h-5" />
            <DialogTitle className="text-base font-bold">
              إضافة معمل تدريبي جديد إلى المقرر
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            المقرر المستهدف:{' '}
            <span className="font-mono font-bold text-foreground">
              [{courseCode}] {courseTitle}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Lab Title */}
          <div className="space-y-1.5 text-right">
            <label htmlFor="lab-title" className="text-xs font-semibold text-foreground block">
              عنوان المعمل التدريبي <span className="text-rose-400">*</span>
            </label>
            <Input
              id="lab-title"
              placeholder="مثال: معمل اختبار اختراق تطبيقات الويب واستغلال SQLi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-navy-900 border-border text-xs"
              required
            />
          </div>

          {/* Category & Difficulty Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
            <div className="space-y-1.5">
              <label htmlFor="lab-category" className="text-xs font-semibold text-foreground block">
                المجال السيبراني
              </label>
              <select
                id="lab-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 rounded-md border border-border bg-navy-900 px-3 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
              >
                <option value="web">أمن تطبيقات الويب (Web Security)</option>
                <option value="network">أمن الشبكات واختبار المنافذ (Network)</option>
                <option value="crypto">التشفير وكسر التوثيق (Cryptography)</option>
                <option value="forensics">الأدلة الجنائية الرقمية (Forensics)</option>
                <option value="system">أمن أنظمة التشغيل (Linux/Windows)</option>
                <option value="reverse">الهندسة العكسية والبرمجيات الخبيثة</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lab-difficulty" className="text-xs font-semibold text-foreground block">
                مستوى الصعوبة
              </label>
              <select
                id="lab-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full h-9 rounded-md border border-border bg-navy-900 px-3 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500"
              >
                <option value="beginner">مبتدئ (Beginner)</option>
                <option value="medium">متوسط (Intermediate)</option>
                <option value="advanced">متقدم (Advanced)</option>
              </select>
            </div>
          </div>

          {/* Duration */}
          <div className="space-y-1.5 text-right">
            <label htmlFor="lab-duration" className="text-xs font-semibold text-foreground block">
              المدة الزمنية المقدرة للجلسة (بالدقائق)
            </label>
            <div className="relative">
              <Input
                id="lab-duration"
                type="number"
                min={30}
                max={360}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                className="bg-navy-900 border-border text-xs pl-10"
              />
              <Clock className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            </div>
          </div>

          {/* Technical Description */}
          <div className="space-y-1.5 text-right">
            <label htmlFor="lab-description" className="text-xs font-semibold text-foreground block">
              التوصيف الفني والأهداف التعليمية للمعمل <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="lab-description"
              rows={4}
              placeholder="اكتب التوصيف الفني للمعمل، الأدوات المستهدفة (مثل Burp Suite, Nmap)، والسيناريو العملياتي المراد تدريب الطلاب عليه..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border bg-navy-900 p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-gold-500 resize-none"
              required
            />
          </div>

          <DialogFooter className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="default"
              size="sm"
              disabled={submitting}
              className="gap-2 text-xs bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري التسجيل...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>إرسال وتثبيت المعمل</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
