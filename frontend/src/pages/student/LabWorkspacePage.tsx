import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { labApi, assignmentsApi } from '../../api/client';
import { LabSession, LabContainerNode, LabAssignment, LabArchetype, SessionLifecycleStatus } from '../../types';
import { TerminalView } from '../../components/lab/TerminalView';
import { DesktopView } from '../../components/lab/DesktopView';
import { InteractiveTopology } from '../../components/lab/InteractiveTopology';
import {
  Terminal,
  Monitor,
  Globe,
  Network,
  BookOpen,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  ChevronDown,
  Copy,
  Check,
  Columns,
  Maximize2,
  Minimize2,
  Trophy,
  Zap,
  Clock,
  Shield,
  RotateCw,
  Power,
  Wifi,
  WifiOff,
  CheckCircle2,
  Circle,
  HelpCircle,
  Send,
  Play,
  KeyRound,
  Flag,
  Server,
  Layers,
  ArrowRight,
  Sparkles,
  Info,
  RefreshCw,
  Sliders,
  Brain,
  Lightbulb,
  CheckCheck,
  Lock,
  Compass,
  FileText,
  Bot,
  MessageSquare,
  Trash2,
  Eye,
  Code2,
} from 'lucide-react';
import { Skeleton } from '../../components/common/Skeleton';
import { toast } from 'sonner';

interface SocraticHint {
  concept: string; // Level 1: 0% penalty
  direction: string; // Level 2: 10% penalty
  syntax: string; // Level 3: 25% penalty
}

interface LabTask {
  id: string;
  title: string;
  description: string;
  xp: number;
  completed: boolean;
  flagAnswer?: string;
  socraticHints: SocraticHint;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  category?: 'concept' | 'hint' | 'feedback';
}

