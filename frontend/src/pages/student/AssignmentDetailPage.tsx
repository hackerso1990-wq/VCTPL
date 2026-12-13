import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { assignmentsApi, labApi } from '../../api/client';
import { LabAssignment, LabSession } from '../../types';
import {
  Shield,
  Terminal,
  Server,
  Play,
  Clock,
  Award,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronRight,
  Cpu,
  HardDrive,
  Network,
  XCircle,
  Globe,
  BookOpen,
  Send,
  HelpCircle,
  Copy,
  Check,
  Power,
  RotateCw,
  ExternalLink,
  Code,
  Compass,
} from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Skeleton } from '../../components/common/Skeleton';

export const AssignmentDetailPage: React.FC = () => {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<LabAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active session tracking
  const [existingSession, setExistingSession] = useState<LabSession | null>(null);
  const [launching, setLaunching] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);

  // Provisioning Modal States
  const [provisionModalOpen, setProvisionModalOpen] = useState(false);
  const [provisionStatus, setProvisionStatus] = useState<string>('QUEUED');
  const [provisionStep, setProvisionStep] = useState<number>(1);
  const [provisionError, setProvisionError] = useState<string | null>(null);

  // Educational Tabs State
  const [activeTab, setActiveTab] = useState<'overview' | 'concept' | 'practice' | 'challenge'>('overview');
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // Assessment Form State (Phase 5: 10 Points)
  const [answers, setAnswers] = useState({
    http_method: '',
    request_path: '',
    status_code: '',
    status_explanation: '',
    header_name_1: '',
    header_name_2: '',
    terminal_command: '',
    terminal_evidence: '',
    conclusion: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<any>(null);

  const pollIntervalRef = useRef<any>(null);

  useEffect(() => {
    if (!assignmentId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch assignment detail
        const assn = await assignmentsApi.getAssignmentDetail(assignmentId);
        setAssignment(assn);

        // Fetch active session if any
        const sessions = await labApi.getMySessions();
        const active = sessions.find(
          (s) =>
            s.assignment_id === assignmentId &&
            ['RUNNING', 'QUEUED', 'PROVISIONING'].includes(s.status)
        );
        if (active) {
          setExistingSession(active);
        }

        // Fetch previous evaluation if any
        try {
          const evalRes = await assignmentsApi.getAssignmentEvaluation(assignmentId);
          if (evalRes && evalRes.has_submission && evalRes.evaluation) {
            setEvaluation(evalRes.evaluation);
          }
        } catch {
          // ignore evaluation load errors
        }
      } catch (err: any) {
        setError(err.message || 'فشل تحميل تفاصيل التكليف.');
      } finally {
        setLoading(false);
      }
    };

    loadData();

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [assignmentId]);

  // Handle Lab Launch and Polling
  const handleStartLab = async (targetSessionId?: string) => {
    if (!assignmentId) return;

    try {
      setLaunching(true);
      setProvisionError(null);
      setProvisionModalOpen(true);
      setProvisionStatus('QUEUED');
      setProvisionStep(2);

      let sessionId = targetSessionId;
      if (!sessionId) {
        const res = await labApi.requestSession(assignmentId);
        const session = res.session;

        if (!session || !session.id) {
          throw new Error('لم يتم إرجاع معرف الجلسة.');
        }
        sessionId = session.id;
        setExistingSession(session);
      }

      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }

      pollIntervalRef.current = setInterval(async () => {
        try {
          const detail = await labApi.getSessionDetail(sessionId!);
          setExistingSession(detail);
          const currentStatus = detail.status;
          setProvisionStatus(currentStatus);

          if (currentStatus === 'QUEUED') {
            setProvisionStep(2);
          } else if (currentStatus === 'PROVISIONING') {
            setProvisionStep(3);
          } else if (currentStatus === 'RUNNING') {
            setProvisionStep(4);
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = null;
            }
            setTimeout(() => {
              setProvisionModalOpen(false);
            }, 1000);
          } else if (currentStatus === 'FAILED' || currentStatus === 'CANCELLED') {
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = null;
            }
            setProvisionError('فشل تشغيل بيئة المختبر. قد يكون هناك نقص في الموارد أو خطأ بالحاويات.');
          }
        } catch {
          // ignore transient polling errors
        }
      }, 1500);
    } catch (err: any) {
      setProvisionError(err.message || 'فشل تقديم طلب المختبر.');
    } finally {
      setLaunching(false);
    }
  };

  // Handle Cancelling a Queued Lab Session
  const handleCancelQueuedSession = async () => {
    if (!existingSession) return;
    try {
      setCancelling(true);
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      await labApi.cancelSession(existingSession.id);
      setExistingSession(null);
      setCancelModalOpen(false);
      setProvisionModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'فشل إلغاء طلب المختبر من الطابور.');
    } finally {
      setCancelling(false);
    }
  };

  // Handle Stopping a Running Lab Session
  const handleStopRunningSession = async () => {
    if (!existingSession) return;
    try {
      setStopping(true);
      await labApi.stopSession(existingSession.id);
      setExistingSession(null);
      setStopModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'فشل إيقاف جلسة المختبر.');
    } finally {
      setStopping(false);
    }
  };

  // Handle Submitting the Independent Challenge (Phase 5)
  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentId) return;

    try {
      setSubmitting(true);
      setSubmitError(null);
      const res = await assignmentsApi.evaluateAssignment(assignmentId, answers);
      setEvaluation(res);
    } catch (err: any) {
      setSubmitError(err.message || 'حدث خطأ أثناء تقييم التحدي.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(text);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  if (loading) {
    return (
      <div className="space-y-6 pb-12">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="text-center py-16 bg-navy-900 rounded-2xl border border-navy-750 space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">تعذر عرض بيانات التكليف</h2>
        <p className="text-xs text-gray-400">{error || 'التكليف غير موجود أو ليس لديك صلاحية الوصول إليه.'}</p>
        <Link to="/student/assignments">
          <Button variant="outline" size="sm">
            العودة لقائمة التكليفات
          </Button>
        </Link>
      </div>
    );
  }

  // Find web node if lab is running
  const webNode = existingSession?.nodes?.find(
    (n) => n.is_accessible_via_web || n.component_name?.includes('target') || n.component_name?.includes('web')
  );
  const webPort = webNode?.web_port || webNode?.assigned_host_port;
  const webUrl = webPort ? `http://${window.location.hostname}:${webPort}/` : null;

  return (
    <div className="space-y-6 pb-16 text-right" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          1. BREADCRUMB & METADATA BAR
          ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <Link to="/student/dashboard" className="hover:text-white transition-colors">
            لوحة التحكم
          </Link>
          <ChevronRight className="w-3.5 h-3.5 rotate-180" />
          <Link to="/student/assignments" className="hover:text-white transition-colors">
            التكليفات
          </Link>
          <ChevronRight className="w-3.5 h-3.5 rotate-180" />
          <span className="text-gold-400 font-bold truncate">LAB-01</span>
        </div>

        <div className="flex items-center gap-2 font-mono">
          <span className="text-gray-400">رمز المختبر:</span>
          <span className="text-gold-400 font-bold">LAB-01</span>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          2. HERO BANNER: LAB-01 IDENTITY & LIFECYCLE CONTROLS
          ──────────────────────────────────────────────────────────── */}
      <div className="bg-navy-900 border border-navy-750 rounded-2xl p-5 sm:p-7 relative overflow-hidden shadow-navy-md">
        <div className="max-w-3xl space-y-4 relative z-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="gold" size="sm">
              LAB-01 &bull; استكشاف تطبيق ويب وتحليل HTTP
            </Badge>
            <Badge variant="running" size="sm">
              المستوى: مبتدئ (Beginner)
            </Badge>
            <Badge variant="primary" size="sm">
              المقرر: {assignment.course?.code || 'CSEC101'}
            </Badge>
            <Badge variant="secondary" size="sm">
              الزمن المقترح: 45–60 دقيقة
            </Badge>
            <Badge variant="gold" size="sm">
              الدرجة المستحقة: 10 درجات
            </Badge>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
            استكشاف تطبيق ويب وتحليل بروتوكول HTTP
            <span className="block text-xs sm:text-sm text-gold-400 font-mono mt-1 font-normal">
              Web Application Exploration &amp; HTTP Analysis
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
            مختبر تمهيدي يركّز على الفهم العملي العميق لكيفية تفاعل المتصفح مع خوادم الويب، وقراءة وفحص طلبات واستجابات HTTP، واستخراج الأدلة الفنية عبر أدوات المطور (DevTools) والطرفية التفاعلية.
          </p>

          {/* Interactive Lab Controls with Strict Lifecycle States */}
          <div className="pt-3 border-t border-navy-800 flex flex-wrap items-center gap-3">
            {existingSession && existingSession.status === 'RUNNING' ? (
              <div className="flex flex-wrap items-center gap-3 w-full">
                {webUrl && (
                  <a href={webUrl} target="_blank" rel="noreferrer">
                    <Button
                      variant="gold"
                      size="md"
                      leftIcon={<Globe className="w-4 h-4 text-navy-950" />}
                      rightIcon={<ExternalLink className="w-3.5 h-3.5 text-navy-950" />}
                      className="shadow-gold-sm font-bold"
                    >
                      فتح تطبيق الويب التدريبي (المنفذ {webPort})
                    </Button>
                  </a>
                )}

                <Link to={`/student/workspace/${existingSession.id}`}>
                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<Terminal className="w-4 h-4 text-navy-950" />}
                    className="shadow-gold-sm"
                  >
                    الانتقال للطرفية المعزولة (Terminal)
                  </Button>
                </Link>

                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setStopModalOpen(true)}
                  leftIcon={<Power className="w-4 h-4 text-rose-400" />}
                  className="border-rose-500/30 hover:border-rose-500/60 text-rose-300 hover:bg-rose-950/30 mr-auto"
                >
                  إنهاء المختبر
                </Button>

                <span className="text-xs text-emerald-400 flex items-center gap-1 font-mono">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>المختبر جاهز ونشط</span>
                </span>
              </div>
            ) : existingSession && existingSession.status === 'QUEUED' ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="gold"
                  size="md"
                  onClick={() => handleStartLab(existingSession.id)}
                  loading={launching}
                  leftIcon={<Loader2 className="w-4 h-4 animate-spin text-navy-950" />}
                  className="shadow-gold-sm"
                >
                  متابعة الانتظار في الطابور (#{existingSession.queue_position || 1})
                </Button>

                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setCancelModalOpen(true)}
                  loading={cancelling}
                  leftIcon={<XCircle className="w-4 h-4 text-rose-400" />}
                  className="border-rose-500/30 hover:border-rose-500/60 text-rose-300 hover:bg-rose-950/30"
                >
                  إلغاء طلب المختبر من الطابور
                </Button>

                <span className="text-xs text-gold-400 flex items-center gap-1.5 font-mono">
                  <Clock className="w-4 h-4" />
                  <span>في طابور الحجز (ترتيبك: #{existingSession.queue_position || 1})</span>
                </span>
              </div>
            ) : existingSession && existingSession.status === 'PROVISIONING' ? (
              <div className="flex items-center gap-3">
                <Button
                  variant="gold"
                  size="md"
                  onClick={() => handleStartLab(existingSession.id)}
                  loading={launching}
                  leftIcon={<Loader2 className="w-4 h-4 animate-spin text-navy-950" />}
                  className="shadow-gold-sm"
                >
                  متابعة التجهيز المباشر
                </Button>
                <span className="text-xs text-amber-400 flex items-center gap-1.5">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري بناء الحاويات والشبكة المعزولة...</span>
                </span>
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={() => handleStartLab()}
                loading={launching}
                leftIcon={<Play className="w-4 h-4 text-navy-950" />}
                className="shadow-gold-sm px-7 font-bold"
              >
                بدء تشغيل بيئة المختبر (Launch LAB-01)
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          3. TABS NAVIGATION (المراحل التعليمية الخمس)
          ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-navy-750 flex items-center gap-2 overflow-x-auto pb-1 font-mono text-xs">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg transition-colors border-b-2 font-bold ${
            activeTab === 'overview'
              ? 'border-gold-400 text-gold-400 bg-navy-850'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-navy-900/40'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>المرحلة 1: نظرة عامة والتهيئة</span>
        </button>

        <button
          onClick={() => setActiveTab('concept')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg transition-colors border-b-2 font-bold ${
            activeTab === 'concept'
              ? 'border-gold-400 text-gold-400 bg-navy-850'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-navy-900/40'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>المرحلة 2: شرح موجز لعناصر HTTP</span>
        </button>

        <button
          onClick={() => setActiveTab('practice')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg transition-colors border-b-2 font-bold ${
            activeTab === 'practice'
              ? 'border-gold-400 text-gold-400 bg-navy-850'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-navy-900/40'
          }`}
        >
          <Code className="w-4 h-4" />
          <span>المرحلة 3 و 4: التطبيق العملي (المتصفح والطرفية)</span>
        </button>

        <button
          onClick={() => setActiveTab('challenge')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg transition-colors border-b-2 font-bold relative ${
            activeTab === 'challenge'
              ? 'border-gold-400 text-gold-400 bg-navy-850'
              : 'border-transparent text-gray-400 hover:text-white hover:bg-navy-900/40'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>المرحلة 5: التحدي المستقل والتقييم (10 درجات)</span>
          {evaluation && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-2 right-1 animate-pulse" />
          )}
        </button>
      </div>

      {/* ────────────────────────────────────────────────────────────
          4. TAB 1: OVERVIEW & SETUP (المرحلة الأولى)
          ──────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            {/* 7 Learning Outcomes */}
            <Card variant="surface" className="p-5 space-y-4 border-navy-750">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-navy-750">
                <Award className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-bold text-white">مخرجات التعلم المستهدفة (Learning Outcomes)</h3>
              </div>

              <p className="text-xs text-gray-400">
                بنهاية هذا المختبر العملي، سيكون الطالب قادراً باحترافية على:
              </p>

              <ol className="space-y-2.5 text-xs text-gray-300 leading-relaxed pr-2 list-decimal list-inside">
                <li>تحديد دور المتصفح والخادم في طلب صفحة ويب (Client-Server Architecture).</li>
                <li>التمييز بين عنوان URL والطريقة والمسار ورمز حالة HTTP بدقة.</li>
                <li>قراءة وفحص طلبات واستجابات HTTP من نافذة أدوات المطور (Network Tab).</li>
                <li>استخدام أداة <code>curl</code> لإرسال طلب HTTP بسيط وفحص الاستجابة.</li>
                <li>تفسير عدد من ترويسات HTTP الأساسية والمخصصة (Response Headers).</li>
                <li>مقارنة استجابة المتصفح البصرية مع النتيجة النصية الخام التي تظهر عبر الطرفية.</li>
                <li>توثيق الأدلة الفنية والاستنتاجات وصياغة تقرير إثبات الإنجاز.</li>
              </ol>
            </Card>

            {/* Prerequisites & Safety Policy */}
            <Card variant="surface" className="p-5 space-y-3 border-navy-750">
              <div className="flex items-center gap-2.5 pb-2 border-b border-navy-750">
                <Shield className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-bold text-white">المتطلبات السابقة والتنبيه الأمني</h3>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div>
                  <h4 className="font-bold text-gray-200 mb-1">المتطلبات الأولية:</h4>
                  <p className="text-gray-400">
                    معرفة أولية باستخدام متصفحات الويب، ومفهوم عناوين المواقع (URLs)، وأساسيات أوامر سطر الأوامر (Terminal).
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-navy-950 border border-gold-500/30 text-gold-300">
                  <span className="font-bold block mb-0.5">تنبيه أمني معتمد:</span>
                  جميع الفحوصات والأنشطة محصورة بالكامل داخل الحاويات والشبكة الافتراضية المعزولة المصرح بها لهذا المختبر. يمنع منعاً باتاً استهداف أي أنظمة أو عناوين خارج نطاق المختبر.
                </div>
              </div>
            </Card>
          </div>

          {/* Sidebar: Topology & Components */}
          <div className="space-y-5">
            <Card variant="surface" className="p-4 space-y-3.5 border-navy-750">
              <h4 className="text-xs font-bold text-white border-b border-navy-750 pb-2">
                بيئة التدريب المعزولة
              </h4>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">الشبكة:</span>
                  <span className="text-white font-mono text-[11px]">Isolated Docker Bridge</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">عقدة الهدف (Target):</span>
                  <span className="text-emerald-400 font-mono text-[11px]">web-target (Nginx :8080)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">عقدة الفحص (Client):</span>
                  <span className="text-gold-400 font-mono text-[11px]">attacker-box (Alpine + Curl)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">آلية الفحص:</span>
                  <span className="text-sky-400 font-mono text-[11px]">DevTools &bull; PTY WebSocket</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          5. TAB 2: CONCEPTS (المرحلة الثانية: شرح موجز)
          ──────────────────────────────────────────────────────────── */}
      {activeTab === 'concept' && (
        <div className="space-y-5">
          <Card variant="surface" className="p-6 space-y-5 border-navy-750">
            <div className="flex items-center gap-2.5 pb-3 border-b border-navy-750">
              <BookOpen className="w-5 h-5 text-gold-400" />
              <div>
                <h3 className="text-base font-bold text-white">الشرح الموجز لعناصر بروتوكول HTTP</h3>
                <p className="text-xs text-gray-400">المفاهيم الأساسية التي يعتمد عليها تفاعل الويب</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
                <h4 className="font-bold text-gold-400 text-sm">1. ما هو تطبيق الويب وكيف يتواصل؟</h4>
                <p className="text-gray-300">
                  تطبيق الويب هو نظام يعمل وفق نموذج <strong>العميل والخادم (Client-Server)</strong>؛ حيث يُرسل المتصفح (العميل) طلباً، ويقوم خادم الويب بمعالجته وإعادة الاستجابة المناسبة.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
                <h4 className="font-bold text-gold-400 text-sm">2. بروتوكول HTTP و HTTPS</h4>
                <p className="text-gray-300">
                  <strong>HTTP</strong> هو بروتوكول نقل النصوص التشعبية غير المشفر. بينما <strong>HTTPS</strong> يضيف طبقة تشفير أمنية (TLS/SSL) لضمان سرية البيانات وسلامتها ضد التنصت.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
                <h4 className="font-bold text-gold-400 text-sm">3. مكونات عنوان الـ URL</h4>
                <p className="text-gray-300 font-mono text-[11px] mb-1">
                  http://web-target:8080/challenge.html?ref=lab
                </p>
                <p className="text-gray-400">
                  يتألف من البروتوكول (<code>http</code>)، المضيف (<code>web-target</code>)، المنفذ (<code>8080</code>)، والمسار (<code>/challenge.html</code>).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
                <h4 className="font-bold text-gold-400 text-sm">4. بنية الطلب والاستجابة</h4>
                <p className="text-gray-300">
                  <strong>الطلب:</strong> يتكون من الطريقة (GET, POST)، والمسار، والترويسات، وجسم الطلب (Body).
                  <br />
                  <strong>الاستجابة:</strong> تتكون من سطر الحالة (Status Line)، والترويسات، وجسم الاستجابة (HTML/JSON).
                </p>
              </div>
            </div>

            {/* HTTP Status Codes Table */}
            <div className="space-y-3 pt-3 border-t border-navy-750">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gold-400" />
                <span>رموز الحالة الأساسية (HTTP Status Codes):</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right border-collapse">
                  <thead>
                    <tr className="bg-navy-950 border-b border-navy-800 text-gold-400 font-mono">
                      <th className="p-2.5">الرمز</th>
                      <th className="p-2.5">التصنيف</th>
                      <th className="p-2.5">الدلالة والتفسير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-800 font-mono text-gray-300">
                    <tr>
                      <td className="p-2.5 text-emerald-400 font-bold">200 OK</td>
                      <td className="p-2.5 text-gray-400">نجاح (Success)</td>
                      <td className="p-2.5 font-sans">تمت معالجة الطلب بنجاح وإعادة المورد المطلوب.</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-sky-400 font-bold">301 / 302</td>
                      <td className="p-2.5 text-gray-400">إعادة توجيه (Redirection)</td>
                      <td className="p-2.5 font-sans">المورد المطلوب نُقل بصورة دائمة أو مؤقتة لعنوان جديد.</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-amber-400 font-bold">400 Bad Request</td>
                      <td className="p-2.5 text-gray-400">خطأ في الطلب</td>
                      <td className="p-2.5 font-sans">صيغة الطلب أو البيانات غير صالحة ولا يفهمها الخادم.</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-amber-400 font-bold">403 Forbidden</td>
                      <td className="p-2.5 text-gray-400">ممنوع الوصول</td>
                      <td className="p-2.5 font-sans">الخادم يرفض تنفيذ الطلب لعدم كفاية الصلاحيات أو الأصل.</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-amber-400 font-bold">404 Not Found</td>
                      <td className="p-2.5 text-gray-400">غير موجود</td>
                      <td className="p-2.5 font-sans">المسار أو الملف المطلوب غير موجود على الخادم.</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 text-rose-400 font-bold">500 Server Error</td>
                      <td className="p-2.5 text-gray-400">خطأ بالخادم</td>
                      <td className="p-2.5 font-sans">حدث خطأ داخلي غير متوقع في برمجة خادم الويب أثناء المعالجة.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Common Headers */}
            <div className="space-y-3 pt-3 border-t border-navy-750">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gold-400" />
                <span>أهم الترويسات الأساسية (HTTP Headers):</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-navy-950 border border-navy-800">
                  <span className="font-mono text-gold-400 font-bold block mb-1">Content-Type</span>
                  <span className="text-gray-300">يحدد صيغة البيانات في جسم الاستجابة (مثل: text/html أو application/json).</span>
                </div>
                <div className="p-3 rounded-lg bg-navy-950 border border-navy-800">
                  <span className="font-mono text-gold-400 font-bold block mb-1">Content-Length</span>
                  <span className="text-gray-300">حجم جسم الاستجابة مقدراً بعدد البايتات.</span>
                </div>
                <div className="p-3 rounded-lg bg-navy-950 border border-navy-800">
                  <span className="font-mono text-gold-400 font-bold block mb-1">Cache-Control</span>
                  <span className="text-gray-300">يحدد توجيهات حفظ وتخزين الصفحة المؤقت في المتصفح.</span>
                </div>
                <div className="p-3 rounded-lg bg-navy-950 border border-navy-800">
                  <span className="font-mono text-gold-400 font-bold block mb-1">Server</span>
                  <span className="text-gray-300">يعرّف اسم وإصدار برنامج خادم الويب (مثل: nginx).</span>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          6. TAB 3: PRACTICE (المرحلة الثالثة والرابعة: المتصفح والطرفية)
          ──────────────────────────────────────────────────────────── */}
      {activeTab === 'practice' && (
        <div className="space-y-6">
          {/* Phase 3: Browser Guide */}
          <Card variant="surface" className="p-6 space-y-4 border-navy-750">
            <div className="flex items-center justify-between pb-3 border-b border-navy-750">
              <div className="flex items-center gap-2.5">
                <Globe className="w-5 h-5 text-gold-400" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">المرحلة الثالثة: التدريب الموجّه عبر المتصفح</h3>
                  <p className="text-xs text-gray-400">استخدام أدوات المطور (DevTools) لفحص حركة الشبكة الحية</p>
                </div>
              </div>

              {webUrl && (
                <a href={webUrl} target="_blank" rel="noreferrer">
                  <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                    فتح تطبيق الويب
                  </Button>
                </a>
              )}
            </div>

            <ol className="space-y-3 text-xs text-gray-300 leading-relaxed pr-2 list-decimal list-inside">
              <li>
                <strong>فتح التطبيق التدريبي:</strong> انقر على زر «فتح تطبيق الويب» بالأعلى (أو عبر الرابط: <code className="font-mono text-gold-300">{webUrl || 'يتطلب تشغيل الجلسة أولاً'}</code>).
              </li>
              <li>
                <strong>فتح أدوات المطور:</strong> اضغط على مفتاح <kbd className="px-1.5 py-0.5 rounded bg-navy-950 border border-navy-700 font-mono text-[10px]">F12</kbd> أو انقر بزر الفأرة الأيمن واختر <strong>Inspect</strong>، ثم انتقل إلى تبويب <strong>Network</strong>.
              </li>
              <li>
                <strong>إعادة تحميل الصفحة:</strong> اضغط على <kbd className="px-1.5 py-0.5 rounded bg-navy-950 border border-navy-700 font-mono text-[10px]">Ctrl + R</kbd> لتسجيل الطلبات الحية في القائمة.
              </li>
              <li>
                <strong>اختيار طلب الصفحة الرئيسية:</strong> اختر أول طلب في القائمة يمثل المسار <code>/</code> أو <code>localhost</code>.
              </li>
              <li>
                <strong>تحديد الطريقة والمسار ورمز الحالة:</strong> في نافذة Headers ستجد <code>Request Method: GET</code>، و <code>Status Code: 200 OK</code>.
              </li>
              <li>
                <strong>فحص ترويسات الاستجابة:</strong> استعرض تبويب <strong>Response Headers</strong> ولاحظ ترويسة <code>Server: nginx</code>، و <code>X-Server-Engine: VCTP-Web-Core</code>.
              </li>
              <li>
                <strong>تحديد نوع المحتوى:</strong> لاحظ ترويسة <code>Content-Type: text/html</code> في الاستجابة.
              </li>
              <li>
                <strong>الانتقال إلى صفحة ثانية:</strong> انقر في الموقع على صفحة <code>/about.html</code> وقارن الطلب الجديد والترويسات مع الصفحة الرئيسية.
              </li>
            </ol>
          </Card>

          {/* Phase 4: Terminal Guide */}
          <Card variant="surface" className="p-6 space-y-4 border-navy-750">
            <div className="flex items-center justify-between pb-3 border-b border-navy-750">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-5 h-5 text-gold-400" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">المرحلة الرابعة: التدريب العملي عبر الطرفية</h3>
                  <p className="text-xs text-gray-400">استخدام أداة cURL داخل عقدة attacker-box لإجراء طلبات HTTP وفحص الردود</p>
                </div>
              </div>

              {existingSession && existingSession.status === 'RUNNING' && (
                <Link to={`/student/workspace/${existingSession.id}`}>
                  <Button variant="outline" size="sm" rightIcon={<Terminal className="w-3.5 h-3.5" />}>
                    دخول الطرفية
                  </Button>
                </Link>
              )}
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              افتح الطرفية التفاعلية لعقدة <code>attacker-box</code> ونفّذ الأوامر التالية لمخاطبة خادم <code>web-target</code> مباشرة عبر الشبكة المعزولة:
            </p>

            <div className="space-y-3.5">
              {[
                {
                  cmd: 'curl -i http://web-target:8080/',
                  desc: 'طلب GET مع تضمين ترويسات الاستجابة كاملة (-i) متبوعة بجسم صفحة HTML.',
                },
                {
                  cmd: 'curl -I http://web-target:8080/',
                  desc: 'طلب من نوع HEAD لجلب ترويسات الاستجابة فقط (-I) دون تحميل جسم الصفحة.',
                },
                {
                  cmd: 'curl -i http://web-target:8080/challenge.html',
                  desc: 'جلب صفحة التحدي المستقل وفحص ترويسة X-Lab-Challenge الخاصة بها.',
                },
                {
                  cmd: 'curl -i http://web-target:8080/api/status.json',
                  desc: 'طلب نقطة استجابة JSON وملاحظة نوع المحتوى application/json.',
                },
              ].map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-gray-400">{item.desc}</span>
                    <button
                      onClick={() => handleCopy(item.cmd)}
                      className="text-gray-400 hover:text-white p-1"
                      title="نسخ الأمر"
                    >
                      {copiedSnippet === item.cmd ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <code
                    className="block font-mono text-xs text-gold-400 font-bold select-all bg-navy-900 p-2 rounded border border-navy-750"
                    style={{ direction: 'ltr', textAlign: 'left' }}
                  >
                    {item.cmd}
                  </code>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          7. TAB 4: INDEPENDENT CHALLENGE & EVALUATION (المرحلة الخامسة)
          ──────────────────────────────────────────────────────────── */}
      {activeTab === 'challenge' && (
        <div className="space-y-6">
          {/* Evaluation Results Card if previous submission exists */}
          {evaluation && (
            <Card variant="cyber" className="p-5 bg-navy-950 border-gold-500/40 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-navy-800">
                <div className="flex items-center gap-2.5">
                  <Award className="w-5 h-5 text-gold-400" />
                  <div>
                    <h3 className="text-base font-bold text-white">نتيجة تقييم إثبات الإنجاز</h3>
                    <p className="text-xs text-gray-400 font-mono">
                      المحاولة #{evaluation.attempt_number || 1} &bull; المسجلة بتاريخ: {new Date(evaluation.submitted_at).toLocaleString('ar-SA')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-left font-mono">
                    <span className="text-2xl font-extrabold text-gold-400">
                      {evaluation.score}
                    </span>
                    <span className="text-xs text-gray-400"> / {evaluation.max_score || 10.0}</span>
                  </div>

                  <Badge variant={evaluation.passed ? 'running' : 'danger'} size="sm">
                    {evaluation.passed ? 'اجتياز معتمد (Passed)' : 'بحاجة لإعادة المحاولة'}
                  </Badge>
                </div>
              </div>

              {/* Breakdown */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-gray-300">الملاحظات التقييمية لكل معيار:</h4>
                {evaluation.breakdown?.map((item: any, idx: number) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-3 ${
                      item.is_correct
                        ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-950/20 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="font-bold block text-white">{item.criterion}</span>
                      <p className="text-[11px] text-gray-300 leading-relaxed">{item.feedback}</p>
                    </div>
                    <span className="font-mono font-bold text-xs shrink-0">
                      {item.score} / {item.max_score}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Submission Form */}
          <Card variant="surface" className="p-6 space-y-5 border-navy-750">
            <div className="flex items-center justify-between pb-3 border-b border-navy-750">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-gold-400" />
                <div>
                  <h3 className="text-base font-bold text-white">المرحلة الخامسة: التحدي المستقل وإثبات الإنجاز</h3>
                  <p className="text-xs text-gray-400">
                    أجب عن الأسئلة العملية أدناه استناداً إلى فحص صفحة <code>/challenge.html</code> (الدرجة الإجمالية: 10 درجات)
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono text-gold-400 font-bold bg-navy-950 px-3 py-1 rounded border border-navy-750">
                10 Points Total
              </span>
            </div>

            {submitError && (
              <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitChallenge} className="space-y-5">
              {/* Question 1: Method & Path (2 pts) */}
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white">
                    1. طريقة HTTP والمسار المطلوب لصفحة التحدي:
                  </label>
                  <span className="text-[10px] font-mono text-gold-400">2 نقطة</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">طريقة HTTP (Request Method):</span>
                    <input
                      type="text"
                      placeholder="مثال: GET"
                      value={answers.http_method}
                      onChange={(e) => setAnswers({ ...answers, http_method: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">المسار المطلوب (Request Path):</span>
                    <input
                      type="text"
                      placeholder="مثال: /challenge.html"
                      value={answers.request_path}
                      onChange={(e) => setAnswers({ ...answers, request_path: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                </div>
              </div>

              {/* Question 2: Status Code & Explanation (2 pts) */}
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white">
                    2. رمز حالة HTTP المستلم ودلالته:
                  </label>
                  <span className="text-[10px] font-mono text-gold-400">2 نقطة</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">رمز الحالة (Status Code):</span>
                    <input
                      type="text"
                      placeholder="مثال: 200"
                      value={answers.status_code}
                      onChange={(e) => setAnswers({ ...answers, status_code: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[11px] text-gray-400 block mb-1">تفسير ودلالة الرمز:</span>
                    <input
                      type="text"
                      placeholder="مثال: نجاح معالجة الطلب وإرجاع المحتوى"
                      value={answers.status_explanation}
                      onChange={(e) => setAnswers({ ...answers, status_explanation: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-gold-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Question 3: Response Headers (2 pts) */}
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white">
                    3. استخراج ترويستين من استجابة خادم الويب:
                  </label>
                  <span className="text-[10px] font-mono text-gold-400">2 نقطة</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">الترويسة الأولى (Header 1):</span>
                    <input
                      type="text"
                      placeholder="مثال: X-Lab-Challenge أو Content-Type"
                      value={answers.header_name_1}
                      onChange={(e) => setAnswers({ ...answers, header_name_1: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">الترويسة الثانية (Header 2):</span>
                    <input
                      type="text"
                      placeholder="مثال: Server أو Cache-Control"
                      value={answers.header_name_2}
                      onChange={(e) => setAnswers({ ...answers, header_name_2: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                </div>
              </div>

              {/* Question 4: Terminal Command & Evidence (2 pts) */}
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white">
                    4. أمر الطرفية المنفذ والدليل المستخرج من الاستجابة:
                  </label>
                  <span className="text-[10px] font-mono text-gold-400">2 نقطة</span>
                </div>
                <div className="space-y-2.5 pt-1">
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">أمر curl المنفذ في الطرفية:</span>
                    <input
                      type="text"
                      placeholder="curl -i http://web-target:8080/challenge.html"
                      value={answers.terminal_command}
                      onChange={(e) => setAnswers({ ...answers, terminal_command: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-400 block mb-1">الدليل الفني المستخرج من الناتج:</span>
                    <input
                      type="text"
                      placeholder="مثال: HTTP/1.1 200 OK أو X-Lab-Challenge: LAB-01-HTTP-Analysis"
                      value={answers.terminal_evidence}
                      onChange={(e) => setAnswers({ ...answers, terminal_evidence: e.target.value })}
                      required
                      className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 font-mono focus:border-gold-500 focus:outline-none"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    />
                  </div>
                </div>
              </div>

              {/* Question 5: Comparison & Conclusion (2 pts) */}
              <div className="p-4 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-bold text-white">
                    5. مقارنة طلب المتصفح مع الطرفية وصياغة الاستنتاج:
                  </label>
                  <span className="text-[10px] font-mono text-gold-400">2 نقطة</span>
                </div>
                <div>
                  <span className="text-[11px] text-gray-400 block mb-1">
                    صف باختصار ما حدث بين المتصفح والخادم وكيف تختلف رؤية المتصفح عن الطرفية:
                  </span>
                  <textarea
                    rows={3}
                    placeholder="يقوم المتصفح بترجمة كود الـ HTML وتطبيق الـ CSS بصرياً، بينما تظهر الطرفية عبر curl النص الخام للترويسات والاستجابة دون معالجة رسومية..."
                    value={answers.conclusion}
                    onChange={(e) => setAnswers({ ...answers, conclusion: e.target.value })}
                    required
                    className="w-full bg-navy-900 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-gold-500 focus:outline-none leading-relaxed"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center justify-between">
                <span className="text-[11px] text-gray-400">
                  سيتم التحقق وتصحيح الإجابات آلياً من الخادم وتسجيل النتيجة فورياً في ملفك الأكاديمي.
                </span>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={submitting}
                  leftIcon={<Send className="w-4 h-4 text-navy-950" />}
                  className="shadow-gold-sm px-6 font-bold"
                >
                  إرسال إثبات الإنجاز للتقييم
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* ────────────────────────────────────────────────────────────
          8. MODALS (CANCEL QUEUED LAB & STOP SESSION)
          ──────────────────────────────────────────────────────────── */}
      {/* Cancel Queued Lab Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="تأكيد إلغاء طلب المختبر من الطابور"
        description="هل أنت متأكد من رغبتك في إلغاء حجز المختبر والخروج من طابور الانتظار؟"
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-300 leading-relaxed">
            سيؤدي تأكيد الإلغاء إلى تحرير مكانك في طابور الانتظار وتحديث ترتيب باقي الطلاب تلقائياً. يمكنك لاحقاً طلب تشغيل المختبر مجدداً في أي وقت.
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy-750">
            <Button variant="ghost" size="sm" onClick={() => setCancelModalOpen(false)}>
              تراجع
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={cancelling}
              onClick={handleCancelQueuedSession}
            >
              تأكيد إلغاء الطلب
            </Button>
          </div>
        </div>
      </Modal>

      {/* Stop Running Session Modal */}
      <Modal
        isOpen={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title="تأكيد إنهاء جلسة المختبر"
        description="هل أنت متأكد من رغبتك في إيقاف الجلسة وحذف الحاويات؟"
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-300 leading-relaxed">
            سيؤدي إنهاء الجلسة إلى إيقاف حاويات التمرين وتنظيف موارد الشبكة المعزولة فورًا.
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy-750">
            <Button variant="ghost" size="sm" onClick={() => setStopModalOpen(false)}>
              تراجع
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={stopping}
              onClick={handleStopRunningSession}
            >
              تأكيد الإنهاء والتنظيف
            </Button>
          </div>
        </div>
      </Modal>

      {/* Provisioning Progress Modal */}
      <Modal
        isOpen={provisionModalOpen}
        onClose={() => {
          if (provisionStatus === 'RUNNING' || provisionError) {
            setProvisionModalOpen(false);
          }
        }}
        title="تجهيز بيئة مختبر LAB-01 المعزولة"
        description="جاري إنشاء الحاويات والشبكة المعزولة وتجهيز الطرفية وموقع الويب."
      >
        <div className="space-y-4">
          {provisionError ? (
            <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="font-bold">تعذر إكمال التجهيز</span>
              </div>
              <p>{provisionError}</p>
              <div className="pt-2 flex justify-end">
                <Button variant="outline" size="sm" onClick={() => setProvisionModalOpen(false)}>
                  إغلاق
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Stepper */}
              <div className="space-y-2.5 text-xs font-mono">
                <div
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-all ${
                    provisionStep >= 2
                      ? 'bg-navy-950/80 border-gold-500/40'
                      : 'bg-navy-950/40 border-navy-800 text-gray-500'
                  }`}
                >
                  {provisionStep > 2 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : provisionStep === 2 ? (
                    <Loader2 className="w-4 h-4 text-gold-400 animate-spin shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-gray-600 shrink-0" />
                  )}
                  <span className={provisionStep >= 2 ? 'text-gray-200' : 'text-gray-500'}>
                    1. تسجيل الطلب والترتيب في طابور الحجز المركزي
                  </span>
                </div>

                <div
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-all ${
                    provisionStep >= 3
                      ? 'bg-navy-950/80 border-gold-500/40'
                      : 'bg-navy-950/40 border-navy-800 text-gray-500'
                  }`}
                >
                  {provisionStep > 3 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : provisionStep === 3 ? (
                    <Loader2 className="w-4 h-4 text-gold-400 animate-spin shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-gray-600 shrink-0" />
                  )}
                  <span className={provisionStep >= 3 ? 'text-gray-200' : 'text-gray-500'}>
                    2. إنشاء شبكة Docker المعزولة وإطلاق حاويات Target وAttacker
                  </span>
                </div>

                <div
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-all ${
                    provisionStep >= 4
                      ? 'bg-navy-950/80 border-emerald-500/40'
                      : 'bg-navy-950/40 border-navy-800 text-gray-500'
                  }`}
                >
                  {provisionStep >= 4 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-gray-600 shrink-0" />
                  )}
                  <span className={provisionStep >= 4 ? 'text-emerald-400 font-bold' : 'text-gray-500'}>
                    3. البيئة جاهزة للعمل: الطرفية وتطبيق الويب التدريبي متاحان
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-navy-750">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelQueuedSession}
                  loading={cancelling}
                  className="text-rose-400 hover:text-rose-300"
                >
                  إلغاء الطلب من الطابور
                </Button>

                <span className="text-[11px] text-gray-400 font-mono">
                  الحالة: <span className="text-gold-400">{provisionStatus}</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
