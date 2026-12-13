import React, { useState } from 'react';
import { proposalsApi } from '../../api/client';
import { ContentProposal, SecurityDomain, LibraryContentType, DifficultyLevel } from '../../types';
import { SECURITY_DOMAINS, CONTENT_TYPES } from '../../api/libraryData';
import {
  Sparkles,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Send,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/common/Modal';
import { toast } from 'sonner';

export const InstructorProposalsPage: React.FC = () => {
  const [proposals, setProposals] = useState<ContentProposal[]>(proposalsApi.getProposals());
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<SecurityDomain>('network');
  const [contentType, setContentType] = useState<LibraryContentType>('lab');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [description, setDescription] = useState('');
  const [objectives, setObjectives] = useState('');
  const [prerequisites, setPrerequisites] = useState('');
  const [linkedCourse, setLinkedCourse] = useState('CSEC101');
  const [justification, setJustification] = useState('');
  const [references, setReferences] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCreateProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !objectives.trim() || !justification.trim()) {
      toast.error('يرجى تعبئة الحقول الإلزامية المطلوبة للمقترح.');
      return;
    }

    setSubmitting(true);
    const newProp = proposalsApi.createProposal({
      requester_id: 'current-instructor',
      requester_name: 'أستاذ مقرر VCTP',
      requester_role: 'مدرس مقرر أكاديمي',
      title: title.trim(),
      domain,
      content_type: contentType,
      difficulty,
      description: description.trim(),
      educational_objectives: objectives.trim(),
      prerequisites: prerequisites.trim() || 'أساسيات الأمن السيبراني',
      linked_course_code: linkedCourse,
      justification: justification.trim(),
      references: references.trim(),
    });

    setProposals([newProp, ...proposals.filter((p) => p.id !== newProp.id)]);
    setSubmitting(false);
    setCreateModalOpen(false);
    toast.success('تم إرسال المقترح بنجاح لمراجعة الإشراف الأكاديمي والتقني.');

    // Reset form
    setTitle('');
    setDescription('');
    setObjectives('');
    setJustification('');
    setReferences('');
  };

  const getStatusBadge = (status: ContentProposal['status']) => {
    switch (status) {
      case 'draft':
        return <Badge variant="secondary">مسودة</Badge>;
      case 'under_review':
        return <Badge variant="warning">قيد المراجعة</Badge>;
      case 'needs_info':
        return <Badge variant="warning">يحتاج معلومات</Badge>;
      case 'accepted_for_dev':
        return <Badge variant="default">مقبول للتطوير</Badge>;
      case 'in_prep':
        return <Badge variant="gold">قيد الإعداد</Badge>;
      case 'in_testing':
        return <Badge variant="gold">قيد الاختبار</Badge>;
      case 'published':
        return <Badge variant="success">منشور في المكتبة</Badge>;
      case 'deferred':
        return <Badge variant="secondary">مؤجل</Badge>;
      case 'rejected':
        return <Badge variant="destructive">مرفوض</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30">
              VCTP PROPOSALS
            </span>
            <Badge variant="outline" className="text-gold-400 border-gold-500/30">
              بوابة التطوير الأكاديمي
            </Badge>
          </div>
          <h1 className="text-2xl font-extrabold text-foreground tracking-tight mt-1">
            مقترحات اللابات والمحتوى التعليمي
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            تقديم مقترحات سيناريوهات تدريبية جديدة لتطويرها وإضافتها للمكتبة المركزية الموحدة.
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setCreateModalOpen(true)}
          className="gap-1.5 shadow-gold-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>تقديم مقترح سيناريو جديد</span>
        </Button>
      </div>

      {/* Distinction Policy Banner */}
      <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between text-xs text-muted-foreground shadow-sm">
        <div className="flex items-center gap-2.5">
          <FileText className="w-4 h-4 text-gold-400 shrink-0" />
          <span>
            <strong className="text-foreground">المسار الإجرائي للمقترح:</strong> يمر المقترح بدورة مراجعة أكاديمية وهندسية للتأكد من مواءمة المخرجات وضوابط عزل موارد الحاويات قبل اعتماده بالمكتبة.
          </span>
        </div>
      </div>

      {/* Proposals List */}
      <div className="space-y-4">
        {proposals.map((prop) => (
          <Card key={prop.id} className="p-5 space-y-3.5 border-border/80">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-gold-400">
                  {prop.id}
                </span>
                <span className="text-muted-foreground">|</span>
                <h3 className="font-bold text-foreground text-sm">{prop.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                {getStatusBadge(prop.status)}
                <span className="text-xs text-muted-foreground font-mono">
                  {new Date(prop.created_at).toLocaleDateString('ar-SA')}
                </span>
              </div>
            </div>

            <p className="text-xs text-foreground leading-relaxed">{prop.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-muted/40 p-3 rounded-xl border border-border/60 text-xs">
              <div>
                <span className="text-muted-foreground block text-[10px]">المجال والنوع:</span>
                <span className="text-foreground font-medium">
                  {prop.domain} • {prop.content_type}
                </span>
              </div>

              <div>
                <span className="text-muted-foreground block text-[10px]">المقرر المستهدف:</span>
                <span className="text-gold-400 font-mono">{prop.linked_course_code || 'عام'}</span>
              </div>

              <div>
                <span className="text-muted-foreground block text-[10px]">الأهداف المرجوة:</span>
                <span className="text-foreground truncate block">{prop.educational_objectives}</span>
              </div>
            </div>

            {prop.reviewer_notes && (
              <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/30 text-xs text-foreground">
                <strong className="block text-gold-400 mb-0.5">ملاحظات مراجعة الإشراف الأكاديمي:</strong>
                {prop.reviewer_notes}
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Create Proposal Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="تقديم مقترح سيناريو / مختبر جديد"
        description="املأ تفاصيل النشاط المقترح ليتم تدقيقه واعتماده في المكتبة المركزية"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateProposal} className="space-y-4 text-xs text-right" dir="rtl">
          <div>
            <label className="font-semibold text-foreground block mb-1.5">
              عنوان السيناريو المقترح *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تحليل واستخراج شفرات بروتوكول TLS المعطوبة"
              required
              className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-foreground block mb-1.5">المجال الأمني *</label>
              <select
                value={domain}
                onChange={(e) => setDomain(e.target.value as any)}
                className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {SECURITY_DOMAINS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-foreground block mb-1.5">نوع المحتوى *</label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as any)}
                className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-foreground block mb-1.5">مستوى الصعوبة</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as any)}
                className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="beginner">مبتدئ</option>
                <option value="intermediate">متوسط</option>
                <option value="advanced">متقدم</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1.5">الوصف العام للسيناريو *</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف تفصيلي للبيئة والمهام المطلوبة من الطالب..."
              required
              className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1.5">
              الأهداف التعليمية المستهدفة *
            </label>
            <textarea
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="اكتب كل هدف في سطر مستقل..."
              required
              className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div>
            <label className="font-semibold text-foreground block mb-1.5">
              مبررات الاحتياج الأكاديمي والربط بالمنهج *
            </label>
            <textarea
              rows={2}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="لماذا يعد هذا التمرين مهماً ومكملاً للمقررات المعتمدة؟"
              required
              className="w-full bg-secondary border border-border rounded-xl p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
            <Button variant="ghost" size="sm" type="button" onClick={() => setCreateModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="default"
              size="sm"
              type="submit"
              loading={submitting}
              className="gap-1.5 shadow-gold-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>إرسال المقترح للمراجعة</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