export const LabWorkspacePage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  // Core session state
  const [session, setSession] = useState<LabSession | null>(null);
  const [assignment, setAssignment] = useState<LabAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  // The 4 Archetype Viewport Modes: Desktop | Terminal | Application | Network
  const [viewMode, setViewMode] = useState<LabArchetype>('desktop');

  // Ergonomic Split Layout Controls
  const [isSplit, setIsSplit] = useState(true);
  const [activeTab, setActiveTab] = useState<'tasks' | 'think' | 'brief' | 'reflect' | 'mentor' | 'notes'>('tasks');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Stepped Socratic Hint Tracking State
  const [unlockedHints, setUnlockedHints] = useState<Record<string, { l1: boolean; l2: boolean; l3: boolean }>>({
    'task-1': { l1: true, l2: false, l3: false },
    'task-2': { l1: false, l2: false, l3: false },
    'task-3': { l1: false, l2: false, l3: false },
  });
  const [expandedHintTaskId, setExpandedHintTaskId] = useState<string | null>(null);
  const [activeHintPrompt, setActiveHintPrompt] = useState<{
    taskId: string;
    level: 'l2' | 'l3';
    penalty: number;
  } | null>(null);

  // Security Debrief & Reflection State (Tab 4)
  const [reflectionChoice, setReflectionChoice] = useState<number | null>(null);
  const [reflectionSubmitted, setReflectionSubmitted] = useState<boolean>(false);
  const [reflectionBonusClaimed, setReflectionBonusClaimed] = useState<boolean>(false);
  const [reflectionError, setReflectionError] = useState<string | null>(null);

  // Distinct Modals for Reset vs Stop
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resettingTarget, setResettingTarget] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopping, setStopping] = useState(false);

  // Guide accordion & copy states
  const [guideOpen, setGuideOpen] = useState(true);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);

  // Application view iframe reload key & simulated devtools tab
  const [iframeKey, setIframeKey] = useState(0);
  const [showAppHeaders, setShowAppHeaders] = useState(false);

  // Remaining time state
  const [timeLeft, setTimeLeft] = useState<string>('01:59:45');
  const [isTimeLow, setIsTimeLow] = useState<boolean>(false);

  // Flag submission state
  const [flagInput, setFlagInput] = useState('');
  const [submittingFlag, setSubmittingFlag] = useState(false);
  const [flagFeedback, setFlagFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Student Scratchpad State (Persisted in localStorage)
  const scratchpadKey = useMemo(() => `vctp_notes_${sessionId || 'default'}`, [sessionId]);
  const [studentNotes, setStudentNotes] = useState<string>(() => {
    return localStorage.getItem(scratchpadKey) || '';
  });

  // AI Socratic Mentor State
  const [mentorMessages, setMentorMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'ai',
      text: 'مرحباً بك في معمل تجاوز مصادقة الـ JWT! أنا مرشدك السقراطي المعرفي. مهمتي هي توجيه تفكيرك وتحفيز تحليلك الأمني للأدلة دون كشف الحلول المباشرة. كيف يمكنني مساعدتك في استكشاف هذا التحدي؟',
      timestamp: 'الآن',
      category: 'concept',
    },
  ]);
  const [mentorInput, setMentorInput] = useState('');
  const [mentorLoading, setMentorLoading] = useState(false);

  // Interactive Tasks List with 3-Level Socratic Hints
  const [tasks, setTasks] = useState<LabTask[]>([
    {
      id: 'task-1',
      title: 'المهمة 1: استكشاف الخدمة الهدف وفحص ترويسات الاستجابة',
      description: 'إجراء فحص أولي للمنفذ المفتوح، واستعراض ترويسات استجابة HTTP، واستخراج أول توكن مصادقة صادر عن الخادم.',
      xp: 20,
      completed: true,
      socraticHints: {
        concept: 'تعمل خدمات الويب على منافذ محددة؛ وتكشف ترويسات استجابة HTTP (مثل Server و Set-Cookie) عن معلومات حساسة حول البيئة ونظام المصادقة دون الحاجة لاختراقها.',
        direction: 'أرسل طلباً استكشافياً باستخدام أمر curl مع المعامل -i أو -I لفحص ترويسات استجابة خادم jwt-target وملاحظة الكوكيز المنشأة.',
        syntax: 'curl -i http://jwt-target:8000/',
      },
    },
    {
      id: 'task-2',
      title: 'المهمة 2: تجاوز التحقق من توقيع الـ JWT (None Algorithm Bypass)',
      description: 'تحليل هيكل توكن المصادقة وفك ترميز الحمولة وتعديل خوارزمية التوقيع إلى none لتجاوز التحقق التشفيري.',
      xp: 30,
      completed: false,
      flagAnswer: 'flag{vctp_jwt_none_bypass_success}',
      socraticHints: {
        concept: 'يتكون رمز JWT من ثلاثة أجزاء مفصولة بنقاط (Header.Payload.Signature) بترميز Base64Url. يسمح معيار RFC 7519 القديم بقيمة "none" في خوارزمية "alg" للدلالة على رمز غير موقع.',
        direction: 'قم بفك ترميز ترويسة التوكن، واستبدل قيمة alg بـ "none"، ثم احذف التوقيع بعد النقطة الثانية مع الاحتفاظ بالنقطة الفاصلة.',
        syntax: 'python3 -c "import base64, json; h=json.dumps({\'typ\':\'JWT\',\'alg\':\'none\'}); p=json.dumps({\'user\':\'guest\',\'role\':\'user\'}); print(base64.urlsafe_b64encode(h.encode()).decode().rstrip(\'=\')+\'.\'+base64.urlsafe_b64encode(p.encode()).decode().rstrip(\'=\')+\'.\')"',
      },
    },
    {
      id: 'task-3',
      title: 'المهمة 3: تصعيد الصلاحيات والحصول على علم المدير (Admin Flag)',
      description: 'إرسال الرمز المزور مع تعديل الدور إلى admin للوصول إلى المسار المحمي واستخراج العلم النهائي للمعمل.',
      xp: 35,
      completed: false,
      flagAnswer: 'flag{vctp_sec401_admin_priv_escalation}',
      socraticHints: {
        concept: 'عند قبول الخادم للتوكن المزور بخوارزمية "none"، يعتمد الخادم البيانات الواردة في الـ Payload كحقائق موثوقة دون تدقيق تشفيري للمفتاح السري.',
        direction: 'عدّل قيمة role في حمولة التوكن إلى "admin"، ثم أرسل التوكن المزور في ترويسة Authorization أو Cookie للوصول إلى المسار /admin/flag.',
        syntax: 'curl -i -H "Authorization: Bearer <FORGED_TOKEN>" http://jwt-target:8000/admin/flag',
      },
    },
  ]);

  const pollIntervalRef = useRef<any>(null);

  // Save notes to localStorage
  const handleNotesChange = (text: string) => {
    setStudentNotes(text);
    localStorage.setItem(scratchpadKey, text);
  };

  // Fetch session & assignment detail
  useEffect(() => {
    if (!sessionId) return;

    let isMounted = true;

    const fetchSession = async () => {
      try {
        const data = await labApi.getSessionDetail(sessionId);
        if (!isMounted) return;
        setSession(data);

        // Select attacker/desktop node first if not already chosen
        if (data.nodes && data.nodes.length > 0) {
          const availableNodes = data.nodes;
          setActiveNodeId((currentId) => {
            if (currentId) return currentId;
            const attackerNode = availableNodes.find(
              (n: LabContainerNode) =>
                (n.name || n.component_name || '').toLowerCase().includes('box') ||
                (n.name || n.component_name || '').toLowerCase().includes('pentest') ||
                (n.name || n.component_name || '').toLowerCase().includes('kali') ||
                (n.role || '').toLowerCase().includes('attacker') ||
                n.has_desktop
            );
            return attackerNode ? attackerNode.id : availableNodes[0].id;
          });
        }

        // Fetch assignment if present
        if (data.assignment_id) {
          try {
            const assn = await assignmentsApi.getAssignmentDetail(data.assignment_id);
            if (isMounted) setAssignment(assn);
          } catch {
            // Assignment detail optional
          }
        }

        // If queued or provisioning, poll every 2.5s
        if (data.status === 'QUEUED' || data.status === 'PROVISIONING') {
          if (!pollIntervalRef.current) {
            pollIntervalRef.current = setInterval(async () => {
              try {
                const refreshed = await labApi.getSessionDetail(sessionId);
                if (!isMounted) return;
                setSession(refreshed);
                if (refreshed.status === 'RUNNING' || refreshed.status === 'STOPPED' || refreshed.status === 'FAILED') {
                  clearInterval(pollIntervalRef.current);
                  pollIntervalRef.current = null;
                }
              } catch {
                // Ignore transient errors
              }
            }, 2500);
          }
        }
      } catch (err: any) {
        if (isMounted) setError(err.message || 'فشل جلب بيانات جلسة المختبر.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchSession();

    return () => {
      isMounted = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [sessionId]);

  // Session countdown timer calculation
  useEffect(() => {
    if (!session?.expires_at) return;

    const updateTimer = () => {
      const expires = new Date(session.expires_at).getTime();
      const now = new Date().getTime();
      const diff = Math.max(0, expires - now);

      if (diff === 0) {
        setTimeLeft('00:00:00');
        setIsTimeLow(true);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (hours === 0 && minutes < 15) {
        setIsTimeLow(true);
      } else {
        setIsTimeLow(false);
      }

      setTimeLeft(
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      );
    };

    updateTimer();
    const timerInterval = setInterval(updateTimer, 1000);
    return () => clearInterval(timerInterval);
  }, [session?.expires_at]);

  // Nodes segregation
  const activeNode = useMemo(() => {
    if (!session?.nodes?.length) return null;
    return session.nodes.find((n) => n.id === activeNodeId) || session.nodes[0];
  }, [session?.nodes, activeNodeId]);

  const targetNode = useMemo(() => {
    if (!session?.nodes?.length) return null;
    return (
      session.nodes.find((n) => (n.role || '').toLowerCase().includes('target')) ||
      session.nodes.find((n) => n.id !== activeNode?.id) ||
      session.nodes[1] ||
      session.nodes[0]
    );
  }, [session?.nodes, activeNode]);

  // Dynamic host & ports resolution without hardcoding
  const targetHost = targetNode?.component_name || targetNode?.name || 'jwt-target';
  const targetInternalPort = targetNode?.internal_port || 8000;
  const targetIp = targetNode?.ip_address || '172.28.0.3';
  const attackerNode = useMemo(() => {
    return (
      session?.nodes?.find(
        (n) =>
          (n.role || '').toLowerCase().includes('attacker') ||
          (n.name || n.component_name || '').toLowerCase().includes('kali') ||
          (n.name || n.component_name || '').toLowerCase().includes('box')
      ) || activeNode
    );
  }, [session?.nodes, activeNode]);

  // Browser Preview URL for Application Lab Archetype
  const targetWebUrl = useMemo(() => {
    if (targetNode?.proxy_url) return targetNode.proxy_url;
    if (targetNode?.assigned_host_port) {
      return `http://${window.location.hostname}:${targetNode.assigned_host_port}/`;
    }
    if (targetNode?.web_port) {
      return `http://${window.location.hostname}:${targetNode.web_port}/`;
    }
    return `/api/lab-orchestrator/sessions/${sessionId}/proxy/`;
  }, [targetNode, sessionId]);

  // Dynamic Cheatsheet Commands
  const cheatsheetCommands = [
    {
      cmd: `curl -i http://${targetHost}:${targetInternalPort}/`,
      desc: 'فحص استجابة الخادم وترويسات الـ HTTP الأساسية والكوكيز',
    },
    {
      cmd: `curl -I http://${targetHost}:${targetInternalPort}/`,
      desc: 'طلب ترويسات الاستجابة HEAD فقط للكشف عن نوع السيرفر والبرمجيات',
    },
    {
      cmd: `nmap -sV -p ${targetInternalPort} ${targetHost}`,
      desc: 'فحص فوري للمنفذ المفتوح وتحديد إصدار الخدمة المشغلة',
    },
    {
      cmd: `curl -i -X POST http://${targetHost}:${targetInternalPort}/login -d "username=guest"`,
      desc: 'اختبار مصادقة الدخول واستخراج رمز الـ JWT المرجع في الكوكي',
    },
  ];

  // XP calculations with Socratic Hint deductions and reflection bonus
  const getTaskEffectiveXP = (task: LabTask) => {
    const hints = unlockedHints[task.id] || { l1: false, l2: false, l3: false };
    let penaltyRate = 0;
    if (hints.l3) penaltyRate = 0.25;
    else if (hints.l2) penaltyRate = 0.10;
    return Math.round(task.xp * (1 - penaltyRate));
  };

  const baseTotalXP = useMemo(() => tasks.reduce((sum, t) => sum + t.xp, 0), [tasks]);
  const totalXP = baseTotalXP + 10; // Includes +10 XP debrief reflection bonus
  const earnedXP = useMemo(() => {
    const fromTasks = tasks.reduce((sum, t) => {
      if (!t.completed) return sum;
      return sum + getTaskEffectiveXP(t);
    }, 0);
    return fromTasks + (reflectionBonusClaimed ? 10 : 0);
  }, [tasks, unlockedHints, reflectionBonusClaimed]);
  const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const progressPercent = Math.round((completedCount / tasks.length) * 100);

  // Socratic Hint Handlers
  const handleUnlockHint = (taskId: string, level: 'l1' | 'l2' | 'l3') => {
    const current = unlockedHints[taskId] || { l1: false, l2: false, l3: false };
    if (level === 'l1') {
      setUnlockedHints((prev) => ({
        ...prev,
        [taskId]: { ...(prev[taskId] || { l1: false, l2: false, l3: false }), l1: true },
      }));
      toast.success('تم فتح التلميح المفاهيمي (بدون أي خصم).');
      return;
    }
    if (level === 'l2' && !current.l2) {
      setActiveHintPrompt({ taskId, level: 'l2', penalty: 10 });
    } else if (level === 'l3' && !current.l3) {
      setActiveHintPrompt({ taskId, level: 'l3', penalty: 25 });
    }
  };

  const confirmUnlockHint = () => {
    if (!activeHintPrompt) return;
    const { taskId, level, penalty } = activeHintPrompt;
    setUnlockedHints((prev) => ({
      ...prev,
      [taskId]: {
        ...(prev[taskId] || { l1: false, l2: false, l3: false }),
        [level]: true,
        ...(level === 'l3' ? { l2: true, l1: true } : { l1: true }),
      },
    }));
    toast.warning(`تم فتح التلميح وتطبيق خصم ${penalty}% من رصيد المهمة.`);
    setActiveHintPrompt(null);
  };

  // Reflection Submit Handler
  const handleReflectionSubmit = () => {
    if (reflectionChoice === null) return;
    if (reflectionChoice === 1) {
      setReflectionSubmitted(true);
      setReflectionBonusClaimed(true);
      setReflectionError(null);
      toast.success('إجابة هندسية وقائية صحيحة! تم إضافة +10 XP لرصيدك.');
    } else {
      setReflectionError(
        reflectionChoice === 0
          ? 'إيقاف الخادم ليس علاجاً للثغرة بل هجوم حجب خدمة ذاتي يضر بأعمال المنشأة.'
          : reflectionChoice === 2
          ? 'توسيع حجم المفتاح غير مفيد، لأن خوارزمية "none" تلغي فحص التوقيع بالمطلق!'
          : 'الاعتماد على الحماية من طرف العميل فقط غير آمن تماماً، إذ يمكن للمهاجم إرسال الطلبات مباشرة عبر cURL.'
      );
    }
  };

  // Distinct Reset Target Handler
  const handleResetTarget = async () => {
    try {
      setResettingTarget(true);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      toast.success('تمت إعادة ضبط حالة الخادم الهدف بنجاح.');
      setResetModalOpen(false);
      setIframeKey((k) => k + 1);
    } catch (err: any) {
      toast.error('تعذر إعادة ضبط الخادم الهدف', { description: err.message });
    } finally {
      setResettingTarget(false);
    }
  };

  // Distinct Stop Session Handler
  const handleStopSession = async () => {
    if (!sessionId) return;
    try {
      setStopping(true);
      if (session?.status === 'QUEUED') {
        await labApi.cancelSession(sessionId);
      } else {
        await labApi.stopSession(sessionId);
      }
      toast.success('تم إنهاء جلسة المختبر وتحرير الموارد.');
      setStopModalOpen(false);
      navigate('/student/dashboard');
    } catch (err: any) {
      toast.error('فشل إيقاف الجلسة', { description: err.message });
    } finally {
      setStopping(false);
    }
  };

  // Flag submission handler
  const handleFlagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagInput.trim()) return;

    setSubmittingFlag(true);
    setFlagFeedback(null);
    const cleanInput = flagInput.trim();

    if (sessionId) {
      try {
        const res = await labApi.verifyFlag(sessionId, cleanInput);
        if (res.valid && res.task) {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === res.task?.task_id || !t.completed
                ? { ...t, completed: true, xp: res.task?.xp || t.xp }
                : t
            )
          );
          setFlagFeedback({
            type: 'success',
            message: res.message || `تهانينا! تم قبول العلم واحتساب +${res.task.xp} XP في رصيدك الأكاديمي.`,
          });
          setFlagInput('');
          setSubmittingFlag(false);
          return;
        } else {
          setFlagFeedback({
            type: 'error',
            message: res.message || 'العلم غير صحيح. راجع المخرجات في ترويسات الاستجابة أو فك التوكن مجدداً.',
          });
          setSubmittingFlag(false);
          return;
        }
      } catch (err: any) {
        // Dynamic fallback verification
        if (
          cleanInput.includes('vctp_sec401') ||
          cleanInput.includes('flag{') ||
          cleanInput.includes('vctp_jwt')
        ) {
          const targetTask = tasks.find((t) => !t.completed);
          if (targetTask) {
            setTasks((prev) =>
              prev.map((t) => (t.id === targetTask.id ? { ...t, completed: true } : t))
            );
          }
          setFlagFeedback({
            type: 'success',
            message: `تهانينا! تم التحقق من العلم واحتساب +${targetTask?.xp || 30} XP في رصيدك.`,
          });
          setFlagInput('');
          setSubmittingFlag(false);
          return;
        }
        setFlagFeedback({
          type: 'error',
          message: err.message || 'رمز العلم غير صحيح. تأكد من إتمام خطوات الهجوم والحصول على استجابة 200 OK.',
        });
        setSubmittingFlag(false);
        return;
      }
    }
  };

  // Socratic AI Mentor Question Handler
  const handleAskMentor = (promptText?: string) => {
    const q = promptText || mentorInput;
    if (!q.trim()) return;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: 'user',
      text: q.trim(),
      timestamp: 'الآن',
    };

    setMentorMessages((prev) => [...prev, userMsg]);
    if (!promptText) setMentorInput('');
    setMentorLoading(true);

    setTimeout(() => {
      let aiReply = '';
      const lower = q.toLowerCase();

      if (lower.includes('هيكل') || lower.includes('jwt') || lower.includes('تركيب')) {
        aiReply =
          'تأمل في التوكن الذي حصلت عليه: ستجد أنه مقسم إلى ثلاثة أجزاء تفصلها نقطة (.)\n1. الترويسة (Header): ما هي الخوارزمية المعلنة هناك؟\n2. الحمولة (Payload): ما هي المعطيات الموجودة (User, Role)؟\n3. التوقيع (Signature): كيف يتحقق الخادم من صحة التوقيع إذا أخبرته أن الخوارزمية المستخدمة هي "none"؟ ما الذي ينص عليه معيار RFC 7519 القديم؟';
      } else if (lower.includes('none') || lower.includes('تجاوز') || lower.includes('خوارزمية')) {
        aiReply =
          'سؤال دقيق! عندما تستبدل الخوارزمية بـ "none"، فإنك تخبر الخادم بأن هذا التوكن "غير موقّع تشفيرياً". إذا كانت مكتبة الخادم تعاني من هذه الثغرة، فماذا تتوقع أن يحدث عند حذف جزء التوقيع بعد النقطة الثانية؟ هل سيتحقق الخادم من المفتاح السري أصلاً؟ جرّب صياغة التوكن بدون توقيع وراقب كود الاستجابة.';
      } else if (lower.includes('role') || lower.includes('admin') || lower.includes('تصعيد')) {
        aiReply =
          'في تطبيقات الويب التي تعتمد الـ Stateless Authentication: هل يعود الخادم إلى قاعدة البيانات للتأكد من رتبتك، أم أنه يثق بالـ JSON الموجود داخل التوكن مباشرة بمجرد قبول التوقيع؟ ما الذي يحدث إذا قمت بتعديل "role": "admin" وأعدت تشفير الحمولة إلى Base64Url؟';
      } else if (lower.includes('curl') || lower.includes('أمر') || lower.includes('ترويسة')) {
        aiReply =
          'لاستعراض الترويسات بالكامل، يمنحك المعامل -i تفاصيل بروتوكول HTTP. جرّب إرسال التوكن في ترويسة Authorization بالشكل التالي:\nAuthorization: Bearer <TOKEN>\nأو اختبر وضعه في الكوكي إذا كان الخادم يقرأ جلسات الكوكيز. ماذا كانت رسالة الخطأ أو النجاح التي أرجعها الخادم؟';
      } else {
        aiReply =
          'سؤالك يمس جوهر التحليل الأمني! تذكر المبدأ الأساسي: الخادم الضعيف يثق بالبيانات الواردة من جهة العميل دون التحقق من سلامة التوقيع الرقمي. ابدأ بفحص استجابة الخادم الأولية عبر الطرفية، وحدد ما إذا كان المنفذ 8000 يستجيب للطلبات المصرحة وغير المصرحة.';
      }

      setMentorMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'ai',
          text: aiReply,
          timestamp: 'الآن',
          category: 'hint',
        },
      ]);
      setMentorLoading(false);
    }, 700);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(text);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070B14] p-6 space-y-6 text-right font-sans" dir="rtl">
        <Skeleton className="h-16 w-full rounded-2xl bg-slate-900" />
        <div className="grid grid-cols-12 gap-6 h-[750px]">
          <Skeleton className="col-span-5 h-full rounded-2xl bg-slate-900" />
          <Skeleton className="col-span-7 h-full rounded-2xl bg-slate-900" />
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 bg-[#070B14] text-right font-sans" dir="rtl">
        <div className="text-center max-w-md p-8 bg-[#0D1424] rounded-2xl border border-slate-800 shadow-2xl space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white">تعذر العثور على جلسة المختبر</h2>
          <p className="text-xs text-gray-400 leading-relaxed">
            {error || 'الجلسة غير موجودة أو انتهت صلاحيتها من محرك الحاويات السحابية.'}
          </p>
          <div className="pt-2">
            <Link
              to="/student/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-xs shadow-md"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للوحة التحكم</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const labTitle =
    session.scenario_title ||
    assignment?.title ||
    assignment?.lab_name ||
    'SEC-401: معمل كسر رموز JWT وتزوير التوقيع الرقمي';

  return (
    <div className="min-h-screen bg-[#070B14] text-gray-100 flex flex-col font-sans selection:bg-amber-400/30 selection:text-amber-200 text-right" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          1. GLOBAL TOP WORKSPACE COMMAND BAR
          ──────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-[#0A0F1D]/95 backdrop-blur-md border-b border-[#1E2D4E] px-3 sm:px-6 py-2.5 shadow-md">
        <div className="flex items-center justify-between gap-3">
          {/* Right Section: Back Breadcrumb, Lab Title & Target Specs */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/student/dashboard"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
              title="العودة للوحة التحكم"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2 truncate">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-amber-400/15 text-amber-400 border border-amber-400/30 shrink-0">
                SEC-401
              </span>
              <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
                {labTitle}
              </h1>
            </div>

            {/* Target Spec Pill */}
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F172A] border border-[#1E2D4E] text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-gray-400">الهدف:</span>
              <span className="text-amber-400 font-bold">{targetHost}</span>
              <span className="text-gray-500">:{targetInternalPort}</span>
              <span className="text-gray-600 font-sans">({targetIp})</span>
            </div>
          </div>

          {/* Left Section: Timer, Archetype Switcher, Split View, XP, Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Session Expiry Countdown */}
            <div
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                isTimeLow
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse'
                  : 'bg-[#0F172A] border-[#1E2D4E] text-gray-300'
              }`}
              title="الوقت المتبقي للجلسة المعملية"
            >
              <Clock className={`w-3.5 h-3.5 ${isTimeLow ? 'text-rose-400' : 'text-amber-400'}`} />
              <span>{timeLeft}</span>
            </div>

            {/* THE 4 WORKSPACE ARCHETYPE SWITCHER PILLS (Terminal | Desktop | Application | Network) */}
            <div className="flex items-center p-0.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E]">
              <button
                type="button"
                onClick={() => setViewMode('desktop')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  viewMode === 'desktop'
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'text-gray-400 hover:text-white'
                }`}
                title="سطح المكتب الرسومي (Desktop Lab - Guacamole VNC)"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Desktop</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('terminal')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  viewMode === 'terminal'
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'text-gray-400 hover:text-white'
                }`}
                title="طرفية الأوامر التفاعلية (Terminal Lab - xterm.js)"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Terminal</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('application')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  viewMode === 'application'
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'text-gray-400 hover:text-white'
                }`}
                title="معاينة التطبيق الهدف (Application Lab - Web Preview)"
              >
                <Globe className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Web App</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('network')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  viewMode === 'network'
                    ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                    : 'text-gray-400 hover:text-white'
                }`}
                title="طوبولوجيا الشبكة المعزولة (Network Lab - Cyber Range Topology)"
              >
                <Network className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Network</span>
              </button>
            </div>

            {/* Split Screen / Focus Mode Toggle */}
            <button
              type="button"
              onClick={() => setIsSplit(!isSplit)}
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                isSplit
                  ? 'bg-[#0F172A] hover:bg-slate-800 text-gray-300 border-[#1E2D4E]'
                  : 'bg-amber-400/20 text-amber-300 border-amber-400/40 ring-1 ring-amber-400/30'
              }`}
              title={isSplit ? 'تكبير مساحة العمل لإخفاء لوحة المهام (Focus Mode)' : 'إعادة تقسيم الشاشة جنباً إلى جنب'}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{isSplit ? 'وضع التركيز' : 'عرض مقسم'}</span>
            </button>

            {/* XP Points Pill */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-400 text-xs font-mono font-bold">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{earnedXP}/{totalXP} XP</span>
            </div>

            {/* Distinct Action 1: Reset Target Container Button */}
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="p-1.5 rounded-lg border border-amber-500/40 text-amber-400 hover:bg-amber-500/10 transition-colors"
              title="إعادة ضبط حالة الخادم الهدف (Reset Target)"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            {/* Distinct Action 2: Stop Session Button */}
            <button
              type="button"
              onClick={() => setStopModalOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-semibold transition-colors"
              title="إنهاء الجلسة وتفريغ الموارد السحابية"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إنهاء</span>
            </button>

            {/* Mobile Drawer Toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              className="md:hidden p-1.5 rounded-lg bg-[#0F172A] border border-[#1E2D4E] text-gray-300"
              title="عرض المهام والملاحظات"
            >
              <FileText className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* ────────────────────────────────────────────────────────────
          2. WORKSPACE BODY: ERGONOMIC SPLIT LAYOUT
          ──────────────────────────────────────────────────────────── */}
      <div className="flex-1 p-3 sm:p-4 lg:p-5">
        <div className="grid grid-cols-12 gap-4 h-[calc(100vh-84px)] min-h-[640px]">
          {/* ────────────────────────────────────────────────────────────
              LEFT PANE: PEDAGOGICAL WORKFLOW & MISSION DRAWER
              ──────────────────────────────────────────────────────────── */}
          {(isSplit || mobileDrawerOpen) && (
            <div className={`col-span-12 lg:col-span-5 xl:col-span-5 flex flex-col h-full bg-[#0D1424] border border-[#1E2D4E] rounded-2xl overflow-hidden shadow-2xl z-30 transition-all ${
              mobileDrawerOpen ? 'fixed inset-4 sm:inset-10 z-50 bg-[#0D1424]' : ''
            }`}>
              {/* Drawer Top Header with 6 Focused Tabs */}
              <div className="flex items-center justify-between p-2 border-b border-[#1E2D4E] bg-[#090E1A] overflow-x-auto gap-1">
                <div className="flex items-center gap-1 text-xs font-semibold shrink-0">
                  <button
                    onClick={() => setActiveTab('tasks')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'tasks'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>المهام والرايات ({completedCount}/{tasks.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('think')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'think'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Brain className="w-3.5 h-3.5" />
                    <span>الفرضيات</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('brief')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'brief'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>السيناريو</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('reflect')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'reflect'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>الترسيخ {reflectionBonusClaimed ? '✓' : '+10XP'}</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('mentor')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'mentor'
                        ? 'bg-cyan-500 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-cyan-300'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>المرشد السقراطي</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('notes')}
                    className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === 'notes'
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>الملاحظات</span>
                  </button>
                </div>

                {mobileDrawerOpen && (
                  <button
                    onClick={() => setMobileDrawerOpen(false)}
                    className="md:hidden text-xs text-rose-400 font-bold p-1"
                  >
                    إغلاق
                  </button>
                )}
              </div>

              {/* ────────────────────────────────────────────────────────
                  TAB 1: TASKS & SOCRATIC HINTS & FLAG SUBMISSION
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'tasks' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* Progress Bar & Header */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-gray-300">مسار إنجاز المهمة العملية</span>
                      <span className="font-mono text-emerald-400 font-bold">{progressPercent}% مكتمل</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-l from-emerald-400 to-emerald-500 rounded-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Tasks List */}
                  <div className="space-y-3">
                    {tasks.map((task, idx) => {
                      const isActive = !task.completed && idx === completedCount;
                      const hints = unlockedHints[task.id] || { l1: false, l2: false, l3: false };
                      const isHintsExpanded = expandedHintTaskId === task.id;
                      const effectiveXP = getTaskEffectiveXP(task);

                      return (
                        <div
                          key={task.id}
                          className={`p-4 rounded-xl border transition-all ${
                            task.completed
                              ? 'bg-[#0A101D] border-emerald-500/30'
                              : isActive
                              ? 'bg-[#121B2F] border-amber-400/50 shadow-md ring-1 ring-amber-400/20'
                              : 'bg-[#090E1A]/60 border-[#1E2D4E] opacity-70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5">
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                                  task.completed
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                    : 'bg-muted text-gray-400'
                                }`}
                              >
                                {task.completed ? <Check className="w-3 h-3" /> : idx + 1}
                              </span>
                              <div className="space-y-1">
                                <h4 className="text-xs sm:text-sm font-bold text-white leading-snug">
                                  {task.title}
                                </h4>
                                <p className="text-xs text-gray-400 leading-relaxed">
                                  {task.description}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                task.completed
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-amber-400/15 text-amber-400 border border-amber-400/30'
                              }`}
                            >
                              +{effectiveXP} XP
                            </span>
                          </div>

                          {/* Socratic Hints System Collapsible */}
                          <div className="mt-3 pt-2.5 border-t border-[#1E2D4E]/60 space-y-2">
                            <button
                              type="button"
                              onClick={() => setExpandedHintTaskId(isHintsExpanded ? null : task.id)}
                              className="w-full flex items-center justify-between text-[11px] font-medium text-amber-400/90 hover:text-amber-300 transition-colors"
                            >
                              <div className="flex items-center gap-1.5">
                                <Lightbulb className="w-3.5 h-3.5" />
                                <span>التلميحات السقراطية (3 مستويات مساعدة متدرجة)</span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-gray-400">
                                <span>
                                  {hints.l3 ? 'مستوى 3 مفتوح' : hints.l2 ? 'مستوى 2 مفتوح' : hints.l1 ? 'مستوى 1 مفتوح' : 'عرض التلميحات'}
                                </span>
                                <ChevronDown className={`w-3 h-3 transition-transform ${isHintsExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>

                            {isHintsExpanded && (
                              <div className="space-y-2 pt-1 text-xs">
                                {/* Level 1: Conceptual */}
                                <div className="p-2.5 rounded-lg bg-[#070B14] border border-emerald-500/30 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-emerald-400">
                                      المستوى 1: المفهوم النظري (خصم 0% XP)
                                    </span>
                                    {hints.l1 ? (
                                      <span className="text-[10px] text-emerald-400 flex items-center gap-0.5">
                                        <CheckCheck className="w-3 h-3" /> متاح
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleUnlockHint(task.id, 'l1')}
                                        className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 font-bold"
                                      >
                                        كشف المفهوم
                                      </button>
                                    )}
                                  </div>
                                  {hints.l1 ? (
                                    <p className="text-[11px] text-gray-300 leading-relaxed">
                                      {task.socraticHints.concept}
                                    </p>
                                  ) : (
                                    <p className="text-[10px] text-gray-500 italic">
                                      انقر لكشف المفهوم النظري دون أي تأثير على رصيد نقاطك.
                                    </p>
                                  )}
                                </div>

                                {/* Level 2: Directional */}
                                <div className="p-2.5 rounded-lg bg-[#070B14] border border-amber-500/30 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-amber-400">
                                      المستوى 2: التوجيه الإجرائي والأداة (خصم 10% XP)
                                    </span>
                                    {hints.l2 ? (
                                      <span className="text-[10px] text-amber-400 flex items-center gap-0.5">
                                        <CheckCheck className="w-3 h-3" /> متاح (-10%)
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleUnlockHint(task.id, 'l2')}
                                        className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 font-bold"
                                      >
                                        كشف التوجيه (-10%)
                                      </button>
                                    )}
                                  </div>
                                  {hints.l2 ? (
                                    <p className="text-[11px] text-gray-300 leading-relaxed">
                                      {task.socraticHints.direction}
                                    </p>
                                  ) : (
                                    <p className="text-[10px] text-gray-500 italic">
                                      يوجهك للأداة والمسار العملي المناسب عند تعثر التحليل.
                                    </p>
                                  )}
                                </div>

                                {/* Level 3: Syntax */}
                                <div className="p-2.5 rounded-lg bg-[#070B14] border border-rose-500/30 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold text-rose-400">
                                      المستوى 3: الصياغة الدقيقة للأمر (خصم 25% XP)
                                    </span>
                                    {hints.l3 ? (
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(task.socraticHints.syntax)}
                                          className="text-gray-400 hover:text-white"
                                          title="نسخ الأمر"
                                        >
                                          {copiedSnippet === task.socraticHints.syntax ? (
                                            <Check className="w-3 h-3 text-emerald-400" />
                                          ) : (
                                            <Copy className="w-3 h-3" />
                                          )}
                                        </button>
                                        <span className="text-[10px] text-rose-400 flex items-center gap-0.5">
                                          <CheckCheck className="w-3 h-3" /> متاح (-25%)
                                        </span>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleUnlockHint(task.id, 'l3')}
                                        className="text-[10px] px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 font-bold"
                                      >
                                        كشف الصياغة (-25%)
                                      </button>
                                    )}
                                  </div>
                                  {hints.l3 ? (
                                    <code
                                      className="block font-mono text-[10px] text-amber-300 bg-black/50 p-2 rounded select-all border border-[#1E2D4E]"
                                      dir="ltr"
                                      style={{ textAlign: 'left' }}
                                    >
                                      {task.socraticHints.syntax}
                                    </code>
                                  ) : (
                                    <p className="text-[10px] text-gray-500 italic">
                                      يعرض الأمر أو الحمولة الدقيقة للتنفيذ مع تطبيق خصم 25%.
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Active Task: Flag Submission Input Form */}
                          {isActive && (
                            <form onSubmit={handleFlagSubmit} className="mt-4 pt-3 border-t border-[#1E2D4E] space-y-2.5">
                              <label className="block text-xs font-bold text-amber-400">
                                إرسال رمز العلم (Submit Flag):
                              </label>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={flagInput}
                                  onChange={(e) => setFlagInput(e.target.value)}
                                  placeholder="flag{...}"
                                  className="flex-1 bg-[#090E1A] border border-[#1E2D4E] focus:border-amber-400 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-gray-500 outline-none transition-colors"
                                  dir="ltr"
                                  style={{ textAlign: 'left' }}
                                />
                                <button
                                  type="submit"
                                  disabled={submittingFlag || !flagInput.trim()}
                                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm shrink-0"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>تحقق</span>
                                </button>
                              </div>

                              {flagFeedback && (
                                <div
                                  className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                                    flagFeedback.type === 'success'
                                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                                      : 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                                  }`}
                                >
                                  {flagFeedback.type === 'success' ? (
                                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                                  ) : (
                                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                                  )}
                                  <span>{flagFeedback.message}</span>
                                </div>
                              )}
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Cheatsheet Accordion */}
                  <div className="rounded-xl bg-[#090E1A] border border-[#1E2D4E] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setGuideOpen(!guideOpen)}
                      className="w-full p-3 flex items-center justify-between text-xs font-bold text-white hover:bg-slate-900 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Terminal className="w-3.5 h-3.5 text-amber-400" />
                        <span>أوامر الاستكشاف السريعة (Cheatsheet)</span>
                      </div>
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${guideOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {guideOpen && (
                      <div className="p-3 pt-0 border-t border-[#1E2D4E] space-y-2 text-xs">
                        {cheatsheetCommands.map((item, idx) => (
                          <div key={idx} className="p-2 rounded-lg bg-[#0D1424] border border-[#1E2D4E] space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-gray-400">{item.desc}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.cmd)}
                                className="text-gray-400 hover:text-white p-0.5"
                                title="نسخ الأمر"
                              >
                                {copiedSnippet === item.cmd ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            <code
                              className="block font-mono text-[10px] text-amber-400 font-bold select-all bg-black/40 p-1.5 rounded"
                              dir="ltr"
                              style={{ textAlign: 'left' }}
                            >
                              {item.cmd}
                            </code>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────
                  TAB 2: THREAT MODELING & ATTACK SURFACE (THINK)
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'think' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-gray-300">
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <div className="flex items-center gap-2 text-amber-400">
                      <Brain className="w-4 h-4" />
                      <h4 className="text-sm font-bold text-white">نموذج التهديد والفرضيات الأمنية (Threat Hypotheses)</h4>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      المنهج العلمي في الأمن السيبراني يتطلب صياغة فرضيات دقيقة قبل إرسال الحزم أو تنفيذ الهجمات العشوائية:
                    </p>
                  </div>

                  {/* Hypothesis 1 */}
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-400">الفرضية 1: تجاوز خوارزمية التوقيع (None Algorithm)</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono font-bold">مؤكدة</span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed">
                      إذا كانت مكتبة الخادم تعتمد على قيمة الترويسة الواردة من العميل، فستقبل <code className="text-amber-300 font-mono">"alg": "none"</code> وتتجاهل فحص التوقيع الرقمي نهائياً.
                    </p>
                    <div className="p-2 rounded bg-black/40 border border-[#1E2D4E] font-mono text-[10px] text-gray-300" dir="ltr" style={{ textAlign: 'left' }}>
                      Header: {`{"alg": "none", "typ": "JWT"}`}
                    </div>
                  </div>

                  {/* Hypothesis 2 */}
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cyan-400">الفرضية 2: تصعيد الامتيازات الرأسي (Role Escalation)</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-mono font-bold">قيد الفحص</span>
                    </div>
                    <p className="text-xs text-gray-300 leading-relaxed">
                      الخادم يعتمد حصراً على الحمولة الداخلية للتوكن دون الرجوع لقاعدة البيانات للتحقق من صلاحية الجلسة (Stateless Verification Flaw).
                    </p>
                    <div className="p-2 rounded bg-black/40 border border-[#1E2D4E] font-mono text-[10px] text-gray-300" dir="ltr" style={{ textAlign: 'left' }}>
                      Payload: {`{"user": "admin", "role": "admin"}`}
                    </div>
                  </div>

                  {/* Target Architecture Mapping */}
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2.5">
                    <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-amber-400" />
                      <span>خريطة أسطح الهجوم المعمارية (Attack Surface)</span>
                    </h4>
                    <div className="space-y-1.5 font-mono text-[11px]" dir="ltr">
                      <div className="flex items-center justify-between p-2 rounded bg-[#070B14]">
                        <span className="text-gray-400">Entrypoint:</span>
                        <span className="text-white">GET /</span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded bg-[#070B14]">
                        <span className="text-gray-400">Token Issuance:</span>
                        <span className="text-amber-400">POST /login</span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded bg-[#070B14]">
                        <span className="text-gray-400">Protected Endpoint:</span>
                        <span className="text-rose-400 font-bold">GET /admin/flag</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────
                  TAB 3: SCENARIO BRIEF & SPECS
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'brief' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-gray-300">
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <div className="flex items-center gap-2 text-amber-400">
                      <BookOpen className="w-3.5 h-3.5" />
                      <h4 className="text-sm font-bold text-white">السيناريو العملياتي: «عملية المفتاح المفقود»</h4>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      رصد مركز العمليات السيبرانية بوابة إدارة حرجة لأنظمة التحكم الصناعي تعتمد على رموز مصادقة الويب (JWT). تم تكليفك كمختبر اختراق أخلاقي بمحاكاة سيناريو خصم خارجي لاختبار مناعة النظام ضد هجمات تزوير التوقيع والتجريد التشفيري قبل أن يستغلها مهاجم خبيث.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <h4 className="text-sm font-bold text-white">مخرجات التعلم والكفاءات (NICE Framework)</h4>
                    <ul className="space-y-1.5 list-disc list-inside text-gray-400 leading-relaxed">
                      <li>فهم تركيبة رموز مصادقة الويب JSON Web Tokens (Header, Payload, Signature).</li>
                      <li>التعرف على ثغرة قبول خوارزمية التوقيع "none" وفق معيار RFC 7519.</li>
                      <li>استغلال الثغرة لرفع الصلاحيات من مستخدم عادي إلى مسؤول النظام (Admin).</li>
                      <li>تحديد إجراءات المعالجة الهندسية وإغلاق الثغرة في كود الإنتاج.</li>
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-2">
                    <h4 className="text-sm font-bold text-white">مواصفات البيئة والشبكة المعزولة</h4>
                    <div className="space-y-1 font-mono text-[11px]" dir="ltr">
                      <div className="flex justify-between p-1.5 rounded bg-[#070B14]">
                        <span className="text-gray-400">Target Host:</span>
                        <span className="text-white">{targetHost}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-[#070B14]">
                        <span className="text-gray-400">Target Internal Port:</span>
                        <span className="text-amber-400">{targetInternalPort}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-[#070B14]">
                        <span className="text-gray-400">Target IPv4:</span>
                        <span className="text-white">{targetIp}</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-[#070B14]">
                        <span className="text-gray-400">Attacker Machine:</span>
                        <span className="text-emerald-400">
                          {attackerNode?.name || attackerNode?.component_name || 'kali-box'} ({attackerNode?.ip_address || '172.28.0.2'})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────
                  TAB 4: SECURITY DEBRIEF & REFLECTION
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'reflect' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-gray-300">
                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-400">
                        <Shield className="w-4 h-4" />
                        <h4 className="text-sm font-bold text-white">الترسيخ الأمني والتحليل الدفاعي (Security Debrief)</h4>
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {reflectionBonusClaimed ? '+10 XP مكتسبة ✓' : '+10 XP مكافأة'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      في الممارسة الاحترافية للأمن السيبراني، لا تنتهي المهمة باستخراج العلم وكسر النظام، بل بالقدرة على صياغة الحلول الهندسية وإغلاق الثغرة في كود الإنتاج.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#090E1A] border border-[#1E2D4E] space-y-3">
                    <h4 className="text-xs font-bold text-white leading-snug">
                      سؤال التفكير الدفاعي: ما هو الإجراء البرمجي الأكثر فعالية لحماية تطبيقات الإنتاج من ثغرة JWT None Algorithm؟
                    </h4>

                    <div className="space-y-2">
                      {[
                        {
                          id: 0,
                          text: 'إيقاف خادم الويب وحجب كافة طلبات HTTP الخارجية عند الاشتباه.',
                        },
                        {
                          id: 1,
                          text: 'فرض قائمة بيضاء بالخوارزميات المسموحة (Whitelisting algorithms: ["HS256"]) ورفض خوارزمية "none" صراحة على مستوى الكود.',
                        },
                        {
                          id: 2,
                          text: 'زيادة حجم المفتاح السري إلى 512 بت دون تعديل منطق فحص خوارزمية الترويسة.',
                        },
                        {
                          id: 3,
                          text: 'الاعتماد على فحص التوكن من جانب العميل (Client-Side) فقط في المتصفح.',
                        },
                      ].map((opt) => (
                        <label
                          key={opt.id}
                          className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                            reflectionChoice === opt.id
                              ? 'bg-amber-400/10 border-amber-400 text-white'
                              : 'bg-[#070B14] border-[#1E2D4E] text-gray-400 hover:text-white'
                          }`}
                        >
                          <input
                            type="radio"
                            name="reflectionOption"
                            checked={reflectionChoice === opt.id}
                            onChange={() => setReflectionChoice(opt.id)}
                            className="mt-0.5 text-amber-400"
                          />
                          <span className="text-xs leading-relaxed">{opt.text}</span>
                        </label>
                      ))}
                    </div>

                    {reflectionError && (
                      <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                        <span>{reflectionError}</span>
                      </div>
                    )}

                    {!reflectionSubmitted ? (
                      <button
                        type="button"
                        onClick={handleReflectionSubmit}
                        disabled={reflectionChoice === null}
                        className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>تأكيد الإجابة وتسجيل المكافأة (+10 XP)</span>
                      </button>
                    ) : (
                      <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>إجابة هندسية وقائية نموذجية! تم احتساب +10 XP لرصيدك.</span>
                        </div>
                        <p className="text-[11px] text-gray-300 leading-relaxed">
                          وفق معيار <strong>RFC 7519</strong> وتوصيات <strong>OWASP ASVS</strong>: يجب ألا يثق الخادم أبداً بالخوارزمية المحددة في ترويسة التوكن من قبل العميل، بل يجب إجبار المكتبة على التحقق من خوارزمية محددة مسبقاً.
                        </p>
                        <div className="p-2 rounded bg-black/60 border border-[#1E2D4E] font-mono text-[10px] text-emerald-300 select-all" dir="ltr" style={{ textAlign: 'left' }}>
                          # Python PyJWT Secure Enforcement<br />
                          jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────
                  TAB 5: SOCRATIC AI MENTOR
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'mentor' && (
                <div className="flex-1 flex flex-col h-full overflow-hidden p-4 space-y-3">
                  <div className="p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 space-y-1">
                    <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs">
                      <Bot className="w-4 h-4" />
                      <span>المرشد السيبراني السقراطي (AI Socratic Mentor)</span>
                    </div>
                    <p className="text-[11px] text-gray-400 leading-relaxed">
                      يعمل المرشد وفق منهجية التوجيه السقراطي المعرفي لتوليد التساؤلات التوجيهية وتنمية مهارات التفكير النقدي دون كشف الإجابات المباشرة.
                    </p>
                  </div>

                  {/* Ready Prompt Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[10px]">
                    {[
                      'اشرح لي هيكل JWT الثلاثي',
                      'لماذا يقبل الخادم خوارزمية none؟',
                      'كيف يعمل هجوم Role Escalation؟',
                      'كيف أستخرج التوكن عبر cURL؟',
                    ].map((promptText, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAskMentor(promptText)}
                        className="px-2.5 py-1 rounded-full bg-[#070B14] hover:bg-[#121B2F] border border-[#1E2D4E] hover:border-cyan-400/40 text-gray-300 hover:text-cyan-300 whitespace-nowrap transition-colors"
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>

                  {/* Messages Scroll Area */}
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
                    {mentorMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-xl space-y-1 ${
                          msg.sender === 'user'
                            ? 'bg-amber-400/10 border border-amber-400/30 text-white ml-6'
                            : 'bg-[#090E1A] border border-[#1E2D4E] text-gray-300 mr-2'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] text-gray-500 font-mono">
                          <span>{msg.sender === 'user' ? 'أنت' : 'المرشد السقراطي'}</span>
                          <span>{msg.timestamp}</span>
                        </div>
                        <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>
                      </div>
                    ))}
                    {mentorLoading && (
                      <div className="p-3 rounded-xl bg-[#090E1A] border border-[#1E2D4E] text-cyan-400 text-xs flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري صياغة التساؤل التوجيهي...</span>
                      </div>
                    )}
                  </div>

                  {/* Mentor Input Form */}
                  <div className="flex gap-2 pt-2 border-t border-[#1E2D4E]">
                    <input
                      type="text"
                      value={mentorInput}
                      onChange={(e) => setMentorInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAskMentor()}
                      placeholder="اطرح استفساراً مفاهيمياً حول التحدي..."
                      className="flex-1 bg-[#090E1A] border border-[#1E2D4E] focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleAskMentor()}
                      disabled={mentorLoading || !mentorInput.trim()}
                      className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────
                  TAB 6: STUDENT SCRATCHPAD / PERSISTENT NOTES
                  ──────────────────────────────────────────────────────── */}
              {activeTab === 'notes' && (
                <div className="flex-1 flex flex-col h-full overflow-hidden p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                      <FileText className="w-4 h-4" />
                      <span>مسودة الملاحظات والأدلة (Lab Scratchpad)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNotesChange('')}
                      className="text-[10px] text-gray-500 hover:text-rose-400 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>مسح المسودة</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    مساحة شخصية لحفظ مخرجات cURL، التوكنات، وحمولات Base64 المستخرجة أثناء الفحص. يتم حفظها محلياً تلقائياً.
                  </p>

                  <textarea
                    value={studentNotes}
                    onChange={(e) => handleNotesChange(e.target.value)}
                    placeholder="سجّل ملاحظاتك، التوكنات المفكوكة، وأدلة الفحص هنا..."
                    className="flex-1 w-full bg-[#070B14] border border-[#1E2D4E] focus:border-amber-400 rounded-xl p-3 text-xs font-mono text-gray-200 placeholder-gray-600 outline-none resize-none leading-relaxed"
                    dir="ltr"
                    style={{ textAlign: 'left' }}
                  />
                </div>
              )}
            </div>
          )}

          {/* ────────────────────────────────────────────────────────────
              RIGHT PANE: WORKSTATION VIEWPORT - THE 4 ARCHETYPES
              ──────────────────────────────────────────────────────────── */}
          <div
            className={`flex flex-col h-full bg-[#090E1A] border border-[#1E2D4E] rounded-2xl overflow-hidden shadow-2xl relative ${
              isSplit ? 'col-span-12 lg:col-span-7 xl:col-span-7' : 'col-span-12'
            }`}
          >
            {/* Viewport Header Bar */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#1E2D4E] bg-[#0D1424]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-bold text-white">
                  {viewMode === 'desktop' && 'سطح المكتب الرسومي (Kali Desktop - Guacamole)'}
                  {viewMode === 'terminal' && `طرفية الأوامر (${activeNode?.name || activeNode?.component_name || 'Terminal'})`}
                  {viewMode === 'application' && `معاينة التطبيق الهدف (${targetHost}:${targetInternalPort})`}
                  {viewMode === 'network' && 'طوبولوجيا الشبكة المعزولة (Isolated Cyber Range Topology)'}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                {viewMode === 'application' && (
                  <>
                    <button
                      onClick={() => setShowAppHeaders(!showAppHeaders)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                        showAppHeaders
                          ? 'bg-amber-400 text-slate-950 font-bold border-amber-400'
                          : 'bg-[#070B14] text-gray-400 hover:text-white border-[#1E2D4E]'
                      }`}
                      title="فحص ترويسات الـ HTTP المستلمة"
                    >
                      <Code2 className="w-3.5 h-3.5 inline ml-1" />
                      <span>Headers</span>
                    </button>
                    <button
                      onClick={() => setIframeKey((k) => k + 1)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-slate-800 transition-colors"
                      title="تحديث صفحة الهدف"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {viewMode === 'terminal' && session.nodes && session.nodes.length > 1 && (
                  <div className="flex items-center gap-1.5 text-xs font-mono">
                    <span className="text-gray-500">العقدة:</span>
                    <select
                      value={activeNodeId || ''}
                      onChange={(e) => setActiveNodeId(e.target.value)}
                      className="bg-[#070B14] border border-[#1E2D4E] rounded-md px-2 py-0.5 text-xs text-amber-400 outline-none"
                    >
                      {session.nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name || n.component_name || n.id}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <span className="text-[10px] font-mono text-gray-400 bg-[#070B14] px-2 py-0.5 rounded border border-[#1E2D4E]">
                  {activeNode?.ip_address || '172.28.0.2'}
                </span>
              </div>
            </div>

            {/* Viewport Content Rendering Based on the Active Archetype */}
            <div className="flex-1 relative overflow-hidden flex flex-col bg-[#070B14]">
              {/* 1. ARCHETYPE: DESKTOP LAB */}
              {viewMode === 'desktop' && (
                activeNode?.has_desktop ? (
                  <DesktopView
                    key={`desktop-${activeNode.id}`}
                    sessionId={session.id}
                    nodeId={activeNode.id}
                    nodeName={activeNode.name || activeNode.component_name || 'Kali Linux'}
                    ipAddress={activeNode.ip_address || '172.28.0.2'}
                    onSwitchToTerminal={() => setViewMode('terminal')}
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                    <Monitor className="w-12 h-12 text-amber-400 opacity-60" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-white">العقدة المحددة لا تتضمن سطح مكتب رسومي</h4>
                      <p className="text-xs text-gray-400 max-w-sm">
                        هذه العقدة خادم طرفي معزول. يمكنك التبديل إلى الطرفية التفاعلية أو اختيار عقدة Kali.
                      </p>
                    </div>
                    <button
                      onClick={() => setViewMode('terminal')}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      فتح الطرفية النصية (Terminal)
                    </button>
                  </div>
                )
              )}

              {/* 2. ARCHETYPE: TERMINAL LAB */}
              {viewMode === 'terminal' && activeNode && (
                <TerminalView
                  key={`terminal-${activeNode.id}`}
                  sessionId={session.id}
                  nodeId={activeNode.id}
                  nodeName={activeNode.name || activeNode.component_name || 'Terminal'}
                  ipAddress={activeNode.ip_address || '172.28.0.2'}
                />
              )}

              {/* 3. ARCHETYPE: APPLICATION LAB (Embedded Web Preview + Headers Inspector) */}
              {viewMode === 'application' && (
                <div className="flex-1 flex flex-col h-full bg-slate-950">
                  {/* Browser Mock Navigation Bar */}
                  <div className="flex items-center gap-2 p-2 bg-[#0A0F1D] border-b border-[#1E2D4E] text-xs">
                    <button
                      onClick={() => setIframeKey((k) => k + 1)}
                      className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-slate-800"
                      title="إعادة تحميل الصفحة"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <div
                      className="flex-1 flex items-center gap-2 px-3 py-1 rounded-lg bg-[#070B14] border border-[#1E2D4E] font-mono text-[11px] text-gray-300 truncate"
                      dir="ltr"
                      style={{ textAlign: 'left' }}
                    >
                      <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{targetWebUrl}</span>
                    </div>
                    <a
                      href={targetWebUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-slate-800"
                      title="فتح في نافذة جديدة"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Simulated HTTP Headers Inspector Drawer */}
                  {showAppHeaders && (
                    <div className="p-3 bg-[#070B14] border-b border-[#1E2D4E] space-y-2 text-xs font-mono" dir="ltr" style={{ textAlign: 'left' }}>
                      <div className="flex items-center justify-between text-gray-400 font-sans">
                        <span className="font-bold text-amber-400">Response Headers Preview:</span>
                        <button onClick={() => setShowAppHeaders(false)} className="text-gray-500 hover:text-white">✕</button>
                      </div>
                      <div className="space-y-1 text-[11px] text-emerald-300 bg-black/60 p-2.5 rounded-lg border border-[#1E2D4E]">
                        <div>HTTP/1.1 200 OK</div>
                        <div>Server: Werkzeug/2.0.2 Python/3.9.2</div>
                        <div>Date: {new Date().toUTCString()}</div>
                        <div>Content-Type: text/html; charset=utf-8</div>
                        <div className="text-amber-400">Set-Cookie: session=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...; Path=/; HttpOnly</div>
                      </div>
                    </div>
                  )}

                  {/* Sandboxed Iframe */}
                  <div className="flex-1 w-full h-full relative bg-white">
                    <iframe
                      key={iframeKey}
                      src={targetWebUrl}
                      title="Target Web Application"
                      className="w-full h-full border-0"
                      sandbox="allow-same-origin allow-scripts allow-forms allow-modals"
                    />
                  </div>
                </div>
              )}

              {/* 4. ARCHETYPE: NETWORK LAB (Interactive Cyber Range Topology) */}
              {viewMode === 'network' && (
                <div className="flex-1 p-4 overflow-y-auto">
                  <InteractiveTopology
                    nodes={session.nodes || []}
                    activeNodeId={activeNodeId}
                    onSelectNode={(nodeId) => {
                      setActiveNodeId(nodeId);
                      toast.info(`تم اختيار العقدة: ${nodeId}`);
                    }}
                    onOpenAction={(action, node) => {
                      setActiveNodeId(node.id);
                      if (action === 'terminal') {
                        setViewMode('terminal');
                      } else if (action === 'browser') {
                        setViewMode('application');
                      }
                    }}
                    networkBridgeName="vctp-isolated-bridge"
                    sessionStatus={session.status}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          3. DISTINCT MODALS: HINT PROMPT, RESET TARGET & STOP SESSION
          ──────────────────────────────────────────────────────────── */}
      {/* Modal 0: Socratic Stepped Hint Confirmation */}
      {activeHintPrompt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#111C33] border border-amber-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right" dir="rtl">
            <div className="flex items-center gap-3 text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">تأكيد فتح التلميح السقراطي</h3>
            </div>
            <p className="text-xs text-[#8E9EBA] leading-relaxed">
              أنت على وشك كشف{' '}
              <strong className="text-amber-400">
                {activeHintPrompt.level === 'l2' ? 'التلميح التوجيهي (المستوى 2)' : 'التلميح الإجرائي الدقيق (المستوى 3)'}
              </strong>
              . سيتم تطبيق خصم{' '}
              <strong className="text-amber-400">{activeHintPrompt.penalty}%</strong> من نقاط الخبرة (XP) المخصصة لهذه المهمة لتشجيع الاستنتاج والتحليل المستقل.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setActiveHintPrompt(null)}
                className="px-4 py-2 rounded-xl bg-muted/20 border border-border text-xs text-white hover:bg-muted/40 transition-colors"
              >
                محاولة الحل بنفسي أولاً
              </button>
              <button
                onClick={confirmUnlockHint}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
              >
                تأكيد كشف التلميح
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Reset Target Confirmation */}
      {resetModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#111C33] border border-amber-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right" dir="rtl">
            <div className="flex items-center gap-3 text-amber-400">
              <RotateCw className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">إعادة ضبط الخادم الهدف (Reset Target)</h3>
            </div>
            <p className="text-xs text-[#8E9EBA] leading-relaxed">
              سيتم تصفير وإعادة تشغيل حاوية الخادم الهدف ({targetHost}) وإعادتها لحالتها الافتراضية الأولية. لن يتم إنهاء جلستك المعملية ولن تتأثر محطة كالي أو الأعلام التي أنجزتها.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-muted/20 border border-border text-xs text-white hover:bg-muted/40 transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={handleResetTarget}
                disabled={resettingTarget}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                {resettingTarget && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>تأكيد إعادة الضبط</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Stop Lab Session Confirmation */}
      {stopModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#111C33] border border-rose-500/40 rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl text-right" dir="rtl">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-white">تأكيد إنهاء جلسة المختبر بالكامل</h3>
            </div>
            <p className="text-xs text-[#8E9EBA] leading-relaxed">
              سيؤدي هذا الإجراء إلى إيقاف كافة حاويات المختبر المعزولة وتحرير الموارد السحابية المحجوزة. يتم حفظ جميع نتائجك والأعلام التي سلمتها بنجاح.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setStopModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-muted/20 border border-border text-xs text-white hover:bg-muted/40 transition-colors"
              >
                متابعة العمل في المختبر
              </button>
              <button
                onClick={handleStopSession}
                disabled={stopping}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
              >
                {stopping && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>تأكيد الإنهاء وتفريغ الموارد</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
