/**
 * UniversityGeneralSettingsTab — VCTPL-UX-PA-002-S01
 * ====================================================
 * واجهة الإعدادات العامة للجامعة ضمن صفحة تفاصيل الجامعة:
 * - بطاقات مستقلة مع شارات مصدر كل قيمة (Central/Inherited, Default, Customized, Locked)
 * - تعديل الاسم الرسمي والمدينة (P-02) والحد الأقصى للطلاب (P-01 / S01)
 * - مقارنة قبل/بعد وتأكيد الحفظ + استعادة القيمة الافتراضية (150)
 * - سجل تغييرات الإعدادات العامة أسفل البطاقات
 */
import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  GraduationCap,
  History,
  Info,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Save,
  Server,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { universitiesApi } from '../../api/client';
import { formatTimeAr } from './dashboard/SectionStateWrapper';
import { UniversityBrandingPanel } from './UniversityBrandingPanel';

type DetailPayload = Awaited<ReturnType<typeof universitiesApi.getUniversityAdminDetail>>;

interface UniversityGeneralSettingsTabProps {
  detail: DetailPayload;
  onUpdated: () => Promise<void>;
  onOpenFullHistory: () => void;
}

export const UniversityGeneralSettingsTab: React.FC<UniversityGeneralSettingsTabProps> = ({
  detail,
  onUpdated,
  onOpenFullHistory,
}) => {
  const u = detail.university;
  const isArchived = u.status === 'archived';

  // Form states
  const [name, setName] = useState(u.name);
  const [city, setCity] = useState(u.city);
  const [quotaInput, setQuotaInput] = useState<string>(String(u.student_quota));
  const [quotaReason, setQuotaReason] = useState('');

  // Dialogs & saving states
  const [subSection, setSubSection] = useState<'general' | 'branding'>('branding');
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [restoreReason, setRestoreReason] = useState('استعادة القيمة الافتراضية المعتمدة (150)');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [staleWarning, setStaleWarning] = useState(false);

  // Sync form when detail refreshes
  useEffect(() => {
    setName(u.name);
    setCity(u.city);
    setQuotaInput(String(u.student_quota));
    setQuotaReason('');
    setStaleWarning(false);
  }, [u.name, u.city, u.student_quota, u.updated_at]);

  const parsedQuota = Number(quotaInput);
  const quotaValid = Number.isInteger(parsedQuota) && parsedQuota >= 1;
  const nameChanged = name.trim() !== u.name;
  const cityChanged = city.trim() !== u.city;
  const quotaChanged = quotaValid && parsedQuota !== u.student_quota;

  const pendingChangesCount =
    (nameChanged ? 1 : 0) + (cityChanged ? 1 : 0) + (quotaChanged ? 1 : 0);

  const belowActiveStudents =
    quotaValid && parsedQuota < u.current_students_count;
  const exceedsCentralMax =
    quotaValid &&
    u.central_max_quota !== null &&
    parsedQuota > u.central_max_quota;

  const handleOpenSaveConfirm = () => {
    setSaveError(null);
    if (!name.trim()) {
      toast.error('الاسم الرسمي للجامعة إلزامي.');
      return;
    }
    if (!city.trim()) {
      toast.error('المدينة إلزامية.');
      return;
    }
    if (!quotaValid) {
      toast.error('يرجى إدخال قيمة صحيحة موجبة للحد الأقصى للطلاب.');
      return;
    }
    if (exceedsCentralMax) {
      toast.error(`لا يمكن تجاوز الحد الأعلى المركزي (${u.central_max_quota} طالباً).`);
      return;
    }
    if (quotaChanged && !quotaReason.trim()) {
      toast.error('يرجى إدخال سبب تعديل الحد الأقصى للطلاب.');
      return;
    }
    if (pendingChangesCount === 0) {
      toast.info('لم تطرأ أي تغييرات للحفظ.');
      return;
    }
    setConfirmSaveOpen(true);
  };

  const handleConfirmSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await universitiesApi.updateGeneralSettings(u.id, {
        name: name.trim(),
        city: city.trim(),
        student_quota: parsedQuota,
        quota_reason: quotaReason.trim(),
        expected_updated_at: u.updated_at,
      });

      if (!res.ok) {
        if (res.stale_data) setStaleWarning(true);
        setSaveError(res.errors?.[0] || 'تعذر حفظ التغييرات.');
        return;
      }

      toast.success(res.message || 'تم حفظ الإعدادات العامة بنجاح.');
      if (res.warnings && res.warnings.length > 0) {
        res.warnings.forEach((w) => toast.warning(w));
      }
      setConfirmSaveOpen(false);
      await onUpdated();
    } catch (err: any) {
      if (err?.data?.stale_data) setStaleWarning(true);
      const msg = err?.data?.errors?.[0] || err?.data?.error || err?.message || 'حدث خطأ أثناء الحفظ.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRestore = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await universitiesApi.restoreDefaultQuota(u.id, {
        reason: restoreReason.trim() || 'استعادة القيمة الافتراضية المعتمدة (150)',
        expected_updated_at: u.updated_at,
      });

      if (!res.ok) {
        if (res.stale_data) setStaleWarning(true);
        toast.error(res.errors?.[0] || 'تعذر استعادة القيمة الافتراضية.');
        return;
      }

      toast.success(res.message || 'تمت استعادة القيمة الافتراضية (150).');
      if (res.warnings && res.warnings.length > 0) {
        res.warnings.forEach((w) => toast.warning(w));
      }
      setConfirmRestoreOpen(false);
      await onUpdated();
    } catch (err: any) {
      if (err?.data?.stale_data) setStaleWarning(true);
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر استعادة القيمة الافتراضية.');
    } finally {
      setSaving(false);
    }
  };

  const quotaPct = u.quota_usage_percent;
  const capacityStatus =
    u.student_quota <= 0
      ? { label: 'غير محدد', cls: 'text-muted-foreground border-border' }
      : u.current_students_count > u.student_quota
      ? { label: 'متجاوز للحد (يُمنع التسجيل الجديد)', cls: 'text-rose-500 border-rose-500/30 bg-rose-500/10' }
      : u.current_students_count === u.student_quota
      ? { label: 'ممتلئ (100%)', cls: 'text-amber-500 border-amber-500/30 bg-amber-500/10' }
      : (quotaPct ?? 0) >= 85
      ? { label: 'قريب من الامتلاء', cls: 'text-amber-500 border-amber-500/30 bg-amber-500/10' }
      : { label: 'متاح للتسجيل', cls: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10' };

  return (
    <div className="w-full space-y-5">
      {/* شريط التبديل الأفقي بين الهوية البصرية والإعدادات العامة */}
      <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-full flex items-center gap-1.5 p-1.5 bg-card border border-border/80 rounded-2xl min-w-max">
          <button
            type="button"
            onClick={() => setSubSection('branding')}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors',
              subSection === 'branding'
                ? 'bg-[#1e3a8a] text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            )}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>الهوية البصرية للجامعة (S02)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubSection('general')}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors',
              subSection === 'general'
                ? 'bg-[#1e3a8a] text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            )}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>المعلومات العامة والسعة (S01)</span>
          </button>
        </div>
      </div>

      {subSection === 'branding' ? (
        <UniversityBrandingPanel
          universityId={u.id}
          initialBranding={detail.branding}
          disabled={isArchived}
          onUpdated={onUpdated}
        />
      ) : (
        <>
      {/* Section Header + Save & Restore Actions (matching uploaded design) */}
      <Card className="p-4 border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-foreground">إعدادات الجامعة — الإعدادات العامة</h2>
            <p className="text-xs text-muted-foreground">
              إدارة البيانات المؤسسية المعتمدة والسعة الطلابية للجامعة مع توضيح مصدر كل قيمة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isArchived || u.student_quota === 150 || saving}
            onClick={() => setConfirmRestoreOpen(true)}
            className="gap-1.5 text-xs h-9"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة القيمة الافتراضية (150)</span>
          </Button>
          <Button
            size="sm"
            disabled={isArchived || pendingChangesCount === 0 || saving}
            onClick={handleOpenSaveConfirm}
            className="gap-1.5 text-xs h-9 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ التغييرات ({pendingChangesCount})</span>
          </Button>
        </div>
      </Card>

      {/* Stale Data Banner */}
      {staleWarning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs flex items-center justify-between gap-2">
          <span className="text-amber-600 dark:text-amber-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            تغيرت بيانات الجامعة في قاعدة البيانات منذ تحميلها؛ يرجى تحديث البيانات قبل الحفظ.
          </span>
          <Button variant="outline" size="sm" onClick={onUpdated} className="h-7 text-xs">
            تحديث الآن
          </Button>
        </div>
      )}

      {/* Cards Grid (matching uploaded screenshot card grid) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
        {/* Card 1: الإعدادات المؤسسية العامة (P-02) */}
        <Card className="p-4 border-border/80 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-foreground">الإعدادات العامة</h3>
                  <span className="text-[10px] text-muted-foreground">البيانات الأساسية للجامعة (P-02)</span>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px]',
                  isArchived
                    ? 'text-slate-400 border-slate-500/30'
                    : 'text-blue-600 dark:text-blue-400 border-blue-500/30 bg-blue-500/10'
                )}
              >
                {isArchived ? 'Locked (مؤرشفة)' : 'Customized'}
              </Badge>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground block">الاسم الرسمي</label>
                <Input
                  value={name}
                  disabled={isArchived}
                  onChange={(e) => setName(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground block">المدينة</label>
                <Input
                  value={city}
                  disabled={isArchived}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-border/40 text-[11px]">
                <span className="text-muted-foreground inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> المعرف الداخلي:
                </span>
                <div className="flex items-center gap-1.5">
                  <code className="font-mono font-bold text-foreground" dir="ltr">{u.code}</code>
                  <Badge variant="secondary" className="text-[9px]">Locked</Badge>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Card 2: إدارة الحد الأقصى للطلاب (VCTPL-UX-PA-002-S01 Section 7) */}
        <Card className="p-4 border-border/80 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-foreground">السعة والحد الأقصى للطلاب</h3>
                  <span className="text-[10px] text-muted-foreground">الافتراضي: 150 طالباً (P-01)</span>
                </div>
              </div>
              <Badge
                variant="outline"
                className={cn(
                  'text-[10px]',
                  u.quota_source === 'default'
                    ? 'text-sky-600 dark:text-sky-400 border-sky-500/30 bg-sky-500/10'
                    : 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                )}
              >
                {u.quota_source === 'default' ? 'Default' : 'Customized'}
              </Badge>
            </div>

            {/* Capacity Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center bg-muted/30 p-2.5 rounded-xl border border-border/50">
              <div>
                <span className="text-[10px] text-muted-foreground block">الحد الحالي</span>
                <span className="text-sm font-extrabold font-mono text-foreground">{u.student_quota}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">النشطون</span>
                <span className="text-sm font-extrabold font-mono text-emerald-500">{u.current_students_count}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground block">المتبقية</span>
                <span className="text-sm font-extrabold font-mono text-blue-500">{u.remaining_quota}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">استخدام السعة:</span>
                <Badge variant="outline" className={cn('text-[9px]', capacityStatus.cls)}>
                  {capacityStatus.label} {quotaPct !== null ? `(${quotaPct}%)` : ''}
                </Badge>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    (quotaPct ?? 0) >= 100 ? 'bg-rose-500' : (quotaPct ?? 0) >= 85 ? 'bg-amber-500' : 'bg-emerald-500'
                  )}
                  style={{ width: `${Math.min(100, quotaPct ?? 0)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground block">تعديل الحد الأقصى</label>
                <Input
                  type="number"
                  min={1}
                  disabled={isArchived}
                  value={quotaInput}
                  onChange={(e) => setQuotaInput(e.target.value)}
                  className="h-8 text-xs font-mono"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-muted-foreground block">
                  سبب التعديل {quotaChanged && <span className="text-destructive">*</span>}
                </label>
                <Input
                  disabled={isArchived || !quotaChanged}
                  value={quotaReason}
                  onChange={(e) => setQuotaReason(e.target.value)}
                  placeholder={quotaChanged ? 'إلزامي عند تغيير الحد' : '—'}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            {belowActiveStudents && (
              <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-600 dark:text-amber-400">
                تحذير: الحد الجديد ({parsedQuota}) أقل من النشطين ({u.current_students_count}) — لن يُحذف أحد، وسيُمنع التسجيل الجديد.
              </div>
            )}
            {exceedsCentralMax && (
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-500">
                تجاوز السقف المركزي المعتمد ({u.central_max_quota}).
              </div>
            )}
          </div>
        </Card>

        {/* Card 3: السياسات المركزية الموروثة (Central / Inherited) */}
        <Card className="p-4 border-border/80 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Shield className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-foreground">السياسات المركزية الموروثة</h3>
                  <span className="text-[10px] text-muted-foreground">تُدار مركزياً ولا تُعدل من هنا</span>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px] text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10">
                Central / Inherited
              </Badge>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50 flex justify-between gap-2">
                <span className="text-muted-foreground">تخصيص الموارد:</span>
                <span className="font-semibold text-foreground">ديناميكي (بدون حصص ثابتة)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50 flex justify-between gap-2">
                <span className="text-muted-foreground">احتساب السعة:</span>
                <span className="font-semibold text-foreground">الطلاب النشطون فقط</span>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50 flex justify-between gap-2">
                <span className="text-muted-foreground">السقف المركزي للطلاب:</span>
                <span className="font-semibold text-foreground font-mono">
                  {u.central_max_quota !== null ? u.central_max_quota : 'غير محدد مركزياً بعد'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-muted/30 border border-border/50 flex justify-between gap-2">
                <span className="text-muted-foreground">آخر تعديل على الحد:</span>
                <span className="font-mono text-[11px]" dir="ltr">{formatTimeAr(u.quota_last_changed_at)}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Card 4: ملخص الهوية البصرية وصورة الجامعة (مشتركة بين مدير المنصة ومسؤول الجامعة) */}
        <Card className="p-4 border-border/80 space-y-3">
          <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground">الهوية البصرية للجامعة</h3>
                <span className="text-[10px] text-muted-foreground">صورة الجامعة والهوية (S02)</span>
              </div>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {detail.branding?.source === 'customized' ? 'Customized' : 'Default'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            يمكن <strong>لمدير المنصة ومسؤول الجامعة</strong> تخصيص صورة الجامعة، شعار الهوية، الألوان، وصورة الغلاف من قسم الهوية البصرية أدناه.
          </p>
        </Card>

        {/* Card 5: الإشعارات والوصول والأمن (خارج نطاق S01 — قيد التحليل) */}
        <Card className="p-4 border-border/80 space-y-3 opacity-85">
          <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground">الإشعارات والوصول والأمن</h3>
                <span className="text-[10px] text-muted-foreground">تفضيلات الإشعارات وضوابط الوصول</span>
              </div>
            </div>
            <Badge variant="secondary" className="text-[10px]">بانتظار الاعتماد</Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            غير مفعّلة للتعديل ضمن هذه المرحلة؛ تخضع لتحليل واعتماد مستقل خارج نطاق VCTPL-UX-PA-002-S01.
          </p>
        </Card>

        {/* Card 6: الإعدادات الأكاديمية والتشغيلية (خارج نطاق S01 — قيد التحليل) */}
        <Card className="p-4 border-border/80 space-y-3 opacity-85">
          <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                <Server className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-foreground">الإعدادات الأكاديمية والتشغيلية</h3>
                <span className="text-[10px] text-muted-foreground">تنظيم المقررات وجلسات المختبرات</span>
              </div>
            </div>
            <Badge variant="secondary" className="text-[10px]">بانتظار الاعتماد</Badge>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            غير مفعّلة للتعديل ضمن هذه المرحلة؛ تخضع لتحليل واعتماد مستقل خارج نطاق VCTPL-UX-PA-002-S01.
          </p>
        </Card>
      </div>

      {/* General Settings Change Log Table (matching bottom of uploaded design) */}
      <Card className="p-4 border-border/80 space-y-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>سجل تغييرات الإعدادات العامة</span>
          </h3>
          <button
            onClick={onOpenFullHistory}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            عرض السجل الكامل ←
          </button>
        </div>

        {detail.general_settings_history.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            لا توجد تغييرات مسجلة على الإعدادات العامة أو السعة حتى الآن.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-muted/40 text-muted-foreground border-b border-border/60">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">نوع التغيير</th>
                  <th className="py-2.5 px-3 font-semibold">الإعداد</th>
                  <th className="py-2.5 px-3 font-semibold">القيمة السابقة</th>
                  <th className="py-2.5 px-3 font-semibold">القيمة الجديدة</th>
                  <th className="py-2.5 px-3 font-semibold">منفذ التغيير</th>
                  <th className="py-2.5 px-3 font-semibold">التاريخ والوقت</th>
                  <th className="py-2.5 px-3 font-semibold">السبب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {detail.general_settings_history.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/20">
                    <td className="py-2.5 px-3">
                      <Badge variant="outline" className="text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30">
                        {row.change_type}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-foreground">{row.setting_name}</td>
                    <td className="py-2.5 px-3 font-mono text-muted-foreground">{row.old_value}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-foreground">{row.new_value}</td>
                    <td className="py-2.5 px-3 font-mono">{row.actor}</td>
                    <td className="py-2.5 px-3 font-mono text-muted-foreground" dir="ltr">{formatTimeAr(row.created_at)}</td>
                    <td className="py-2.5 px-3 text-muted-foreground">{row.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
        </>
      )}

      {/* Dialog: Confirm Save Changes (Before/After Comparison) */}
      <Dialog open={confirmSaveOpen} onOpenChange={setConfirmSaveOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>تأكيد حفظ التغييرات على الإعدادات العامة</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">راجع المقارنة التالية قبل اعتماد التعديل وتسجيله في سجل التدقيق:</p>

            <div className="rounded-xl border border-border/70 divide-y divide-border/50">
              {nameChanged && (
                <div className="p-3 flex justify-between gap-2">
                  <span className="font-semibold">الاسم الرسمي</span>
                  <span><del className="text-muted-foreground ml-2">{u.name}</del> ← <strong className="text-foreground">{name}</strong></span>
                </div>
              )}
              {cityChanged && (
                <div className="p-3 flex justify-between gap-2">
                  <span className="font-semibold">المدينة</span>
                  <span><del className="text-muted-foreground ml-2">{u.city}</del> ← <strong className="text-foreground">{city}</strong></span>
                </div>
              )}
              {quotaChanged && (
                <div className="p-3 space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">الحد الأقصى للطلاب</span>
                    <span className="font-mono"><del className="text-muted-foreground ml-2">{u.student_quota}</del> ← <strong className="text-foreground">{parsedQuota}</strong></span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">السبب: {quotaReason}</p>
                </div>
              )}
            </div>

            {belowActiveStudents && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
                <strong>تنبيه سعة:</strong> الحد الجديد ({parsedQuota}) أقل من الطلاب النشطين الحاليين ({u.current_students_count}). لن يتم حذف أي طالب حالي، لكن سيُمنع تسجيل طلاب جدد حتى يصبح العدد ضمن الحد.
              </div>
            )}

            {saveError && (
              <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive">
                {saveError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setConfirmSaveOpen(false)} disabled={saving}>إلغاء</Button>
              <Button onClick={handleConfirmSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
                {saving && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد الحفظ
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Confirm Restore Default Quota (150) */}
      <Dialog open={confirmRestoreOpen} onOpenChange={setConfirmRestoreOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>استعادة القيمة الافتراضية للحد الأقصى للطلاب</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl border border-border/70 bg-muted/30 flex justify-between items-center">
              <span>تغيير الحد الأقصى:</span>
              <span className="font-mono"><del className="text-muted-foreground ml-2">{u.student_quota}</del> ← <strong className="text-blue-600 dark:text-blue-400">150 طالباً</strong></span>
            </div>
            {u.current_students_count > 150 && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
                <strong>تنبيه:</strong> عدد الطلاب النشطين الحاليين ({u.current_students_count}) أكبر من 150؛ سيُمنع تسجيل طلاب جدد دون حذف الطلاب الحاليين.
              </div>
            )}
            <div className="space-y-1">
              <label className="font-medium block">سبب الاستعادة</label>
              <Input value={restoreReason} onChange={(e) => setRestoreReason(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setConfirmRestoreOpen(false)} disabled={saving}>إلغاء</Button>
              <Button onClick={handleConfirmRestore} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
                {saving && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد الاستعادة إلى 150
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
