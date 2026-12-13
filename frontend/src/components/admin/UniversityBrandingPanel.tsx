import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { UniversityBrandingPayload, universitiesApi } from '../../api/client';
import { formatTimeAr } from './dashboard/SectionStateWrapper';

interface UniversityBrandingPanelProps {
  universityId?: string | null;
  initialBranding?: UniversityBrandingPayload | null;
  disabled?: boolean;
  onUpdated?: () => Promise<void> | void;
}

const ACTION_LABELS: Record<string, string> = {
  UNIVERSITY_PROFILE_IMAGE_UPDATED: 'تحديث صورة الجامعة المؤسسية',
  UNIVERSITY_PROFILE_IMAGE_REMOVED: 'إزالة صورة الجامعة المؤسسية',
  UNIVERSITY_BRANDING_DRAFT_SAVED: 'حفظ مسودة الهوية البصرية',
  UNIVERSITY_BRANDING_PUBLISHED: 'نشر الهوية البصرية',
  UNIVERSITY_BRANDING_RESTORED: 'استعادة الهوية الافتراضية',
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  default: {
    label: 'افتراضي',
    cls: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/30',
  },
  draft: {
    label: 'مسودة غير منشورة',
    cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  published: {
    label: 'منشورة ومفعّلة',
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
};

export const UniversityBrandingPanel: React.FC<UniversityBrandingPanelProps> = ({
  universityId,
  initialBranding,
  disabled = false,
  onUpdated,
}) => {
  const [branding, setBranding] = useState<UniversityBrandingPayload | null>(initialBranding || null);
  const [loading, setLoading] = useState(!initialBranding);
  const [busy, setBusy] = useState(false);

  // Draft form state
  const [primaryColor, setPrimaryColor] = useState('#1e3a8a');
  const [secondaryColor, setSecondaryColor] = useState('#d4af37');
  const [accentColor, setAccentColor] = useState('#f8fafc');
  const [brandLogoFile, setBrandLogoFile] = useState<File | null>(null);
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [removeBrandLogo, setRemoveBrandLogo] = useState(false);
  const [removeCoverImage, setRemoveCoverImage] = useState(false);
  const [previewDark, setPreviewDark] = useState(false);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreReason, setRestoreReason] = useState('');

  const syncFromPayload = (b: UniversityBrandingPayload) => {
    setBranding(b);
    const active = b.status === 'draft' ? b.draft : b.published;
    setPrimaryColor(active.primary_color || '#1e3a8a');
    setSecondaryColor(active.secondary_color || '#d4af37');
    setAccentColor(active.accent_color || '#f8fafc');
    setBrandLogoFile(null);
    setCoverImageFile(null);
    setRemoveBrandLogo(false);
    setRemoveCoverImage(false);
  };

  const fetchBranding = async () => {
    setLoading(true);
    try {
      const res = await universitiesApi.getBranding(universityId);
      if (res.branding) syncFromPayload(res.branding);
    } catch (e: any) {
      toast.error(e?.message || 'تعذر تحميل بيانات الهوية البصرية');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialBranding) {
      syncFromPayload(initialBranding);
    } else {
      fetchBranding();
    }
  }, [universityId, initialBranding]);

  const handleProfileImageUpload = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await universitiesApi.updateProfileImage(universityId, fd);
      if (res.branding) syncFromPayload(res.branding);
      toast.success(res.message || 'تم تحديث صورة الجامعة المؤسسية');
      await onUpdated?.();
    } catch (e: any) {
      toast.error(e?.message || 'فشل رفع صورة الجامعة');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveProfileImage = async () => {
    setBusy(true);
    try {
      const res = await universitiesApi.removeProfileImage(universityId);
      if (res.branding) syncFromPayload(res.branding);
      toast.success(res.message || 'تمت إزالة صورة الجامعة');
      await onUpdated?.();
    } catch (e: any) {
      toast.error(e?.message || 'تعذر إزالة صورة الجامعة');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!branding) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('primary_color', primaryColor);
      fd.append('secondary_color', secondaryColor);
      fd.append('accent_color', accentColor);
      fd.append('expected_updated_at', branding.updated_at);
      if (brandLogoFile) fd.append('brand_logo', brandLogoFile);
      if (coverImageFile) fd.append('cover_image', coverImageFile);
      if (removeBrandLogo) fd.append('remove_brand_logo', 'true');
      if (removeCoverImage) fd.append('remove_cover_image', 'true');

      const res = await universitiesApi.saveBrandingDraft(universityId, fd);
      if (res.branding) syncFromPayload(res.branding);
      toast.success(res.message || 'تم حفظ مسودة الهوية البصرية');
      await onUpdated?.();
    } catch (e: any) {
      toast.error(e?.message || 'فشل حفظ المسودة');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    if (!branding) return;
    setBusy(true);
    try {
      const res = await universitiesApi.publishBranding(universityId, branding.updated_at);
      if (res.branding) syncFromPayload(res.branding);
      toast.success(res.message || 'تم نشر الهوية البصرية بنجاح');
      await onUpdated?.();
    } catch (e: any) {
      toast.error(e?.message || 'فشل نشر الهوية البصرية');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreDefault = async () => {
    if (!branding) return;
    setBusy(true);
    try {
      const res = await universitiesApi.restoreDefaultBranding(
        universityId,
        restoreReason,
        branding.updated_at
      );
      if (res.branding) syncFromPayload(res.branding);
      toast.success(res.message || 'تمت استعادة الهوية الافتراضية');
      setRestoreOpen(false);
      setRestoreReason('');
      await onUpdated?.();
    } catch (e: any) {
      toast.error(e?.message || 'فشل استعادة الهوية الافتراضية');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !branding) {
    return (
      <Card className="w-full p-6 border-border/80 text-xs text-muted-foreground">
        جارٍ تحميل بيانات الهوية البصرية وصورة الجامعة...
      </Card>
    );
  }

  const activeData = branding.status === 'draft' ? branding.draft : branding.published;
  const previewBrandLogoUrl = brandLogoFile
    ? URL.createObjectURL(brandLogoFile)
    : removeBrandLogo
      ? null
      : activeData.brand_logo_url;
  const previewCoverUrl = coverImageFile
    ? URL.createObjectURL(coverImageFile)
    : removeCoverImage
      ? null
      : activeData.cover_image_url;
  const badgeInfo = STATUS_BADGE[branding.status] || STATUS_BADGE.default;

  const renderPortalPreview = (large = false) => (
    <div
      className={`w-full rounded-2xl border overflow-hidden transition-colors shadow-sm ${
        previewDark
          ? 'bg-slate-950 text-slate-100 border-slate-800'
          : 'text-slate-900 border-slate-200'
      }`}
      style={!previewDark ? { backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#f8fafc' } : undefined}
    >
      {/* شريط التنقل المحاكى */}
      <div
        className={`px-4 py-2.5 flex items-center justify-between gap-2 border-b ${
          previewDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {previewBrandLogoUrl ? (
            <img
              src={previewBrandLogoUrl}
              alt="Brand Logo Preview"
              className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 border border-slate-200 shrink-0"
            />
          ) : (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[11px] text-white shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              {branding.university_code.slice(0, 3)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-extrabold leading-tight truncate">{branding.university_name}</p>
            <p className="text-[10px] opacity-65 font-mono truncate">{branding.university_code}</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] font-medium opacity-80 whitespace-nowrap">
          <span>الرئيسية</span>
          <span>البرامج الأكاديمية</span>
          <span>المختبرات السحابية</span>
          <span>عن الجامعة</span>
        </div>

        <span
          className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white shadow-sm whitespace-nowrap shrink-0"
          style={{ backgroundColor: primaryColor }}
        >
          تسجيل الدخول
        </span>
      </div>

      {/* بانر الغلاف الرئيسي */}
      <div
        className={`relative flex items-center px-6 sm:px-8 bg-cover bg-center ${
          large ? 'min-h-[340px]' : 'min-h-[210px] sm:min-h-[235px]'
        }`}
        style={{
          backgroundColor: secondaryColor,
          backgroundImage: previewCoverUrl
            ? `url(${previewCoverUrl})`
            : `linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%)`,
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-l from-slate-950/75 via-slate-950/50 to-slate-950/30" />
        <div className="relative z-10 max-w-lg space-y-3" style={{ color: '#ffffff' }}>
          <h4 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug" style={{ color: '#ffffff' }}>
            {branding.university_name}
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.92)' }}>
            معاً نصنع مستقبلاً أفضل في التدريب العملي والأمن السيبراني
          </p>
          <div className="pt-1">
            <span
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow"
              style={{ backgroundColor: primaryColor }}
            >
              <span>استكشف المزيد</span>
              <span>←</span>
            </span>
          </div>
        </div>
      </div>

      {/* شريط المزايا السفلي المحاكى */}
      <div
        className={`grid grid-cols-3 divide-x divide-x-reverse border-t ${
          previewDark
            ? 'divide-slate-800 border-slate-800 bg-slate-900/50'
            : 'divide-slate-200 border-slate-200 bg-slate-50/80'
        }`}
      >
        {[
          { icon: Award, title: 'برامج أكاديمية متميزة' },
          { icon: Layers, title: 'بيئة تطبيقية متطورة' },
          { icon: BookOpen, title: 'بحث علمي وريادة' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="p-3 sm:p-4 flex flex-col items-center text-center gap-1.5">
              <Icon className="w-5 h-5" style={{ color: primaryColor }} />
              <span className="text-[11px] font-semibold">{item.title}</span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="w-full space-y-4">
      {/* الشبكة الرئيسية غير المتماثلة: 5 أعمدة للضوابط (يمين) + 7 أعمدة للمعاينة (يسار) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* العمود الأيمن: الشعار والهوية الأساسية + الألوان الرئيسية */}
        <div className="xl:col-span-5 space-y-4">
          {/* بطاقة الشعار والهوية الأساسية */}
          <Card className="p-4 sm:p-5 border-border/80 rounded-2xl space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">الشعار والهوية الأساسية</h3>
              </div>
              <Badge variant="outline" className={`text-[10px] ${badgeInfo.cls}`}>
                {badgeInfo.label}
              </Badge>
            </div>

            {/* 1. شعار الجامعة (Brand Logo) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 rounded-xl bg-muted/25 border border-border/60">
              <div className="space-y-1.5 flex-1">
                <div className="text-xs font-bold text-foreground">
                  شعار الجامعة <span className="text-rose-500">*</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  الأبعاد الموصى بها 200×200 بكسل (PNG / JPG / WebP — حد 2MB)
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={disabled || busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setBrandLogoFile(f);
                        if (f) setRemoveBrandLogo(false);
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs rounded-lg text-foreground border-border hover:bg-muted" asChild>
                      <span>
                        <Upload className="w-3.5 h-3.5" />
                        <span>تغيير الشعار</span>
                      </span>
                    </Button>
                  </label>
                  {previewBrandLogoUrl && !disabled && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setBrandLogoFile(null);
                        setRemoveBrandLogo(true);
                      }}
                      className="h-8 text-xs text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="w-24 h-24 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shrink-0 self-start sm:self-center">
                {previewBrandLogoUrl ? (
                  <img src={previewBrandLogoUrl} alt="Brand Logo" className="w-full h-full object-contain p-1.5" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                )}
              </div>
            </div>

            {/* 2. صورة الغلاف الرئيسية */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 rounded-xl bg-muted/25 border border-border/60">
              <div className="space-y-1.5 flex-1">
                <div className="text-xs font-bold text-foreground">صورة الغلاف الرئيسية</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  الأبعاد الموصى بها 1920×600 بكسل (PNG / JPG / WebP — حد 5MB)
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="inline-flex">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={disabled || busy}
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setCoverImageFile(f);
                        if (f) setRemoveCoverImage(false);
                      }}
                    />
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs rounded-lg text-foreground border-border hover:bg-muted" asChild>
                      <span>
                        <Upload className="w-3.5 h-3.5" />
                        <span>تغيير الصورة</span>
                      </span>
                    </Button>
                  </label>
                  {previewCoverUrl && !disabled && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCoverImageFile(null);
                        setRemoveCoverImage(true);
                      }}
                      className="h-8 text-xs text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="w-28 h-20 rounded-xl border border-border bg-background flex items-center justify-center overflow-hidden shrink-0 self-start sm:self-center">
                {previewCoverUrl ? (
                  <img src={previewCoverUrl} alt="Cover" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-7 h-7 text-muted-foreground/40" />
                )}
              </div>
            </div>
          </Card>

          {/* بطاقة الألوان الرئيسية */}
          <Card className="p-5 sm:p-6 border-border/80 rounded-2xl space-y-4">
            <div className="flex items-center gap-2 border-b border-border/60 pb-3">
              <Palette className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-foreground">الألوان الرئيسية</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'اللون الأساسي', val: primaryColor, set: setPrimaryColor },
                { label: 'اللون الثانوي', val: secondaryColor, set: setSecondaryColor },
                { label: 'لون الخلفية', val: accentColor, set: setAccentColor },
              ].map((c) => (
                <div key={c.label} className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-foreground block">{c.label}</label>
                  <div className="flex items-center gap-2 p-1.5 rounded-xl border border-border bg-background">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(c.val) ? c.val : '#1e3a8a'}
                      disabled={disabled || busy}
                      onChange={(e) => c.set(e.target.value)}
                      className="w-7 h-7 rounded-lg border border-border/60 cursor-pointer bg-transparent p-0 shrink-0"
                    />
                    <Input
                      value={c.val}
                      disabled={disabled || busy}
                      onChange={(e) => c.set(e.target.value)}
                      placeholder="#1e3a8a"
                      className="h-7 border-0 shadow-none px-1 text-xs font-mono focus-visible:ring-0"
                      dir="ltr"
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* العمود الأيسر: معاينة الهوية البصرية (7 أعمدة) */}
        <div className="xl:col-span-7">
          <Card className="p-5 sm:p-6 border-border/80 rounded-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">معاينة الهوية البصرية</h3>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewDark((p) => !p)}
                className="h-8 px-2.5 text-xs gap-1.5 rounded-lg text-foreground border-border hover:bg-muted"
              >
                {previewDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{previewDark ? 'معاينة فاتحة' : 'معاينة داكنة'}</span>
              </Button>
            </div>

            {renderPortalPreview(false)}
          </Card>
        </div>
      </div>

      {/* شريط الإجراءات السفلي (مطابق لتصميم الأزرار السفلي) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          {!disabled && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={handleSaveDraft}
                className="h-10 px-5 gap-2 text-xs font-bold rounded-xl bg-[#1e3a8a] hover:bg-[#1e3a8a]/90 text-white"
              >
                <Save className="w-4 h-4" />
                <span>حفظ التغييرات</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busy || branding.status === 'default'}
                onClick={handlePublish}
                className="h-10 px-4 gap-2 text-xs font-bold rounded-xl"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>نشر وتفعيل الهوية</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => setRestoreOpen(true)}
                className="h-10 px-4 gap-2 text-xs font-semibold rounded-xl"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة تعيين</span>
              </Button>
            </>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setFullPreviewOpen(true)}
          className="h-9 gap-1.5 text-xs font-semibold text-primary"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>معاينة في نافذة جديدة</span>
        </Button>
      </div>

      {/* قسم صورة الجامعة المؤسسية وسجل التغييرات */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
        <Card className="lg:col-span-5 p-5 border-border/80 rounded-2xl space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div>
              <h4 className="text-xs font-bold text-foreground">صورة الجامعة المؤسسية (Profile Image)</h4>
              <p className="text-[11px] text-muted-foreground">
                تظهر في بطاقة الجامعة وقائمة الجامعات (منفصلة عن شعار الهوية).
              </p>
            </div>
            <Badge variant="outline" className="text-[10px]">
              {branding.profile_image_url ? 'مخصصة' : 'افتراضي'}
            </Badge>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl border border-border bg-muted/30 flex items-center justify-center overflow-hidden shrink-0">
              {branding.profile_image_url ? (
                <img
                  src={branding.profile_image_url}
                  alt={branding.university_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-6 h-6 text-muted-foreground/50" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={disabled || busy}
                  onChange={(e) => handleProfileImageUpload(e.target.files?.[0])}
                />
                <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs rounded-lg" asChild>
                  <span>
                    <Upload className="w-3.5 h-3.5" />
                    <span>تغيير صورة الجامعة</span>
                  </span>
                </Button>
              </label>
              {branding.profile_image_url && !disabled && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={handleRemoveProfileImage}
                  className="h-8 text-xs text-rose-600"
                >
                  إزالة
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-7 p-5 border-border/80 rounded-2xl space-y-3">
          <h4 className="text-xs font-bold text-foreground border-b border-border/60 pb-2.5">
            سجل تغييرات الصور والهوية البصرية
          </h4>
          {branding.history.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              لا توجد تغييرات مسجلة على الصور أو الهوية البصرية حتى الآن.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right text-[11px]">العملية</TableHead>
                    <TableHead className="text-right text-[11px]">المنفّذ</TableHead>
                    <TableHead className="text-right text-[11px]">التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {branding.history.slice(0, 5).map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="text-xs font-medium">
                        {ACTION_LABELS[h.action] || h.action}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground font-mono">{h.actor}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatTimeAr(h.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* حوار المعاينة الكاملة في نافذة مستقلة */}
      <Dialog open={fullPreviewOpen} onOpenChange={setFullPreviewOpen}>
        <DialogContent className="max-w-5xl w-[95vw]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center justify-between">
              <span>معاينة الهوية البصرية للجامعة — شاشة كاملة</span>
            </DialogTitle>
          </DialogHeader>
          {renderPortalPreview(true)}
        </DialogContent>
      </Dialog>

      {/* حوار تأكيد استعادة الهوية الافتراضية */}
      <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">استعادة الهوية البصرية الافتراضية</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              سيؤدي هذا الإجراء إلى إزالة شعار الهوية وصورة الغلاف والألوان المخصصة والعودة إلى هوية المنصة الافتراضية.
            </p>
            <Input
              value={restoreReason}
              onChange={(e) => setRestoreReason(e.target.value)}
              placeholder="سبب الاستعادة (اختياري)"
              className="text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setRestoreOpen(false)}>
                إلغاء
              </Button>
              <Button variant="destructive" size="sm" disabled={busy} onClick={handleRestoreDefault}>
                تأكيد الاستعادة
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
