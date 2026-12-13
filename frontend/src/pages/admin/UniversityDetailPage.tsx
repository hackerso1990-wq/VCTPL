/**
 * UniversityDetailPage — VCTPL-UX-PA-002 (Section 6)
 * ====================================================
 * صفحة تفاصيل الجامعة لمدير المنصة، وتحتوي على 7 تبويبات:
 *   1. Overview (نظرة عامة)
 *   2. Information & Settings (المعلومات والإعدادات المصنّفة + تعديل P-02)
 *   3. Administrator (مسؤول الجامعة + إعادة ضبط كلمة المرور P-06)
 *   4. Academic Activity (إحصاءات مجمعة فقط بدون حسابات فردية)
 *   5. Labs & Resources (المختبرات والموارد الفعلية دون حصص ثابتة)
 *   6. History (السجل التاريخي مع الفصل المنطقي بين Audit/Security/Operational)
 *   7. Administration (العمليات الإدارية المعتمدة: P-02, P-03, P-04)
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  Edit3,
  GraduationCap,
  History,
  Info,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  Shield,
  Terminal,
  User,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { universitiesApi } from '../../api/client';
import { formatTimeAr } from '../../components/admin/dashboard/SectionStateWrapper';
import { UniversityGeneralSettingsTab } from '../../components/admin/UniversityGeneralSettingsTab';

export const UniversityDetailPage: React.FC = () => {
  const { universityId } = useParams<{ universityId: string }>();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof universitiesApi.getUniversityAdminDetail>> | null>(null);

  // History tab lazy state
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<Awaited<ReturnType<typeof universitiesApi.getUniversityHistory>> | null>(null);
  const [historyFilterAction, setHistoryFilterAction] = useState('');
  const [historyFilterOutcome, setHistoryFilterOutcome] = useState('');

  // P-02 Edit modal/form
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCity, setEditCity] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // P-03 Suspend modal
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [sessionPolicy, setSessionPolicy] = useState<'immediate' | 'grace_period' | ''>('');

  // P-03 Activate modal
  const [activateOpen, setActivateOpen] = useState(false);

  // P-04 Archive modal
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState('');

  // P-04 Restore modal (4 mandatory approvals)
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreChecks, setRestoreChecks] = useState({
    administrative_approval: false,
    relationship_verified: false,
    operational_readiness: false,
    admin_account_verified: false,
    approval_reference: '',
  });

  // P-06 Reset Admin Password result
  const [resetPwdResult, setResetPwdResult] = useState<{
    username: string;
    new_password: string;
  } | null>(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!universityId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await universitiesApi.getUniversityAdminDetail(universityId);
      setDetail(res);
      setEditName(res.university.name);
      setEditCity(res.university.city);
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بيانات الجامعة.');
    } finally {
      setLoading(false);
    }
  }, [universityId]);

  const fetchHistory = useCallback(async () => {
    if (!universityId) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await universitiesApi.getUniversityHistory(universityId, {
        action: historyFilterAction.trim() || undefined,
        outcome: historyFilterOutcome || undefined,
      });
      setHistoryData(res);
    } catch (err: any) {
      setHistoryError(err?.message || 'تعذر تحميل السجل التاريخي.');
    } finally {
      setHistoryLoading(false);
    }
  }, [universityId, historyFilterAction, historyFilterOutcome]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [activeTab, fetchHistory]);

  // Handlers
  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!universityId) return;
    setActionBusy(true);
    try {
      const res = await universitiesApi.updateUniversityInfo(universityId, {
        name: editName,
        city: editCity,
      });
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر تحديث البيانات.');
        return;
      }
      toast.success(res.message || 'تم التحديث بنجاح.');
      setEditOpen(false);
      await fetchDetail();
      if (activeTab === 'history') fetchHistory();
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'فشل تحديث البيانات.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSuspend = async () => {
    if (!universityId) return;
    if (!suspendReason.trim()) {
      toast.error('يرجى إدخال سبب التجميد.');
      return;
    }
    if (!sessionPolicy) {
      toast.error('يجب اختيار سياسة التعامل مع جلسات المختبرات النشطة.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await universitiesApi.suspendUniversity(universityId, {
        reason: suspendReason,
        session_policy: sessionPolicy,
      });
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر تجميد الجامعة.');
        return;
      }
      toast.success(res.message || 'تم تجميد الجامعة.');
      setSuspendOpen(false);
      setSuspendReason('');
      setSessionPolicy('');
      await fetchDetail();
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر تجميد الجامعة.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleActivate = async () => {
    if (!universityId) return;
    setActionBusy(true);
    try {
      const res = await universitiesApi.activateUniversity(universityId);
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر إعادة التفعيل.');
        return;
      }
      toast.success(res.message || 'تمت إعادة التفعيل بنجاح.');
      setActivateOpen(false);
      await fetchDetail();
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر إعادة التفعيل.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!universityId) return;
    if (!archiveReason.trim()) {
      toast.error('سبب الأرشفة إلزامي.');
      return;
    }
    setActionBusy(true);
    try {
      const res = await universitiesApi.archiveUniversity(universityId, {
        reason: archiveReason,
      });
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر أرشفة الجامعة.');
        return;
      }
      toast.success(res.message || 'تمت الأرشفة بنجاح.');
      setArchiveOpen(false);
      setArchiveReason('');
      await fetchDetail();
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر أرشفة الجامعة.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRestore = async () => {
    if (!universityId) return;
    setActionBusy(true);
    try {
      const res = await universitiesApi.restoreUniversity(universityId, restoreChecks);
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر استعادة الجامعة.');
        return;
      }
      toast.success(res.message || 'تمت الاستعادة إلى الحالة المجمدة (Suspended).');
      setRestoreOpen(false);
      setRestoreChecks({
        administrative_approval: false,
        relationship_verified: false,
        operational_readiness: false,
        admin_account_verified: false,
        approval_reference: '',
      });
      await fetchDetail();
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر استعادة الجامعة.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetAdminPassword = async () => {
    if (!universityId) return;
    setActionBusy(true);
    try {
      const res = await universitiesApi.resetUniversityAdminPassword(universityId);
      if (!res.ok) {
        toast.error(res.errors?.[0] || 'تعذر إعادة ضبط كلمة المرور.');
        return;
      }
      setResetPwdResult({
        username: res.username!,
        new_password: res.new_password!,
      });
      toast.success('تم إعادة ضبط كلمة مرور مسؤول الجامعة.');
    } catch (err: any) {
      toast.error(err?.data?.errors?.[0] || err?.message || 'تعذر إعادة ضبط كلمة المرور.');
    } finally {
      setActionBusy(false);
    }
  };

  if (loading && !detail) {
    return (
      <div className="space-y-6 pb-16" dir="rtl">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <Card className="p-6 border-destructive/40 bg-destructive/5 space-y-3" dir="rtl">
        <div className="flex items-center gap-2 text-destructive font-bold text-sm">
          <AlertTriangle className="w-5 h-5" />
          <span>{error || 'تعذر العثور على الجامعة المطلوبة.'}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchDetail} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> إعادة المحاولة
          </Button>
          <Link to="/admin/universities">
            <Button variant="ghost" size="sm">العودة لقائمة الجامعات</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const u = detail.university;
  const statusMeta =
    u.status === 'active'
      ? { label: 'نشطة', dot: 'bg-emerald-500', cls: 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10', icon: CheckCircle2 }
      : u.status === 'suspended'
      ? { label: 'مجمدة', dot: 'bg-amber-500', cls: 'text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10', icon: PauseCircle }
      : { label: 'مؤرشفة', dot: 'bg-slate-400', cls: 'text-slate-500 dark:text-slate-400 border-slate-500/30 bg-slate-500/10', icon: Archive };
  const StatusIcon = statusMeta.icon;

  const navTabs = [
    { key: 'overview', label: 'نظرة عامة', icon: Activity },
    { key: 'admin', label: 'مسؤول الجامعة', icon: User },
    { key: 'info', label: 'إعدادات الجامعة', icon: Settings },
    { key: 'academic', label: 'النشاط الأكاديمي', icon: GraduationCap },
    { key: 'labs', label: 'المعامل والمرافق', icon: Terminal },
    { key: 'history', label: 'السجل التاريخي', icon: History },
    { key: 'administration', label: 'الإدارة والعمليات', icon: Shield },
  ];

  return (
    <div className="space-y-5 pb-16 text-right" dir="rtl">
      {/* Breadcrumb + Header Title */}
      <div className="space-y-1">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link to="/admin/universities" className="hover:text-foreground transition-colors">
            إدارة الجامعات
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium">تفاصيل الجامعة</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              to="/admin/universities"
              className="w-8 h-8 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              title="العودة"
            >
              <ArrowRight className="w-4 h-4" />
            </Link>
            <h1 className="text-xl font-extrabold text-foreground">تفاصيل الجامعة</h1>
          </div>
          <Button variant="outline" size="sm" onClick={fetchDetail} className="gap-1.5 h-8 text-xs">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث</span>
          </Button>
        </div>
      </div>

      {/* University Hero Banner (matching uploaded design) */}
      <Card className="p-4 border-border/80 overflow-hidden shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Right: Cover + Logo + Official Name & Code */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-full sm:w-40 h-24 rounded-xl bg-gradient-to-br from-blue-600/20 via-sky-500/10 to-indigo-600/20 border border-blue-500/20 flex items-center justify-center overflow-hidden shrink-0">
              {u.logo_url ? (
                <img src={u.logo_url} alt={u.name} className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-1 text-blue-600 dark:text-blue-400">
                  <Building2 className="w-8 h-8" />
                  <span className="text-[10px] font-mono font-bold">{u.code}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-foreground">{u.name}</h2>
              <p className="text-xs text-muted-foreground font-mono" dir="ltr">
                معرف الجامعة: {u.code}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {u.country}{u.city ? ` — ${u.city}` : ''}
              </p>
            </div>
          </div>

          {/* Center: 3 Quick Banner Metrics */}
          <div className="grid grid-cols-3 gap-3 sm:gap-5 border-y lg:border-y-0 lg:border-x border-border/60 py-3 lg:py-0 lg:px-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <span className="text-base font-extrabold font-mono text-foreground block">{detail.academic.active_students}</span>
                <span className="text-[11px] text-muted-foreground">الطلاب</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <span className="text-base font-extrabold font-mono text-foreground block">{detail.academic.courses_total}</span>
                <span className="text-[11px] text-muted-foreground">المقررات</span>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Terminal className="w-4 h-4" />
              </div>
              <div>
                <span className="text-base font-extrabold font-mono text-foreground block">{detail.labs_resources.running_environments}</span>
                <span className="text-[11px] text-muted-foreground">المعامل</span>
              </div>
            </div>
          </div>

          {/* Left: Status Badge + Last Update */}
          <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0">
            <Badge variant="outline" className={cn('text-xs gap-1.5 px-3 py-1', statusMeta.cls)}>
              <span className={cn('w-2 h-2 rounded-full', statusMeta.dot)} />
              {statusMeta.label}
            </Badge>
            <span className="text-[11px] text-muted-foreground font-mono" dir="ltr">
              آخر تحديث: {formatTimeAr(u.updated_at)}
            </span>
          </div>
        </div>
      </Card>

      {/* Main Split Layout: Inner Right Sidebar + Tabbed Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-5 items-start">
        {/* Inner Right Navigation Sidebar (matching uploaded design) */}
        <Card className="p-3 border-border/80 space-y-3 hidden lg:block sticky top-20">
          <div className="w-full h-24 rounded-xl bg-gradient-to-br from-blue-600/15 to-indigo-600/15 border border-border/60 flex items-center justify-center overflow-hidden">
            {u.logo_url ? (
              <img src={u.logo_url} alt={u.name} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-9 h-9 text-blue-600 dark:text-blue-400 opacity-80" />
            )}
          </div>

          <nav className="space-y-1">
            {navTabs.map((t) => {
              const Icon = t.icon;
              const isAct = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors text-right',
                    isAct
                      ? 'bg-blue-600 text-white font-bold shadow-sm'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-border/60">
            <Link to="/admin/universities">
              <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 justify-center">
                <ArrowRight className="w-3.5 h-3.5" />
                <span>العودة إلى قائمة الجامعات</span>
              </Button>
            </Link>
          </div>
        </Card>

        {/* Right/Main Workspace Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 min-w-0">
          <TabsList className="flex flex-wrap h-auto p-1 gap-1 justify-start bg-card border border-border/70">
            {navTabs.map((t) => {
              const Icon = t.icon;
              return (
                <TabsTrigger
                  key={t.key}
                  value={t.key}
                  className="gap-1.5 text-xs data-[state=active]:bg-blue-600 data-[state=active]:text-white"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {/* A. Overview (3-Column Layout matching uploaded design) */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
              {/* Column 1 (Right in RTL): إجراءات إدارة الجامعة والمسؤول */}
              <Card className="p-4 border-border/80 space-y-3">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2 border-b border-border/60 pb-2.5">
                  <Settings className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>إجراءات الإدارة المعتمدة</span>
                </h3>

                <div className="space-y-2">
                  {detail.administrator && u.status !== 'archived' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={actionBusy}
                      onClick={handleResetAdminPassword}
                      className="w-full justify-start gap-2 text-xs h-9"
                    >
                      <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>إعادة تعيين كلمة مرور المسؤول (P-06)</span>
                    </Button>
                  )}

                  {u.status !== 'archived' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditOpen(true)}
                      className="w-full justify-start gap-2 text-xs h-9"
                    >
                      <Edit3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>تعديل بيانات الجامعة (P-02)</span>
                    </Button>
                  )}

                  {u.status === 'active' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSuspendOpen(true)}
                      className="w-full justify-start gap-2 text-xs h-9 bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                    >
                      <PauseCircle className="w-4 h-4" />
                      <span>تجميد الجامعة (P-03)</span>
                    </Button>
                  )}

                  {u.status === 'suspended' && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => setActivateOpen(true)}
                        className="w-full justify-start gap-2 text-xs h-9 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>إعادة تفعيل الجامعة (P-03)</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setArchiveOpen(true)}
                        className="w-full justify-start gap-2 text-xs h-9 bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                      >
                        <Archive className="w-4 h-4" />
                        <span>أرشفة الجامعة (P-04)</span>
                      </Button>
                    </>
                  )}

                  {u.status === 'archived' && (
                    <Button
                      size="sm"
                      onClick={() => setRestoreOpen(true)}
                      className="w-full justify-start gap-2 text-xs h-9 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>استعادة الجامعة (P-04)</span>
                    </Button>
                  )}
                </div>

                {resetPwdResult && (
                  <div className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-amber-600 dark:text-amber-400">كلمة المرور المؤقتة الجديدة:</p>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 px-2 py-1 rounded bg-background border border-border font-mono font-bold text-[11px]" dir="ltr">
                        {resetPwdResult.new_password}
                      </code>
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-7 w-7 shrink-0"
                        onClick={() => {
                          navigator.clipboard.writeText(resetPwdResult.new_password);
                          setCopiedPwd(true);
                          toast.success('تم نسخ كلمة المرور.');
                          setTimeout(() => setCopiedPwd(false), 2000);
                        }}
                      >
                        {copiedPwd ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-3 text-[11px] text-blue-700 dark:text-blue-300 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>سيتم تسجيل جميع الإجراءات في سجل التدقيق. إجراءات تعطيل أو استبدال المسؤول بانتظار الاعتماد.</span>
                </div>
              </Card>

              {/* Column 2 (Center): مسؤول الجامعة + نشاط المسؤول */}
              <div className="space-y-4">
                <Card className="p-4 border-border/80 space-y-3">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span>مسؤول الجامعة</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab('admin')}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-medium"
                    >
                      التفاصيل ←
                    </button>
                  </div>

                  {detail.administrator ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-600/20 flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-base shrink-0">
                          {detail.administrator.full_name[0] || 'A'}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <h4 className="text-sm font-extrabold text-foreground truncate">{detail.administrator.full_name}</h4>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className={cn(
                                'text-[10px] gap-1',
                                detail.administrator.is_active
                                  ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                                  : 'text-rose-500 border-rose-500/30 bg-rose-500/10'
                              )}
                            >
                              <span className={cn('w-1.5 h-1.5 rounded-full', detail.administrator.is_active ? 'bg-emerald-500' : 'bg-rose-500')} />
                              {detail.administrator.is_active ? 'نشط' : 'معطل'}
                            </Badge>
                            <span className="text-[11px] font-mono text-muted-foreground" dir="ltr">
                              @{detail.administrator.username}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 pt-2 border-t border-border/50 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> البريد الإلكتروني:</span>
                          <span className="font-mono text-foreground truncate" dir="ltr">{detail.administrator.email}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> تاريخ الإنشاء:</span>
                          <span className="font-mono text-foreground" dir="ltr">{formatTimeAr(detail.administrator.date_joined)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> آخر تسجيل دخول:</span>
                          <span className="font-mono text-foreground" dir="ltr">{formatTimeAr(detail.administrator.last_login)}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground py-4 text-center">لا يوجد حساب مسؤول مرتبط بهذه الجامعة.</p>
                  )}
                </Card>

                {/* نشاط المسؤول */}
                <Card className="p-4 border-border/80 space-y-2.5">
                  <h3 className="text-xs font-bold text-foreground">نشاط المسؤول وأحدث الأحداث</h3>
                  {detail.recent_events.length === 0 ? (
                    <p className="text-xs text-muted-foreground">لا توجد أحداث مسجلة بعد.</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {detail.recent_events.slice(0, 3).map((ev) => (
                        <div key={ev.id} className="p-2 rounded-lg bg-muted/30 border border-border/50 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Badge variant="secondary" className="text-[10px] font-mono shrink-0">{ev.action}</Badge>
                            <span className="text-muted-foreground truncate">{ev.actor}</span>
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground shrink-0" dir="ltr">{formatTimeAr(ev.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* Column 3 (Left in RTL): إحصاءات سريعة + الحالة التشغيلية + أحدث التنبيهات */}
              <div className="space-y-4">
                <Card className="p-4 border-border/80 space-y-3">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>إحصاءات سريعة</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-blue-500/[0.06] border border-blue-500/20 text-center">
                      <Users className="w-4 h-4 text-blue-600 dark:text-blue-400 mx-auto mb-1" />
                      <span className="text-lg font-extrabold font-mono text-foreground block">{detail.academic.active_students}</span>
                      <span className="text-[11px] text-muted-foreground">الطلاب</span>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-500/[0.06] border border-purple-500/20 text-center">
                      <Terminal className="w-4 h-4 text-purple-600 dark:text-purple-400 mx-auto mb-1" />
                      <span className="text-lg font-extrabold font-mono text-foreground block">{detail.labs_resources.running_environments}</span>
                      <span className="text-[11px] text-muted-foreground">المعامل</span>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 text-center">
                      <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto mb-1" />
                      <span className="text-lg font-extrabold font-mono text-foreground block">{detail.academic.courses_total}</span>
                      <span className="text-[11px] text-muted-foreground">المقررات</span>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-500/20 text-center">
                      <GraduationCap className="w-4 h-4 text-amber-600 dark:text-amber-400 mx-auto mb-1" />
                      <span className="text-lg font-extrabold font-mono text-foreground block">{detail.academic.active_instructors}</span>
                      <span className="text-[11px] text-muted-foreground">المدربون</span>
                    </div>
                  </div>
                </Card>

                {/* الحالة التشغيلية */}
                <Card className="p-4 border-border/80 space-y-2">
                  <span className="text-xs font-bold text-foreground block">الحالة التشغيلية</span>
                  <div className={cn('p-3 rounded-xl border flex items-center gap-2.5 text-xs font-bold', statusMeta.cls)}>
                    <StatusIcon className="w-5 h-5 shrink-0" />
                    <span>
                      {u.status === 'active'
                        ? 'تعمل بشكل طبيعي'
                        : u.status === 'suspended'
                        ? 'مجمدة — العمليات مقيدة'
                        : 'مؤرشفة — خارج التشغيل'}
                    </span>
                  </div>
                </Card>

                {/* أحدث التنبيهات */}
                <Card className="p-4 border-border/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-foreground">أحدث التنبيهات</h3>
                    <button
                      onClick={() => setActiveTab('history')}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      عرض الكل
                    </button>
                  </div>
                  {detail.alerts.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">لا توجد تنبيهات نشطة لهذه الجامعة.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.alerts.map((al, idx) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px]">
                          <p className="font-bold text-foreground">{al.title}</p>
                          <p className="text-muted-foreground mt-0.5">{al.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          </TabsContent>

        {/* B. Information & Settings (VCTPL-UX-PA-002-S01) */}
        <TabsContent value="info">
          <UniversityGeneralSettingsTab
            detail={detail}
            onUpdated={fetchDetail}
            onOpenFullHistory={() => setActiveTab('history')}
          />
        </TabsContent>

        {/* C. Administrator */}
        <TabsContent value="admin" className="space-y-4">
          <Card className="p-5 border-border/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">بيانات مسؤول الجامعة الإداري</h3>
                <p className="text-xs text-muted-foreground">الإجراء المعتمد لمدير المنصة هو إعادة ضبط كلمة المرور وفق P-06.</p>
              </div>
              {detail.administrator && u.status !== 'archived' && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={actionBusy}
                  onClick={handleResetAdminPassword}
                  className="gap-1.5 text-xs"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>إعادة ضبط كلمة المرور (P-06)</span>
                </Button>
              )}
            </div>

            {detail.administrator ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><span className="text-muted-foreground">الاسم:</span> <strong className="text-foreground">{detail.administrator.full_name}</strong></div>
                <div><span className="text-muted-foreground">اسم المستخدم:</span> <strong className="font-mono text-foreground">{detail.administrator.username}</strong></div>
                <div><span className="text-muted-foreground">البريد الإلكتروني:</span> <strong className="font-mono text-foreground" dir="ltr">{detail.administrator.email}</strong></div>
                <div>
                  <span className="text-muted-foreground">حالة الحساب:</span>{' '}
                  <Badge variant="outline" className="text-[10px]">
                    {detail.administrator.is_active ? 'نشط' : 'معطل'}
                  </Badge>
                </div>
                <div><span className="text-muted-foreground">تاريخ الإنشاء:</span> <span className="font-mono" dir="ltr">{formatTimeAr(detail.administrator.date_joined)}</span></div>
                <div><span className="text-muted-foreground">آخر تسجيل دخول:</span> <span className="font-mono" dir="ltr">{formatTimeAr(detail.administrator.last_login)}</span></div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">لا يوجد حساب مسؤول مرتبط بهذه الجامعة.</p>
            )}

            {resetPwdResult && (
              <div className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-4 space-y-2 text-xs">
                <p className="font-bold text-amber-500">تم توليد كلمة مرور مؤقتة جديدة — انسخها وسلمها للمسؤول يدوياً:</p>
                <div className="flex items-center gap-2">
                  <code className="px-2.5 py-1.5 rounded bg-background border border-border font-mono font-bold" dir="ltr">
                    {resetPwdResult.new_password}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(resetPwdResult.new_password);
                      setCopiedPwd(true);
                      toast.success('تم نسخ كلمة المرور الجديدة.');
                      setTimeout(() => setCopiedPwd(false), 2000);
                    }}
                  >
                    {copiedPwd ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>
            )}

            <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-[11px] text-muted-foreground flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0 text-primary" />
              <span>الإجراءات الإضافية (تعديل حساب المسؤول أو تعطيله أو استبداله) تخضع لتحليل واعتماد مستقل قبل التنفيذ.</span>
            </div>
          </Card>
        </TabsContent>

        {/* D. Academic Activity */}
        <TabsContent value="academic" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">الطلاب النشطون (P-01 / P-10)</span>
              <p className="text-2xl font-extrabold font-mono text-emerald-500 mt-1">{detail.academic.active_students}</p>
              <span className="text-[11px] text-muted-foreground">المعطلون والمحذوفون مستبعدون</span>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">المدربون النشطون</span>
              <p className="text-2xl font-extrabold font-mono mt-1">{detail.academic.active_instructors}</p>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">إجمالي المقررات</span>
              <p className="text-2xl font-extrabold font-mono mt-1">{detail.academic.courses_total}</p>
              <span className="text-[11px] text-muted-foreground">
                نشط: {detail.academic.courses_active} | غير نشط: {detail.academic.courses_inactive}
              </span>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">حالات المقررات الموسعة</span>
              <p className="text-sm font-semibold text-muted-foreground mt-2">غير معرّفة في النموذج</p>
            </Card>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0 text-primary" />
            <span>تعرض هذه الصفحة إحصاءات مجمعة فقط التزاماً بسياسة منع كشف حسابات الطلاب والمدربين الفردية.</span>
          </div>
        </TabsContent>

        {/* E. Labs & Resources */}
        <TabsContent value="labs" className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">الجلسات النشطة</span>
              <p className="text-2xl font-extrabold font-mono text-sky-500 mt-1">{detail.labs_resources.active_sessions}</p>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">البيئات العاملة</span>
              <p className="text-2xl font-extrabold font-mono mt-1">{detail.labs_resources.running_environments}</p>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">عمليات تشغيل ناجحة</span>
              <p className="text-2xl font-extrabold font-mono text-emerald-500 mt-1">{detail.labs_resources.successful_executions}</p>
            </Card>
            <Card className="p-4 border-border/80">
              <span className="text-xs text-muted-foreground">عمليات تشغيل فاشلة</span>
              <p className="text-2xl font-extrabold font-mono text-rose-500 mt-1">{detail.labs_resources.failed_executions}</p>
            </Card>
          </div>

          <Card className="p-5 border-border/80 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-foreground">استهلاك الموارد الفعلي مقارنة بالبنية التشغيلية (دون حصص ثابتة)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3 rounded-lg bg-muted/30 border border-border/50 space-y-1">
                <span className="text-muted-foreground flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5" /> المعالج (CPU)</span>
                <p className="font-mono font-bold text-sm">
                  المستهلك للجامعة: {detail.labs_resources.reserved_cpu_cores} Cores
                </p>
                <p className="text-[11px] text-muted-foreground">
                  السعة الإجمالية للمنصة: {detail.labs_resources.platform_cpu_budget ?? 'غير متاحة'} Cores
                </p>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/50 space-y-1">
                <span className="text-muted-foreground flex items-center gap-1.5"><Server className="w-3.5 h-3.5" /> الذاكرة (RAM)</span>
                <p className="font-mono font-bold text-sm">
                  المستهلك للجامعة: {detail.labs_resources.reserved_memory_gb} GB
                </p>
                <p className="text-[11px] text-muted-foreground">
                  السعة الإجمالية للمنصة: {detail.labs_resources.platform_ram_budget_gb ?? 'غير متاحة'} GB
                </p>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              اتجاه استهلاك الموارد عبر الزمن غير متاح حالياً لعدم وجود جدول قياس زمني تاريخي.
            </p>
          </Card>
        </TabsContent>

        {/* F. History (Logical Separation of Logs) */}
        <TabsContent value="history" className="space-y-4">
          <Card className="p-4 border-border/80 flex flex-wrap items-center gap-2">
            <Input
              value={historyFilterAction}
              onChange={(e) => setHistoryFilterAction(e.target.value)}
              placeholder="تصفية بنوع الحدث (مثل UNIVERSITY_CREATED)..."
              className="w-64 h-8 text-xs font-mono"
              dir="ltr"
            />
            <select
              value={historyFilterOutcome}
              onChange={(e) => setHistoryFilterOutcome(e.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="">كل النتائج</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILURE">FAILURE</option>
            </select>
            <Button variant="outline" size="sm" onClick={fetchHistory} className="h-8 text-xs gap-1">
              <RefreshCw className="w-3 h-3" /> تحديث
            </Button>
          </Card>

          {historyLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : historyError ? (
            <Card className="p-4 border-destructive/40 text-xs text-destructive">{historyError}</Card>
          ) : historyData ? (
            <div className="space-y-4">
              {/* Audit Logs */}
              <Card className="p-4 border-border/80 space-y-3">
                <h3 className="text-sm font-bold text-foreground">سجل التدقيق الإداري (Audit Logs)</h3>
                {historyData.audit_logs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد أحداث مطابقة.</p>
                ) : (
                  <div className="divide-y divide-border/50 text-xs">
                    {historyData.audit_logs.map((item) => (
                      <div key={item.id} className="py-2.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-[10px] font-mono">{item.action}</Badge>
                            <Badge variant="outline" className="text-[10px]">{item.outcome}</Badge>
                            <span className="text-muted-foreground">المنفذ: <strong className="text-foreground">{item.actor}</strong></span>
                          </div>
                          <span className="font-mono text-muted-foreground" dir="ltr">{formatTimeAr(item.created_at)}</span>
                        </div>
                        {Object.keys(item.metadata || {}).length > 0 && (
                          <pre className="text-[10px] font-mono bg-muted/40 p-2 rounded overflow-x-auto" dir="ltr">
                            {JSON.stringify(item.metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Separated Security & Operational Logs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-4 border-border/80 space-y-1">
                  <h4 className="text-xs font-bold text-foreground">الأحداث الأمنية (Security Events)</h4>
                  <p className="text-[11px] text-muted-foreground">{historyData.security_events.note}</p>
                </Card>
                <Card className="p-4 border-border/80 space-y-1">
                  <h4 className="text-xs font-bold text-foreground">السجلات التشغيلية (Operational Logs)</h4>
                  <p className="text-[11px] text-muted-foreground">{historyData.operational_logs.note}</p>
                </Card>
              </div>
            </div>
          ) : null}
        </TabsContent>

        {/* G. Administration */}
        <TabsContent value="administration" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 border-border/80 space-y-3">
              <h3 className="text-sm font-bold text-foreground">تعديل بيانات الجامعة (P-02)</h3>
              <p className="text-xs text-muted-foreground">تعديل الاسم الرسمي والمدينة بإجراء إداري موثق في سجل التدقيق.</p>
              <Button variant="outline" size="sm" disabled={u.status === 'archived'} onClick={() => setEditOpen(true)}>
                فتح نموذج التعديل
              </Button>
            </Card>

            <Card className="p-5 border-border/80 space-y-3">
              <h3 className="text-sm font-bold text-foreground">إدارة الحالة التشغيلية (P-03)</h3>
              <p className="text-xs text-muted-foreground">تجميد الجامعة مع اختيار سياسة الجلسات الإلزامية، أو إعادة تفعيلها.</p>
              <div className="flex gap-2">
                {u.status === 'active' && (
                  <Button variant="outline" size="sm" onClick={() => setSuspendOpen(true)} className="text-amber-500 border-amber-500/40">
                    تجميد الجامعة
                  </Button>
                )}
                {u.status === 'suspended' && (
                  <Button size="sm" onClick={() => setActivateOpen(true)} className="bg-emerald-600 text-white">
                    إعادة تفعيل الجامعة
                  </Button>
                )}
                {u.status === 'archived' && (
                  <span className="text-[11px] text-muted-foreground">الجامعة مؤرشفة — تتطلب استعادة أولاً.</span>
                )}
              </div>
            </Card>

            <Card className="p-5 border-border/80 space-y-3">
              <h3 className="text-sm font-bold text-foreground">أرشفة واستعادة الجامعة (P-04)</h3>
              <p className="text-xs text-muted-foreground">الأرشفة تتطلب أن تكون الجامعة مجمدة؛ والاستعادة تتطلب استيفاء الشروط الأربعة.</p>
              <div className="flex gap-2">
                {u.status === 'suspended' && (
                  <Button variant="destructive" size="sm" onClick={() => setArchiveOpen(true)}>
                    أرشفة الجامعة
                  </Button>
                )}
                {u.status === 'archived' && (
                  <Button size="sm" onClick={() => setRestoreOpen(true)}>
                    استعادة الجامعة
                  </Button>
                )}
                {u.status === 'active' && (
                  <span className="text-[11px] text-muted-foreground">يجب تجميد الجامعة أولاً قبل الأرشفة.</span>
                )}
              </div>
            </Card>

            <Card className="p-5 border-border/80 space-y-3">
              <h3 className="text-sm font-bold text-foreground">التقارير والتصدير</h3>
              <p className="text-xs text-muted-foreground">التصدير الشامل (CSV/XLSX/PDF) قيد التحليل واعتماد الضوابط قبل التنفيذ.</p>
              <Badge variant="outline" className="text-[10px]">بانتظار الاعتماد</Badge>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
      </div>

      {/* ==================== DIALOGS ==================== */}

      {/* P-02 Update Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>تعديل بيانات الجامعة — P-02</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdateInfo} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium block">الاسم الرسمي للجامعة *</label>
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium block">المدينة *</label>
              <Input value={editCity} onChange={(e) => setEditCity(e.target.value)} required />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>إلغاء</Button>
              <Button type="submit" disabled={actionBusy}>
                {actionBusy && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} حفظ التعديلات
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* P-03 Suspend Dialog (No default policy per P-03) */}
      <Dialog open={suspendOpen} onOpenChange={setSuspendOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>تجميد الجامعة — P-03</DialogTitle></DialogHeader>
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
              <strong>تبعات التجميد:</strong> يمنع بدء جلسات مختبرات جديدة، يعلق العمليات التغييرية، ويبقي تسجيل الدخول والاستعراض متاحين لمنسوبي الجامعة.
            </div>
            <div className="space-y-1.5">
              <label className="font-medium block">سبب التجميد *</label>
              <textarea
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                rows={2}
                placeholder="أدخل سبب التجميد الإداري..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-2">
              <label className="font-medium block">سياسة التعامل مع جلسات المختبرات النشطة * (إلزامي بدون افتراضي)</label>
              <label className="flex items-start gap-2 p-2.5 rounded-lg border border-border cursor-pointer">
                <input
                  type="radio"
                  name="sessionPolicy"
                  checked={sessionPolicy === 'immediate'}
                  onChange={() => setSessionPolicy('immediate')}
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold block">الإنهاء الفوري (Immediate Termination)</span>
                  <span className="text-muted-foreground">إنهاء جميع الجلسات النشطة فوراً عند تطبيق التجميد.</span>
                </div>
              </label>
              <label className="flex items-start gap-2 p-2.5 rounded-lg border border-border cursor-pointer">
                <input
                  type="radio"
                  name="sessionPolicy"
                  checked={sessionPolicy === 'grace_period'}
                  onChange={() => setSessionPolicy('grace_period')}
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold block">الإنهاء عند انتهاء وقت الجلسة (Grace Period)</span>
                  <span className="text-muted-foreground">السماح لكل جلسة نشطة بالاستمرار حتى موعد انتهائها المحدد.</span>
                </div>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSuspendOpen(false)}>إلغاء</Button>
              <Button variant="destructive" disabled={actionBusy} onClick={handleSuspend}>
                {actionBusy && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد التجميد
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* P-03 Activate Dialog */}
      <Dialog open={activateOpen} onOpenChange={setActivateOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>إعادة تفعيل الجامعة — P-03</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">
            سيتم رفع قيود التجميد عن جامعة <strong>{u.name}</strong> وإعادة إتاحة العمليات التشغيلية والأكاديمية لمنسوبيها.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setActivateOpen(false)}>إلغاء</Button>
            <Button disabled={actionBusy} onClick={handleActivate} className="bg-emerald-600 text-white">
              {actionBusy && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد إعادة التفعيل
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* P-04 Archive Dialog */}
      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>أرشفة الجامعة — P-04</DialogTitle></DialogHeader>
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-500">
              <strong>تحذير الأرشفة:</strong> سيتم إنهاء أي جلسات مختبر نشطة متبقية فوراً، وتعطيل حسابات جميع منسوبي الجامعة، وأرشفة مقرراتها، مع الاحتفاظ بالسجلات التاريخية.
            </div>
            <div className="space-y-1.5">
              <label className="font-medium block">سبب الأرشفة *</label>
              <textarea
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                rows={2}
                placeholder="أدخل سبب الأرشفة..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setArchiveOpen(false)}>إلغاء</Button>
              <Button variant="destructive" disabled={actionBusy} onClick={handleArchive}>
                {actionBusy && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد الأرشفة النهائية
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* P-04 Restore Dialog (4 Mandatory Conditions) */}
      <Dialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>استعادة الجامعة المؤرشفة — P-04</DialogTitle></DialogHeader>
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              تنتقل الجامعة بعد الاستعادة إلى حالة <strong>Suspended</strong> ويلزم تفعيلها لاحقاً عبر P-03. يجب استيفاء الشروط الأربعة التالية:
            </p>
            {[
              { key: 'administrative_approval', label: '1. تم الحصول على موافقة إدارية موثقة' },
              { key: 'relationship_verified', label: '2. تم التحقق من استمرار العلاقة مع الجامعة' },
              { key: 'operational_readiness', label: '3. تمت مراجعة جاهزية الجامعة التشغيلية' },
              { key: 'admin_account_verified', label: '4. تم التحقق من حساب مسؤول الجامعة' },
            ].map((chk) => (
              <label key={chk.key} className="flex items-center gap-2 p-2 rounded border border-border cursor-pointer">
                <input
                  type="checkbox"
                  checked={(restoreChecks as any)[chk.key]}
                  onChange={(e) => setRestoreChecks((p) => ({ ...p, [chk.key]: e.target.checked }))}
                />
                <span>{chk.label}</span>
              </label>
            ))}
            <div className="space-y-1">
              <label className="font-medium block">مرجع الموافقة الإدارية *</label>
              <Input
                value={restoreChecks.approval_reference}
                onChange={(e) => setRestoreChecks((p) => ({ ...p, approval_reference: e.target.value }))}
                placeholder="مثال: DEC-2026-104"
                dir="ltr"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setRestoreOpen(false)}>إلغاء</Button>
              <Button disabled={actionBusy} onClick={handleRestore}>
                {actionBusy && <Loader2 className="w-4 h-4 ml-1 animate-spin" />} تأكيد الاستعادة إلى Suspended
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
