/**
 * AddUniversityModal — P-01: إضافة جامعة جديدة
 * ================================================
 * نموذج متعدد الخطوات لإنشاء جامعة ومسؤولها الأول.
 * الخطوات:
 *   1. بيانات الجامعة
 *   2. بيانات مسؤول الجامعة الأول
 *   3. توثيق التحقق من الممثل
 *   4. مراجعة وتأكيد
 *   5. نتيجة الإنشاء
 */
import React, { useState } from 'react';
import {
  Building2,
  User,
  ShieldCheck,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  X,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { universitiesApi } from '../../api/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface UniversityFormData {
  name: string;
  code: string;
  country: string;
  city: string;
  contact_email: string;
  contact_phone: string;
  official_domain: string;
  website: string;
  description: string;
}

interface AdminFormData {
  first_name: string;
  last_name: string;
  email: string;
}

interface VerificationFormData {
  verified: boolean;
  method: string;
  notes: string;
}

interface CreationResult {
  university_id: string;
  university_code: string;
  university_name: string;
  admin_username: string;
  admin_user_id: string;
  admin_email: string;
  default_password: string;
}

// ---------------------------------------------------------------------------
// Step indicator
// ---------------------------------------------------------------------------

const STEPS = [
  { id: 1, label: 'الجامعة', icon: Building2 },
  { id: 2, label: 'المسؤول', icon: User },
  { id: 3, label: 'التحقق', icon: ShieldCheck },
  { id: 4, label: 'المراجعة', icon: Eye },
];

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-1 mb-6" dir="rtl">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const isComplete = step.id < current;
        const isActive = step.id === current;
        return (
          <React.Fragment key={step.id}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold transition-colors',
                  isComplete && 'bg-gold-500 text-obsidian',
                  isActive && 'bg-primary text-primary-foreground ring-2 ring-primary/30',
                  !isComplete && !isActive && 'bg-muted text-muted-foreground'
                )}
              >
                {isComplete ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
              </div>
              <span className={cn(
                'text-[10px] font-medium',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}>
                {step.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div className={cn(
                'flex-1 h-px mx-1 mt-[-10px] transition-colors',
                step.id < current ? 'bg-gold-500' : 'bg-border'
              )} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

function FieldRow({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-foreground block">
        {label}
        {required && <span className="text-destructive mr-1">*</span>}
      </label>
      {children}
      {error && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 1: University Data
// ---------------------------------------------------------------------------

function Step1University({
  data,
  onChange,
  errors,
}: {
  data: UniversityFormData;
  onChange: (d: Partial<UniversityFormData>) => void;
  errors: Partial<Record<keyof UniversityFormData, string>>;
}) {
  return (
    <div className="space-y-4" dir="rtl">
      <p className="text-sm text-muted-foreground">
        أدخل البيانات الرسمية للجامعة. الحقول المميزة بـ <span className="text-destructive">*</span> إلزامية.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <FieldRow label="الاسم الرسمي للجامعة" required error={errors.name}>
            <Input
              value={data.name}
              onChange={e => onChange({ name: e.target.value })}
              placeholder="مثال: جامعة صنعاء"
              className={cn(errors.name && 'border-destructive')}
            />
          </FieldRow>
        </div>

        <FieldRow label="رمز الجامعة" required error={errors.code}>
          <Input
            value={data.code}
            onChange={e => onChange({ code: e.target.value.toUpperCase() })}
            placeholder="مثال: SANAA_UNI"
            className={cn('font-mono', errors.code && 'border-destructive')}
            dir="ltr"
          />
        </FieldRow>

        <FieldRow label="الدولة" required error={errors.country}>
          <Input
            value={data.country}
            onChange={e => onChange({ country: e.target.value })}
            placeholder="مثال: اليمن"
            className={cn(errors.country && 'border-destructive')}
          />
        </FieldRow>

        <FieldRow label="المدينة" required error={errors.city}>
          <Input
            value={data.city}
            onChange={e => onChange({ city: e.target.value })}
            placeholder="مثال: صنعاء"
            className={cn(errors.city && 'border-destructive')}
          />
        </FieldRow>

        <FieldRow label="البريد الإلكتروني الرسمي" error={errors.contact_email}>
          <Input
            type="email"
            value={data.contact_email}
            onChange={e => onChange({ contact_email: e.target.value })}
            placeholder="contact@university.edu.ye"
            dir="ltr"
            className={cn(errors.contact_email && 'border-destructive')}
          />
        </FieldRow>

        <FieldRow label="رقم هاتف التواصل" error={errors.contact_phone}>
          <Input
            value={data.contact_phone}
            onChange={e => onChange({ contact_phone: e.target.value })}
            placeholder="+967-1-234567"
            dir="ltr"
          />
        </FieldRow>

        <FieldRow label="النطاق الرسمي" error={errors.official_domain}>
          <Input
            value={data.official_domain}
            onChange={e => onChange({ official_domain: e.target.value })}
            placeholder="university.edu.ye"
            dir="ltr"
          />
        </FieldRow>

        <FieldRow label="الموقع الإلكتروني" error={errors.website}>
          <Input
            value={data.website}
            onChange={e => onChange({ website: e.target.value })}
            placeholder="https://university.edu.ye"
            dir="ltr"
            className={cn(errors.website && 'border-destructive')}
          />
        </FieldRow>

        <div className="sm:col-span-2">
          <FieldRow label="وصف مختصر" error={errors.description}>
            <textarea
              value={data.description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange({ description: e.target.value })}
              placeholder="نبذة مختصرة عن الجامعة (اختياري)"
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
            />
          </FieldRow>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: Admin Data
// ---------------------------------------------------------------------------

function Step2Admin({
  data,
  onChange,
  errors,
}: {
  data: AdminFormData;
  onChange: (d: Partial<AdminFormData>) => void;
  errors: Partial<Record<keyof AdminFormData, string>>;
}) {
  return (
    <div className="space-y-4" dir="rtl">
      <div className="p-3 bg-muted/40 rounded-lg border border-border/60 text-sm text-muted-foreground">
        <strong className="text-foreground">ملاحظة:</strong> سيُنشئ النظام تلقائياً{' '}
        <strong className="text-foreground">اسم مستخدم وكلمة مرور افتراضية</strong> لحساب مسؤول الجامعة،
        وستتمكن في الخطوة الأخيرة من نسخهما وإرسالهما له يدوياً أو عبر رسالة نصية.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FieldRow label="الاسم الأول" required error={errors.first_name}>
          <Input
            value={data.first_name}
            onChange={e => onChange({ first_name: e.target.value })}
            placeholder="أحمد"
            className={cn(errors.first_name && 'border-destructive')}
          />
        </FieldRow>

        <FieldRow label="الاسم الأخير" required error={errors.last_name}>
          <Input
            value={data.last_name}
            onChange={e => onChange({ last_name: e.target.value })}
            placeholder="محمد"
            className={cn(errors.last_name && 'border-destructive')}
          />
        </FieldRow>

        <div className="sm:col-span-2">
          <FieldRow label="البريد الإلكتروني" required error={errors.email}>
            <Input
              type="email"
              value={data.email}
              onChange={e => onChange({ email: e.target.value })}
              placeholder="admin@university.edu.ye"
              dir="ltr"
              className={cn(errors.email && 'border-destructive')}
            />
          </FieldRow>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3: Verification
// ---------------------------------------------------------------------------

function Step3Verification({
  data,
  onChange,
  errors,
}: {
  data: VerificationFormData;
  onChange: (d: Partial<VerificationFormData>) => void;
  errors: Partial<Record<keyof VerificationFormData, string>>;
}) {
  const methods = [
    'مكالمة هاتفية رسمية',
    'بريد إلكتروني رسمي من المؤسسة',
    'وثيقة رسمية موقعة',
    'اجتماع مباشر',
    'خطاب رسمي',
  ];

  return (
    <div className="space-y-5" dir="rtl">
      <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-sm">
        <p className="font-semibold text-amber-400 mb-1 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          متطلب إلزامي — BR-22
        </p>
        <p className="text-muted-foreground">
          يجب التحقق من طلب إضافة الجامعة وهوية ممثلها قبل إنشاء السجل. 
          يوثِّق النظام هذه العملية تلقائياً.
        </p>
      </div>

      <div className="flex items-center gap-3 p-3 border border-border rounded-lg">
        <input
          type="checkbox"
          id="verified"
          checked={data.verified}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange({ verified: e.target.checked })}
          className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
        />
        <label htmlFor="verified" className="text-sm cursor-pointer font-medium">
          أؤكد أنني تحققت من طلب إضافة الجامعة وهوية ممثلها
          <span className="text-destructive mr-1">*</span>
        </label>
      </div>
      {errors.verified && (
        <p className="text-xs text-destructive flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" /> {errors.verified}
        </p>
      )}

      <FieldRow label="وسيلة التحقق المستخدمة" required error={errors.method}>
        <div className="grid grid-cols-1 gap-2">
          {methods.map(m => (
            <label
              key={m}
              className={cn(
                'flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors text-sm',
                data.method === m
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-border hover:border-primary/50 text-muted-foreground'
              )}
            >
              <input
                type="radio"
                name="method"
                value={m}
                checked={data.method === m}
                onChange={() => onChange({ method: m })}
                className="accent-primary"
              />
              {m}
            </label>
          ))}
          {/* وسيلة أخرى */}
          <label className={cn(
            'flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors text-sm',
            data.method && !methods.includes(data.method)
              ? 'border-primary bg-primary/5 text-foreground'
              : 'border-border hover:border-primary/50 text-muted-foreground'
          )}>
            <input
              type="radio"
              name="method"
              checked={!!(data.method && !methods.includes(data.method))}
              onChange={() => onChange({ method: 'أخرى' })}
              className="accent-primary"
            />
            أخرى (حدّد في الملاحظات)
          </label>
        </div>
      </FieldRow>

      <FieldRow label="ملاحظات التحقق" error={errors.notes}>
        <textarea
          value={data.notes}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onChange({ notes: e.target.value })}
          placeholder="تفاصيل إضافية حول عملية التحقق (اختياري)"
          rows={2}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
        />
      </FieldRow>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4: Review
// ---------------------------------------------------------------------------

function ReviewItem({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-2 text-sm py-1 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="text-foreground font-medium text-left" dir="ltr">{value}</span>
    </div>
  );
}

function Step4Review({
  university,
  admin,
  verification,
}: {
  university: UniversityFormData;
  admin: AdminFormData;
  verification: VerificationFormData;
}) {
  return (
    <div className="space-y-4" dir="rtl">
      <p className="text-sm text-muted-foreground">
        راجع البيانات التالية قبل الإنشاء. بعد التأكيد لا يمكن التراجع عن الإنشاء.
      </p>

      <div className="rounded-xl border border-border/60 overflow-hidden">
        <div className="bg-muted/50 px-4 py-2 flex items-center gap-2 border-b border-border/60">
          <Building2 className="w-4 h-4 text-gold-400" />
          <span className="font-semibold text-sm">بيانات الجامعة</span>
        </div>
        <div className="px-4 py-3 space-y-0.5">
          <ReviewItem label="الاسم الرسمي" value={university.name} />
          <ReviewItem label="الرمز" value={university.code} />
          <ReviewItem label="الدولة" value={university.country} />
          <ReviewItem label="المدينة" value={university.city} />
          {university.contact_email && <ReviewItem label="البريد" value={university.contact_email} />}
          {university.contact_phone && <ReviewItem label="الهاتف" value={university.contact_phone} />}
          {university.official_domain && <ReviewItem label="النطاق" value={university.official_domain} />}
          {university.website && <ReviewItem label="الموقع" value={university.website} />}
          <ReviewItem label="حد الطلاب الافتراضي" value="150 طالباً" />
        </div>
      </div>

      <div className="rounded-xl border border-border/60 overflow-hidden">
        <div className="bg-muted/50 px-4 py-2 flex items-center gap-2 border-b border-border/60">
          <User className="w-4 h-4 text-gold-400" />
          <span className="font-semibold text-sm">بيانات المسؤول الأول</span>
        </div>
        <div className="px-4 py-3 space-y-0.5">
          <ReviewItem label="الاسم" value={`${admin.first_name} ${admin.last_name}`} />
          <ReviewItem label="البريد" value={admin.email} />
          <div className="text-xs text-muted-foreground pt-1">
            سيُنشأ الحساب مفعّلاً مع توليد اسم مستخدم وكلمة مرور افتراضية تلقائياً لتسليمهما يدوياً للمسؤول.
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 overflow-hidden">
        <div className="bg-muted/50 px-4 py-2 flex items-center gap-2 border-b border-border/60">
          <ShieldCheck className="w-4 h-4 text-gold-400" />
          <span className="font-semibold text-sm">توثيق التحقق</span>
        </div>
        <div className="px-4 py-3 space-y-0.5">
          <ReviewItem label="الوسيلة" value={verification.method} />
          {verification.notes && <ReviewItem label="الملاحظات" value={verification.notes} />}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 5: Result
// ---------------------------------------------------------------------------

function Step5Result({
  result,
  onClose,
}: {
  result: CreationResult;
  onClose: () => void;
}) {
  const [copiedField, setCopiedField] = useState<'username' | 'password' | 'message' | null>(null);

  const loginUrl = typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login';
  const shareMessage = [
    `مرحباً، تم إنشاء حساب مسؤول الجامعة لـ (${result.university_name}) على منصة VCTP.`,
    `رابط الدخول: ${loginUrl}`,
    `اسم المستخدم: ${result.admin_username}`,
    `كلمة المرور الافتراضية: ${result.default_password}`,
    `يرجى تسجيل الدخول وتغيير كلمة المرور بعد الدخول الأول.`,
  ].join('\n');

  const copyText = (text: string, field: 'username' | 'password' | 'message') => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success('تم النسخ إلى الحافظة.');
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-5 text-center" dir="rtl">
      <div className="flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-foreground">تم الإنشاء وتوليد بيانات الدخول</h3>
          <p className="text-sm text-muted-foreground mt-1">
            انسخ بيانات الدخول التالية وأرسلها إلى مسؤول الجامعة (رسالة نصية / يدوياً).
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 p-4 space-y-3 text-right">
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground">الجامعة</span>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">{result.university_name}</span>
            <Badge variant="outline" className="font-mono">{result.university_code}</Badge>
          </div>
        </div>

        <div className="flex justify-between items-center gap-2 text-sm pt-2 border-t border-border/40">
          <span className="text-muted-foreground shrink-0">اسم المستخدم</span>
          <div className="flex items-center gap-2">
            <code className="text-xs bg-muted rounded px-2.5 py-1.5 font-mono font-bold text-foreground" dir="ltr">
              {result.admin_username}
            </code>
            <Button
              size="icon"
              variant="outline"
              onClick={() => copyText(result.admin_username, 'username')}
              className="h-8 w-8 shrink-0"
              title="نسخ اسم المستخدم"
            >
              {copiedField === 'username' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>

        <div className="flex justify-between items-center gap-2 text-sm pt-2 border-t border-border/40">
          <span className="text-muted-foreground shrink-0">كلمة المرور الافتراضية</span>
          <div className="flex items-center gap-2">
            <code className="text-xs bg-gold-500/10 border border-gold-500/30 text-gold-400 rounded px-2.5 py-1.5 font-mono font-bold" dir="ltr">
              {result.default_password}
            </code>
            <Button
              size="icon"
              variant="outline"
              onClick={() => copyText(result.default_password, 'password')}
              className="h-8 w-8 shrink-0"
              title="نسخ كلمة المرور"
            >
              {copiedField === 'password' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-3.5 text-right space-y-2.5">
        <p className="text-xs font-semibold text-gold-400">نص جاهز للإرسال عبر رسالة نصية:</p>
        <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-sans leading-relaxed bg-background/60 p-2.5 rounded-lg border border-border/60">
          {shareMessage}
        </pre>
        <Button
          variant="outline"
          size="sm"
          onClick={() => copyText(shareMessage, 'message')}
          className="w-full gap-2 border-gold-500/40 text-gold-400 hover:bg-gold-500/10"
        >
          {copiedField === 'message' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          <span>{copiedField === 'message' ? 'تم نسخ الرسالة بالكامل' : 'نسخ الرسالة كاملة لإرسالها'}</span>
        </Button>
      </div>

      <Button onClick={onClose} className="w-full">
        إغلاق
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

interface AddUniversityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const INITIAL_UNIVERSITY: UniversityFormData = {
  name: '', code: '', country: '', city: '',
  contact_email: '', contact_phone: '', official_domain: '', website: '', description: '',
};

const INITIAL_ADMIN: AdminFormData = {
  first_name: '', last_name: '', email: '',
};

const INITIAL_VERIFICATION: VerificationFormData = {
  verified: false, method: '', notes: '',
};

export const AddUniversityModal: React.FC<AddUniversityModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState(1);
  const [university, setUniversity] = useState<UniversityFormData>(INITIAL_UNIVERSITY);
  const [admin, setAdmin] = useState<AdminFormData>(INITIAL_ADMIN);
  const [verification, setVerification] = useState<VerificationFormData>(INITIAL_VERIFICATION);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [globalErrors, setGlobalErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CreationResult | null>(null);

  const reset = () => {
    setStep(1);
    setUniversity(INITIAL_UNIVERSITY);
    setAdmin(INITIAL_ADMIN);
    setVerification(INITIAL_VERIFICATION);
    setFieldErrors({});
    setGlobalErrors([]);
    setLoading(false);
    setResult(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  // Client-side validation per step
  const validateStep = (): boolean => {
    const errors: Record<string, string> = {};
    if (step === 1) {
      if (!university.name.trim()) errors.name = 'الاسم الرسمي إلزامي.';
      if (!university.code.trim()) errors.code = 'رمز الجامعة إلزامي.';
      if (!/^[A-Za-z0-9_\-]{2,50}$/.test(university.code.trim()))
        errors.code = 'الرمز: أحرف إنجليزية وأرقام وشرطات (2-50 حرفاً).';
      if (!university.country.trim()) errors.country = 'الدولة إلزامية.';
      if (!university.city.trim()) errors.city = 'المدينة إلزامية.';
      if (university.contact_email && !/^[^@]+@[^@]+\.[^@]+$/.test(university.contact_email))
        errors.contact_email = 'تنسيق البريد غير صالح.';
      if (university.website && !university.website.startsWith('http'))
        errors.website = 'الموقع يجب أن يبدأ بـ http:// أو https://';
    } else if (step === 2) {
      if (!admin.first_name.trim()) errors.first_name = 'الاسم الأول إلزامي.';
      if (!admin.last_name.trim()) errors.last_name = 'الاسم الأخير إلزامي.';
      if (!admin.email.trim()) errors.email = 'البريد الإلكتروني إلزامي.';
      if (admin.email && !/^[^@]+@[^@]+\.[^@]+$/.test(admin.email))
        errors.email = 'تنسيق البريد غير صالح.';
    } else if (step === 3) {
      if (!verification.verified) errors.verified = 'يجب تأكيد إتمام التحقق.';
      if (!verification.method.trim()) errors.method = 'وسيلة التحقق إلزامية.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    setStep(s => s + 1);
  };

  const handleBack = () => {
    setFieldErrors({});
    setGlobalErrors([]);
    setStep(s => s - 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setGlobalErrors([]);
    try {
      const res = await universitiesApi.createUniversity({
        university,
        admin,
        verification,
      });

      if (!res.ok) {
        setGlobalErrors(res.errors || [res.error || 'حدث خطأ غير متوقع.']);
        return;
      }

      setResult({
        university_id: res.university_id!,
        university_code: res.university_code!,
        university_name: res.university_name || university.name,
        admin_username: res.admin_username!,
        admin_user_id: res.admin_user_id!,
        admin_email: res.admin_email || admin.email,
        default_password: res.default_password!,
      });
      setStep(5);
      onSuccess?.();
      toast.success(`تم إنشاء جامعة ${res.university_code} بنجاح.`);
    } catch (err: any) {
      const msg = err?.data?.errors || err?.data?.error || err?.message || 'حدث خطأ غير متوقع.';
      setGlobalErrors(Array.isArray(msg) ? msg : [msg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) handleClose(); }}>
      <DialogContent
        className="max-w-xl max-h-[90vh] overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Building2 className="w-5 h-5 text-gold-400" />
            {step < 5 ? 'إضافة جامعة جديدة — P-01' : 'تم الإنشاء'}
          </DialogTitle>
        </DialogHeader>

        {step < 5 && <StepIndicator current={step} />}

        {/* Global Errors */}
        {globalErrors.length > 0 && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-1">
            {globalErrors.map((e, i) => (
              <p key={i} className="text-sm text-destructive flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                {e}
              </p>
            ))}
          </div>
        )}

        {/* Steps */}
        {step === 1 && (
          <Step1University data={university} onChange={d => setUniversity(p => ({ ...p, ...d }))} errors={fieldErrors} />
        )}
        {step === 2 && (
          <Step2Admin data={admin} onChange={d => setAdmin(p => ({ ...p, ...d }))} errors={fieldErrors} />
        )}
        {step === 3 && (
          <Step3Verification data={verification} onChange={d => setVerification(p => ({ ...p, ...d }))} errors={fieldErrors} />
        )}
        {step === 4 && (
          <Step4Review university={university} admin={admin} verification={verification} />
        )}
        {step === 5 && result && (
          <Step5Result result={result} onClose={handleClose} />
        )}

        {/* Navigation */}
        {step < 5 && (
          <div className="flex items-center justify-between pt-4 border-t border-border/60" dir="rtl">
            <Button
              variant="outline"
              onClick={step === 1 ? handleClose : handleBack}
              disabled={loading}
            >
              {step === 1 ? (
                <><X className="w-4 h-4 ml-1.5" />إلغاء</>
              ) : (
                <><ChevronRight className="w-4 h-4 ml-1.5" />السابق</>
              )}
            </Button>

            {step < 4 ? (
              <Button onClick={handleNext}>
                التالي <ChevronLeft className="w-4 h-4 mr-1.5" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                {loading ? 'جارٍ الإنشاء...' : 'تأكيد الإنشاء'}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
