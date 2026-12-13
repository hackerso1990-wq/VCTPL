import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  Building2,
  Key,
  Mail,
  Fingerprint,
  Shield,
  User as UserIcon,
  GraduationCap,
  Calendar,
  Lock,
  CheckCircle2,
  Bell,
  Sliders,
  Terminal,
  Save,
  Laptop,
  Smartphone,
  AlertTriangle,
  Volume2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Preference states
  const [desktopNotifications, setDesktopNotifications] = useState(true);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [labExpiryAlert, setLabExpiryAlert] = useState(true);
  const [soundEffects, setSoundEffects] = useState(true);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [terminalTheme, setTerminalTheme] = useState('dracula');
  const [autoCopySelection, setAutoCopySelection] = useState(true);

  if (!user) return null;

  const handleSave = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans antialiased rtl:text-right pb-16" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-border/70 pb-5 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/25">
            <Shield className="w-3.5 h-3.5" />
            <span>إدارة الحساب والإعدادات التفضيلية (Account Settings & Preferences)</span>
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          الملف الشخصي وإعدادات البيئة
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
          إدارة الهوية الأكاديمية، خيارات الأمان والتحقق، تفضيلات التنبيهات والإشعارات، وإعدادات مظهر وسلوك معامل التدريب الافتراضية.
        </p>
      </div>

      {/* ────────────────────────────────────────────────────────────
          SETTINGS TABS CONTAINER (Image 5 sub-nav pattern)
          ──────────────────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full h-auto p-1.5 bg-muted/50 rounded-2xl border border-border">
          <TabsTrigger value="profile" className="flex items-center gap-2 py-2.5 text-xs font-semibold rounded-xl">
            <UserIcon className="w-4 h-4" />
            <span>الملف الشخصي</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="flex items-center gap-2 py-2.5 text-xs font-semibold rounded-xl">
            <Lock className="w-4 h-4" />
            <span>الأمان وتسجيل الدخول</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2 py-2.5 text-xs font-semibold rounded-xl">
            <Bell className="w-4 h-4" />
            <span>تفضيلات الإشعارات</span>
          </TabsTrigger>
          <TabsTrigger value="lab_preferences" className="flex items-center gap-2 py-2.5 text-xs font-semibold rounded-xl">
            <Sliders className="w-4 h-4" />
            <span>بيئة المعامل والطرفية</span>
          </TabsTrigger>
        </TabsList>

        {/* ────────────────────────────────────────────────────────────
            TAB 1: MY PROFILE & IDENTITY
            ──────────────────────────────────────────────────────────── */}
        <TabsContent value="profile" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Identity Card */}
            <Card className="rounded-2xl border-border/80 shadow-xs text-center p-6 space-y-4">
              <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-tr from-primary/30 to-purple-600/30 border border-primary/40 flex items-center justify-center text-primary font-bold text-3xl mx-auto shadow-sm">
                {user.first_name ? user.first_name[0] : user.username[0]?.toUpperCase() || 'U'}
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-background flex items-center justify-center" title="الحساب نشط">
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username}
                </h3>
                <p className="text-xs text-primary font-mono mt-0.5">@{user.username}</p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  {user.roles.map((r) => (
                    <Badge key={r.id} variant="outline" className="text-xs border-primary/30 text-primary">
                      {r.name || r.code}
                    </Badge>
                  ))}
                  {user.is_staff && (
                    <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-xs">
                      مسؤول نظام
                    </Badge>
                  )}
                </div>
              </div>

              <Separator />

              <div className="text-xs space-y-2.5 text-right">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>البريد الأكاديمي:</span>
                  </span>
                  <span className="text-foreground font-mono text-[11px] truncate max-w-[150px]">
                    {user.email || 'student@vctp.edu'}
                  </span>
                </div>

                {user.student_profile && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Fingerprint className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>الرقم الجامعي:</span>
                    </span>
                    <span className="text-primary font-mono text-[11px] font-bold">
                      {user.student_profile.student_number}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>المستوى الأكاديمي:</span>
                  </span>
                  <span className="text-foreground text-[11px] font-medium">سنة رابعة - أمن سيبراني</span>
                </div>
              </div>
            </Card>

            {/* University Membership & Basic Details Form */}
            <div className="md:col-span-2 space-y-6">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardHeader className="border-b border-border/60 pb-3">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    <span>الانتماء الجامعي والتسجيل المؤسسي</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    الجامعة والكلية التي ينتمي إليها الحساب الأكاديمي وفق نموذج إدارة VCTP
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pt-4">
                  {user.memberships && user.memberships.length > 0 ? (
                    user.memberships.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 rounded-xl bg-muted/20 border border-border flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <h4 className="font-bold text-foreground text-sm">{m.university.name}</h4>
                          <p className="text-xs text-muted-foreground font-mono">
                            كود الجامعة: {m.university.code} • نوع العضوية: {m.membership_type}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-emerald-500 border-emerald-500/30 text-xs">
                          {m.status || 'نشط ومفعل'}
                        </Badge>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-xl bg-muted/20 border border-border flex items-center justify-between">
                      <div className="space-y-1">
                        <h4 className="font-bold text-foreground text-sm">كلية علوم الحاسب وهندسة البرمجيات</h4>
                        <p className="text-xs text-muted-foreground font-mono">
                          قسم الأمن السيبراني والشبكات • برنامج التدريب الافتراضي VCTP
                        </p>
                      </div>
                      <Badge variant="outline" className="text-emerald-500 border-emerald-500/30 text-xs">
                        مسجل ونشط
                      </Badge>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Editable Information */}
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardHeader className="border-b border-border/60 pb-3">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <UserIcon className="w-4 h-4 text-primary" />
                    <span>البيانات الأساسية للحساب</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    تحديث الاسم الظاهر والبريد الإلكتروني المعتمد لتلقي التقارير
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-foreground">الاسم الأول</label>
                      <Input
                        defaultValue={user.first_name || 'طالب'}
                        className="rounded-xl border-border text-xs h-9"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="font-semibold text-foreground">اسم العائلة</label>
                      <Input
                        defaultValue={user.last_name || 'سيبراني'}
                        className="rounded-xl border-border text-xs h-9"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label className="font-semibold text-foreground">البريد الإلكتروني الجامعي</label>
                      <Input
                        type="email"
                        defaultValue={user.email || 'student@vctp.edu'}
                        className="rounded-xl border-border text-xs h-9 font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {saveSuccess && (
                      <span className="text-xs text-emerald-500 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        تم حفظ التعديلات بنجاح
                      </span>
                    )}
                    <Button
                      size="sm"
                      onClick={handleSave}
                      className="mr-auto rounded-xl gap-1.5 text-xs font-semibold h-9"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>حفظ التعديلات</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ────────────────────────────────────────────────────────────
            TAB 2: SECURITY & PASSWORDS
            ──────────────────────────────────────────────────────────── */}
        <TabsContent value="security" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Password Change */}
            <Card className="rounded-2xl border-border/80 shadow-xs">
              <CardHeader className="border-b border-border/60 pb-3">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Key className="w-4 h-4 text-primary" />
                  <span>تغيير كلمة المرور المركزية</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  يجب أن تحتوي على 12 حرفاً على الأقل، مع أحرف كبيرة وصغيرة ورموز خاصة
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">كلمة المرور الحالية</label>
                  <Input type="password" placeholder="••••••••••••" className="rounded-xl border-border h-9" />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">كلمة المرور الجديدة</label>
                  <Input type="password" placeholder="••••••••••••" className="rounded-xl border-border h-9" />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-foreground">تأكيد كلمة المرور الجديدة</label>
                  <Input type="password" placeholder="••••••••••••" className="rounded-xl border-border h-9" />
                </div>
                <Button size="sm" onClick={handleSave} className="w-full rounded-xl text-xs font-semibold h-9 mt-2">
                  تحديث كلمة المرور
                </Button>
              </CardContent>
            </Card>

            {/* 2FA & Active Sessions */}
            <div className="space-y-6">
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardHeader className="border-b border-border/60 pb-3">
                  <CardTitle className="text-sm font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-cyan-400" />
                      <span>المصادقة الثنائية (2FA / TOTP)</span>
                    </span>
                    <Badge variant="outline" className={twoFactorEnabled ? 'text-emerald-500 border-emerald-500/30' : 'text-muted-foreground'}>
                      {twoFactorEnabled ? 'مفعلة' : 'غير مفعلة'}
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    حماية جلسات العمل والطرفيات عبر تطبيق التحقق (Google Authenticator / YubiKey)
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-foreground">تفعيل رمز التحقق الإضافي</div>
                    <div className="text-[11px] text-muted-foreground">طلب رمز 6 أرقام عند تسجيل الدخول</div>
                  </div>
                  <Switch checked={twoFactorEnabled} onCheckedChange={setTwoFactorEnabled} />
                </CardContent>
              </Card>

              {/* Active Sessions */}
              <Card className="rounded-2xl border-border/80 shadow-xs">
                <CardHeader className="border-b border-border/60 pb-3">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Laptop className="w-4 h-4 text-primary" />
                    <span>الجلسات والطرفيات النشطة حالياً</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    الأجهزة المتصلة بحسابك وجلسات المعامل قيد التشغيل
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border/60 p-0 text-xs">
                  <div className="p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                        <Terminal className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-foreground">طرفية كالي النشطة (kali-box)</div>
                        <div className="text-[11px] text-muted-foreground font-mono">172.28.0.2 • شبكة المعمل المعزولة</div>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 text-[10px]">
                      متصل الآن
                    </Badge>
                  </div>

                  <div className="p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                        <Laptop className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-foreground">متصفح الويب الحالي (Chrome / Linux)</div>
                        <div className="text-[11px] text-muted-foreground font-mono">جلسة المنصة الرسمية VCTP</div>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-primary/30 text-primary text-[10px]">
                      الجلسة الحالية
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ────────────────────────────────────────────────────────────
            TAB 3: NOTIFICATION PREFERENCES (Matches Image 5 toggles)
            ──────────────────────────────────────────────────────────── */}
        <TabsContent value="notifications" className="space-y-6 mt-0">
          <Card className="rounded-2xl border-border/80 shadow-xs">
            <CardHeader className="border-b border-border/60 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <span>إعدادات وتفضيلات التنبيهات اللحظية (Notification Rules)</span>
              </CardTitle>
              <CardDescription className="text-xs">
                تحديد القنوات والتنبيهات الصوتية ومواعيد التحذير من انتهاء صلاحية جلسات المعامل
              </CardDescription>
            </CardHeader>

            <CardContent className="divide-y divide-border/60 p-0 text-xs">
              {/* Toggle 1: Desktop Notifications */}
              <div className="p-4 sm:p-5 flex items-center justify-between">
                <div className="space-y-1 max-w-xl">
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <span>إشعارات سطح المكتب والمتصفح (Desktop Push Notifications)</span>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-relaxed">
                    إرسال إشعارات فورية عند اكتمال تجهيز المعمل، أو جاهزية بيئة النمط الشبكي، أو استلام تقييم أستاذ المقرر.
                  </p>
                </div>
                <Switch checked={desktopNotifications} onCheckedChange={setDesktopNotifications} />
              </div>

              {/* Toggle 2: Lab Expiry Alerts */}
              <div className="p-4 sm:p-5 flex items-center justify-between">
                <div className="space-y-1 max-w-xl">
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <span>تنبيه ما قبل انتهاء الجلسة (Lab Expiry Countdown Warning)</span>
                    <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]">
                      موصى به
                    </Badge>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-relaxed">
                    تنبيه صوتي ومرئي قبل 10 دقائق من إغلاق الحاوية تلقائياً لإتاحة تمديد الجلسة أو حفظ السجلات.
                  </p>
                </div>
                <Switch checked={labExpiryAlert} onCheckedChange={setLabExpiryAlert} />
              </div>

              {/* Toggle 3: Sound Effects on Flag Submissions */}
              <div className="p-4 sm:p-5 flex items-center justify-between">
                <div className="space-y-1 max-w-xl">
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-primary" />
                    <span>المؤثرات الصوتية للأعلام الناجحة (Flag Capture Chime)</span>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-relaxed">
                    تشغيل نغمة تأكيدية عند تقديم راية أمنية صحيحة في مساحة العمل.
                  </p>
                </div>
                <Switch checked={soundEffects} onCheckedChange={setSoundEffects} />
              </div>

              {/* Toggle 4: Email summaries */}
              <div className="p-4 sm:p-5 flex items-center justify-between">
                <div className="space-y-1 max-w-xl">
                  <div className="font-bold text-foreground">
                    <span>التقرير الأسبوعي للأداء عبر البريد الإلكتروني (Weekly Digest)</span>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-relaxed">
                    استلام ملخص تحليلي بكفاءات إطار NICE المكتسبة وساعات التدريب المنفذة في نهاية كل أسبوع.
                  </p>
                </div>
                <Switch checked={emailAlerts} onCheckedChange={setEmailAlerts} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ────────────────────────────────────────────────────────────
            TAB 4: LAB WORKSPACE PREFERENCES
            ──────────────────────────────────────────────────────────── */}
        <TabsContent value="lab_preferences" className="space-y-6 mt-0">
          <Card className="rounded-2xl border-border/80 shadow-xs">
            <CardHeader className="border-b border-border/60 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span>إعدادات ومظهر الطرفية ومساحة العمل (Terminal & Workspace Options)</span>
              </CardTitle>
              <CardDescription className="text-xs">
                تخصيص ثيم الطرفية التفاعلية، خطوط العرض، وسلوك النسخ السريع داخل لابات الاختراق
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 p-5 text-xs">
              {/* Theme selector */}
              <div className="space-y-2">
                <label className="font-bold text-foreground">ثيم الطرفية التفاعلية (Terminal Theme)</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'dracula', name: 'Dracula Dark', bg: 'bg-[#282a36]', border: 'border-purple-500/50' },
                    { id: 'monokai', name: 'Monokai Pro', bg: 'bg-[#272822]', border: 'border-yellow-500/50' },
                    { id: 'matrix', name: 'Cyber Matrix', bg: 'bg-[#0a0f0d]', border: 'border-emerald-500/50' },
                    { id: 'classic', name: 'Classic Charcoal', bg: 'bg-[#18181b]', border: 'border-border' },
                  ].map((th) => (
                    <div
                      key={th.id}
                      onClick={() => setTerminalTheme(th.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all ${
                        terminalTheme === th.id
                          ? `${th.border} ring-2 ring-primary/40 bg-muted/40`
                          : 'border-border bg-muted/20 hover:border-muted-foreground/40'
                      }`}
                    >
                      <div className={`h-8 rounded-lg ${th.bg} mb-2 flex items-center justify-center font-mono text-[10px] text-emerald-400`}>
                        root@kali:~#
                      </div>
                      <div className="font-bold text-foreground text-center text-xs">{th.name}</div>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Auto copy on select */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="font-bold text-foreground">النسخ التلقائي عند تحديد النص (Copy on Select)</div>
                  <div className="text-[11px] text-muted-foreground">نسخ أي نص تحدده في الطرفية تلقائياً إلى الحافظة</div>
                </div>
                <Switch checked={autoCopySelection} onCheckedChange={setAutoCopySelection} />
              </div>

              <div className="flex justify-end pt-3">
                <Button size="sm" onClick={handleSave} className="rounded-xl gap-1.5 text-xs font-semibold h-9">
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ تفضيلات المعامل</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};