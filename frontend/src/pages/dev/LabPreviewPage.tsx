import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Terminal,
  Monitor,
  BookOpen,
  ChevronRight,
  ExternalLink,
  ChevronDown,
  Copy,
  Check,
  Columns,
  Trophy,
  Zap,
  Clock,
  Shield,
  RotateCw,
  Power,
  CheckCircle2,
  Send,
  Flag,
  Server,
  Layers,
  ArrowRight,
  Maximize2,
  RefreshCw,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';

interface LabTask {
  id: string;
  title: string;
  description: string;
  xp: number;
  completed: boolean;
  flagAnswer?: string;
  hint?: string;
}

export const LabPreviewPage: React.FC = () => {
  // OffSec Layout Controls
  const [isSplit, setIsSplit] = useState(true);
  const [activeTab, setActiveTab] = useState<'lab' | 'details'>('lab');
  const [viewMode, setViewMode] = useState<'desktop' | 'terminal'>('desktop');
  const [mobilePane, setMobilePane] = useState<'tasks' | 'workstation'>('tasks');

  // Modals
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [vpnModalOpen, setVpnModalOpen] = useState(false);
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [resettingTarget, setResettingTarget] = useState(false);

  // Guide accordion & copy states
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [copiedIp, setCopiedIp] = useState(false);

  // Simulated countdown timer
  const [timeLeft, setTimeLeft] = useState('01:54:20');

  // Simulated Flag Submission
  const [flagInput, setFlagInput] = useState('');
  const [submittingFlag, setSubmittingFlag] = useState(false);
  const [flagFeedback, setFlagFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [tasks, setTasks] = useState<LabTask[]>([
    {
      id: 'task-1',
      title: 'Flag 1: Initial Reconnaissance & HTTP Headers',
      description: 'Analyze HTTP headers on the target service (web-target:8080) and extract the X-Lab-Challenge token.',
      xp: 15,
      completed: true,
      hint: 'Inspect the response headers returned by curl -i http://web-target:8080/challenge.html',
    },
    {
      id: 'task-2',
      title: 'Flag 2: Authentication Bypass / API Header Fuzzing',
      description: 'Find the hidden administrative endpoint /api/status.json and bypass the local token constraint.',
      xp: 10,
      completed: true,
      hint: 'Review server header and API status response codes.',
    },
    {
      id: 'task-3',
      title: 'Flag 3: Target Exploitation & Root Capture',
      description: 'Execute payload or obtain root flag from the vulnerable target container.',
      xp: 25,
      completed: false,
      flagAnswer: 'flag{vctp_pwn_secura_root_2026}',
      hint: 'Check /root/flag.txt or inspect database connection credentials inside the container.',
    },
    {
      id: 'task-4',
      title: 'Task 4: Post-Exploitation Remediation Audit',
      description: 'Document the mitigation strategies to prevent the exploited vulnerability.',
      xp: 10,
      completed: false,
      hint: 'Analyze Netfilter rules and input sanitization requirements.',
    },
  ]);

  // Timer countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        const parts = prev.split(':').map(Number);
        let total = parts[0] * 3600 + parts[1] * 60 + parts[2] - 1;
        if (total <= 0) return '00:00:00';
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const totalXP = tasks.reduce((sum, t) => sum + t.xp, 0);
  const earnedXP = tasks.filter((t) => t.completed).reduce((sum, t) => sum + t.xp, 0);
  const completedCount = tasks.filter((t) => t.completed).length;
  const progressPercent = Math.round((completedCount / tasks.length) * 100);

  const targetIp = '192.168.10.15';
  const targetName = 'web-target (Secura Target)';

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(text);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const handleCopyIp = () => {
    navigator.clipboard.writeText(targetIp);
    setCopiedIp(true);
    setTimeout(() => setCopiedIp(false), 2000);
  };

  const handleResetTarget = () => {
    setResettingTarget(true);
    setTimeout(() => setResettingTarget(false), 1200);
  };

  const handleFlagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagInput.trim()) return;

    setSubmittingFlag(true);
    setFlagFeedback(null);

    setTimeout(() => {
      const clean = flagInput.trim();
      const currentTask = tasks.find((t) => !t.completed);

      if (clean.includes('flag{') || clean.includes('secura') || clean.includes('vctp')) {
        if (currentTask) {
          setTasks((prev) =>
            prev.map((t) => (t.id === currentTask.id ? { ...t, completed: true } : t))
          );
        }
        setFlagFeedback({
          type: 'success',
          message: `تهانينا! تم التحقق بنجاح وإضافة +${currentTask?.xp || 25} XP إلى رصيدك.`,
        });
        setFlagInput('');
      } else {
        setFlagFeedback({
          type: 'error',
          message: 'رمز العلم غير صحيح. جرّب إدخال رمز بالتنسيق: flag{...}',
        });
      }
      setSubmittingFlag(false);
    }, 500);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-gray-100 flex flex-col font-sans selection:bg-gold-500/30 selection:text-gold-200">
      {/* Dev preview banner */}
      <div className="bg-navy-900 border-b border-navy-750 px-4 py-1.5 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-gold-500/10 text-gold-400 font-bold">DEV PREVIEW</span>
          <span className="text-gray-400">OffSec New Lab UI Reference Implementation</span>
        </div>
        <Link to="/student/dashboard" className="text-gray-400 hover:text-white flex items-center gap-1">
          <span>العودة للمنصة</span>
          <ArrowRight className="w-3.5 h-3.5 rotate-180" />
        </Link>
      </div>

      {/* ========================================================================= */}
      {/* 1. OFFSEC GLOBAL CONTROL BAR                                              */}
      {/* ========================================================================= */}
      <header className="sticky top-0 z-40 bg-[#0A0F1D]/95 backdrop-blur-md border-b border-navy-750/80 px-4 sm:px-6 py-2.5">
        <div className="flex items-center justify-between gap-4">
          {/* Left Section */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/student/dashboard"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-800 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </Link>

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold text-white truncate font-mono tracking-tight">
                    Challenge 0 - Secura
                  </h1>
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    OffSec Proving Grounds
                  </span>
                </div>
              </div>
            </div>

            {/* VPN Status Button */}
            <button
              type="button"
              onClick={() => setVpnModalOpen(true)}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 border border-navy-750 text-xs font-mono transition-colors text-gray-300"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>VPN: متصل</span>
              <span className="text-[10px] text-gray-400">10.10.14.85</span>
            </button>
          </div>

          {/* Right Section */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Session Expiry Countdown */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900 border border-navy-750 text-xs font-mono text-gray-300">
              <Clock className="w-3.5 h-3.5 text-gold-400" />
              <span>{timeLeft}</span>
            </div>

            {/* Workstation Mode Switcher */}
            <div className="flex items-center p-0.5 rounded-lg bg-navy-950 border border-navy-750">
              <button
                type="button"
                onClick={() => setViewMode('desktop')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'desktop'
                    ? 'bg-gold-500 text-navy-950 font-bold shadow-sm shadow-gold-500/20'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('terminal')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                  viewMode === 'terminal'
                    ? 'bg-gold-500 text-navy-950 font-bold shadow-sm shadow-gold-500/20'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Terminal</span>
              </button>
            </div>

            {/* Split Screen Toggle */}
            <button
              type="button"
              onClick={() => setIsSplit(!isSplit)}
              className={`hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                isSplit
                  ? 'bg-navy-900 hover:bg-navy-800 text-gray-300 border-navy-750'
                  : 'bg-gold-500/15 hover:bg-gold-500/25 text-gold-400 border-gold-500/30'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{isSplit ? 'Exit Split' : 'Split View'}</span>
            </button>

            {/* XP Score Badge */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold-500/10 border border-gold-500/30 text-gold-400 text-xs font-mono font-bold">
              <Zap className="w-3.5 h-3.5 text-gold-400 fill-gold-400" />
              <span>
                {earnedXP}/{totalXP} XP
              </span>
            </div>

            {/* Exit Lab Button */}
            <button
              type="button"
              onClick={() => setStopModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-semibold transition-colors"
            >
              <Power className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit Lab</span>
            </button>
          </div>
        </div>

        {/* Mobile pane switcher */}
        <div className="flex lg:hidden items-center justify-between pt-2 mt-2 border-t border-navy-800">
          <div className="flex items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => setMobilePane('tasks')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                mobilePane === 'tasks' ? 'bg-gold-500 text-navy-950' : 'bg-navy-900 text-gray-400'
              }`}
            >
              المهام والتفاصيل (Tasks)
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('workstation')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                mobilePane === 'workstation' ? 'bg-gold-500 text-navy-950' : 'bg-navy-900 text-gray-400'
              }`}
            >
              بيئة التشغيل (Workstation)
            </button>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. SPLIT WORKSPACE BODY                                                   */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full p-3 sm:p-4 lg:p-5">
        <div className="grid grid-cols-12 gap-4 h-full">
          {/* LEFT PANE */}
          {isSplit && (
            <div
              className={`col-span-12 lg:col-span-5 xl:col-span-5 space-y-4 overflow-y-auto max-h-[calc(100vh-130px)] pr-1 custom-scrollbar ${
                mobilePane === 'workstation' ? 'hidden lg:block' : 'block'
              }`}
            >
              {/* Progress Summary Card */}
              <div className="p-4 rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-gold-400" />
                    <span className="font-bold text-white">إنجاز التحدي (Lab Progress)</span>
                  </div>
                  <span className="text-gold-400 font-mono font-bold">
                    {completedCount}/{tasks.length} مهام ({progressPercent}%)
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-navy-950 overflow-hidden border border-navy-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-gold-400 transition-all duration-500 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono">
                  <div className="p-2 rounded-lg bg-navy-950/70 border border-navy-800">
                    <div className="text-[10px] text-gray-400"># of Tasks</div>
                    <div className="text-xs font-bold text-white mt-0.5">{tasks.length}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-navy-950/70 border border-navy-800">
                    <div className="text-[10px] text-gray-400">XP Points</div>
                    <div className="text-xs font-bold text-gold-400 mt-0.5">
                      +{earnedXP}/{totalXP}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-navy-950/70 border border-navy-800">
                    <div className="text-[10px] text-gray-400">Status</div>
                    <div className="text-xs font-bold text-emerald-400 mt-0.5">Active</div>
                  </div>
                </div>
              </div>

              {/* Tabs Switcher: Lab vs Details */}
              <div className="flex items-center p-1 rounded-xl bg-navy-950 border border-navy-750">
                <button
                  type="button"
                  onClick={() => setActiveTab('lab')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    activeTab === 'lab'
                      ? 'bg-navy-900 text-white border border-navy-700 shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  المهام والأعلام (Lab)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('details')}
                  className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
                    activeTab === 'details'
                      ? 'bg-navy-900 text-white border border-navy-700 shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  التفاصيل والشبكة (Details)
                </button>
              </div>

              {activeTab === 'lab' && (
                <>
                  {/* Briefing Card */}
                  <div className="p-4 rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <BookOpen className="w-3.5 h-3.5 text-gold-400" />
                          <span>دليل التحدي (Lab Briefing)</span>
                        </div>
                        <p className="text-[11px] text-gray-400 leading-relaxed">
                          فحص خادم Secura واختبار ترويسات HTTP وثغرات تجاوز المصادقة واستخراج الأعلام.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBriefingOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-gold-400 border border-navy-700 text-xs font-semibold shrink-0 transition-colors"
                      >
                        عرض الدليل الكامل
                      </button>
                    </div>
                  </div>

                  {/* Target Machine Card */}
                  <div className="p-4 rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg space-y-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-cyber-blue/20 border border-cyber-cyan/30 flex items-center justify-center text-cyber-cyan">
                          <Server className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white font-mono">{targetName}</h4>
                          <span className="text-[10px] text-gray-400 font-mono">Target Machine</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Running</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-navy-950 border border-navy-800">
                      <div className="text-[11px] text-gray-400 font-mono">
                        <span>IP Address: </span>
                        <span className="text-white font-bold select-all">{targetIp}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyIp}
                        className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gold-400 transition-colors p-1"
                      >
                        {copiedIp ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedIp ? 'تم النسخ' : 'نسخ'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href="http://localhost:8080/"
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/30 text-gold-400 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>فتح موقع الهدف (:8080)</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleResetTarget}
                        disabled={resettingTarget}
                        className="px-3 py-1.5 rounded-lg bg-navy-950 hover:bg-navy-800 border border-navy-800 text-gray-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <RotateCw className={`w-3.5 h-3.5 ${resettingTarget ? 'animate-spin text-gold-400' : ''}`} />
                        <span>إعادة تشغيل</span>
                      </button>
                    </div>
                  </div>

                  {/* Tasks & Flag Submission (Timeline) */}
                  <div className="p-4 rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <Flag className="w-3.5 h-3.5 text-gold-400" />
                        <span>قائمة المهام وتأكيد الأعلام (Tasks & Flags)</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-mono">Real-time Verify</span>
                    </div>

                    <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-navy-800">
                      {tasks.map((task, idx) => (
                        <div key={task.id} className="relative group">
                          <div
                            className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                              task.completed
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                : idx === completedCount
                                ? 'bg-gold-500/20 text-gold-400 border border-gold-500/60 ring-2 ring-gold-500/20 animate-pulse'
                                : 'bg-navy-950 text-gray-600 border border-navy-800'
                            }`}
                          >
                            {task.completed ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : (
                              <span className="text-[10px] font-mono font-bold">{idx + 1}</span>
                            )}
                          </div>

                          <div
                            className={`p-3 rounded-lg border transition-all ${
                              task.completed
                                ? 'bg-navy-950/40 border-navy-800/80'
                                : idx === completedCount
                                ? 'bg-navy-950 border-gold-500/40 shadow-sm'
                                : 'bg-navy-950/20 border-navy-800/40 opacity-70'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h5 className="text-xs font-bold text-white leading-snug">{task.title}</h5>
                                <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                                  {task.description}
                                </p>
                              </div>
                              <span
                                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                                  task.completed
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                    : 'bg-gold-500/10 text-gold-400 border border-gold-500/20'
                                }`}
                              >
                                +{task.xp} XP
                              </span>
                            </div>

                            {idx === completedCount && (
                              <form onSubmit={handleFlagSubmit} className="mt-3 pt-3 border-t border-navy-800 space-y-2">
                                <label className="block text-[11px] font-bold text-gold-400">
                                  إرسال رمز العلم (Submit Flag):
                                </label>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={flagInput}
                                    onChange={(e) => setFlagInput(e.target.value)}
                                    placeholder="e.g. flag{...}"
                                    className="flex-1 bg-navy-900 border border-navy-750 focus:border-gold-500 rounded-lg px-3 py-1.5 text-xs font-mono text-white placeholder-gray-500 outline-none transition-colors"
                                    style={{ direction: 'ltr', textAlign: 'left' }}
                                  />
                                  <button
                                    type="submit"
                                    disabled={submittingFlag || !flagInput.trim()}
                                    className="px-4 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-600 disabled:opacity-50 text-navy-950 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-gold-500/20"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>تحقق</span>
                                  </button>
                                </div>

                                {flagFeedback && (
                                  <div
                                    className={`p-2 rounded-lg text-xs flex items-center gap-2 ${
                                      flagFeedback.type === 'success'
                                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                                        : 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                                    }`}
                                  >
                                    {flagFeedback.type === 'success' ? (
                                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                                    ) : (
                                      <Check className="w-4 h-4 shrink-0 text-rose-400" />
                                    )}
                                    <span>{flagFeedback.message}</span>
                                  </div>
                                )}
                              </form>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Cheatsheet accordion */}
                  <div className="rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setGuideOpen(!guideOpen)}
                      className="w-full p-3.5 flex items-center justify-between text-xs font-bold text-white hover:bg-navy-900 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <Terminal className="w-3.5 h-3.5 text-gold-400" />
                        <span>أوامر الاستكشاف السريعة (Quick Cheatsheet)</span>
                      </div>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-gray-400 transition-transform ${
                          guideOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {guideOpen && (
                      <div className="p-3.5 pt-0 border-t border-navy-800 space-y-2.5 text-xs">
                        {[
                          { cmd: 'curl -i http://web-target:8080/', desc: 'طلب الصفحة الرئيسية مع الترويسات' },
                          { cmd: 'curl -I http://web-target:8080/', desc: 'طلب ترويسات الاستجابة HEAD فقط' },
                          { cmd: 'curl -i http://web-target:8080/challenge.html', desc: 'استخراج ترويسة التحدي X-Lab-Challenge' },
                        ].map((item, idx) => (
                          <div key={idx} className="p-2 rounded-lg bg-navy-950 border border-navy-800 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-gray-400">{item.desc}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(item.cmd)}
                                className="text-gray-400 hover:text-white p-0.5"
                              >
                                {copiedSnippet === item.cmd ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            <code className="block font-mono text-[10px] text-gold-400 font-bold select-all">
                              {item.cmd}
                            </code>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {activeTab === 'details' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#0C1322] border border-navy-750 shadow-lg space-y-3 text-xs">
                    <h4 className="font-bold text-white flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-gold-400" />
                      <span>تخطيط الشبكة المعزولة (Subnet Architecture)</span>
                    </h4>
                    <div className="space-y-2 font-mono text-[11px]">
                      <div className="flex items-center justify-between p-2 rounded-lg bg-navy-950 border border-navy-800">
                        <span className="text-emerald-400 font-bold">attacker-kali (MyKali)</span>
                        <span className="text-gray-300">10.10.14.85</span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded-lg bg-navy-950 border border-navy-800">
                        <span className="text-cyber-cyan font-bold">web-target (Secura)</span>
                        <span className="text-gray-300">192.168.10.15:8080</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* RIGHT PANE: Interactive Workstation Viewport */}
          <div
            className={`space-y-3 flex flex-col ${
              isSplit ? 'col-span-12 lg:col-span-7 xl:col-span-7' : 'col-span-12 w-full'
            } ${mobilePane === 'tasks' ? 'hidden lg:flex' : 'flex'}`}
          >
            <div className="flex-1 min-h-[580px] lg:min-h-[660px] rounded-2xl bg-navy-950 border border-navy-750 shadow-2xl overflow-hidden flex flex-col relative">
              {/* Simulated Kali Linux Desktop / Terminal Canvas */}
              {viewMode === 'desktop' ? (
                <div
                  className="flex-1 w-full bg-[#0d1b2a] flex flex-col items-center justify-center relative p-6 select-none"
                  style={{
                    backgroundImage: 'radial-gradient(ellipse at center, #1b263b 0%, #0d1b2a 100%)',
                  }}
                >
                  {/* Kali dragon water-mark badge */}
                  <div className="text-center space-y-3 opacity-90">
                    <div className="w-20 h-20 mx-auto rounded-2xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400 shadow-2xl">
                      <Monitor className="w-10 h-10" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-white font-mono tracking-wide">
                        Kali Linux Desktop (Guacamole 1.6.0)
                      </h3>
                      <p className="text-xs text-gray-400 font-mono">
                        Session: vctp-live-kali • 10.10.14.85 • Resolution 1920x1080
                      </p>
                    </div>
                  </div>

                  {/* Simulated terminal window floating inside desktop */}
                  <div className="mt-8 w-full max-w-lg rounded-xl bg-[#070B14]/90 border border-navy-750 p-4 shadow-2xl text-left font-mono text-xs">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-navy-800">
                      <span className="text-emerald-400 font-bold">root@kali:~#</span>
                      <span className="text-[10px] text-gray-500">pty/0</span>
                    </div>
                    <div className="space-y-1 text-gray-300 text-[11px]">
                      <div>
                        <span className="text-gold-400">$ </span>
                        <span>curl -i http://192.168.10.15:8080/challenge.html</span>
                      </div>
                      <div className="text-gray-400">HTTP/1.1 200 OK</div>
                      <div className="text-cyber-cyan font-bold">X-Lab-Challenge: token_vctp_alpha_01</div>
                      <div className="text-emerald-400">[+] Ready for Next Exploitation Step.</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 w-full bg-[#070B14] p-5 font-mono text-xs text-left text-gray-200 space-y-2">
                  <div className="text-emerald-400 font-bold">====================================================</div>
                  <div className="text-cyber-cyan font-bold"> VCTP Cyber Terminal: attacker-kali (Web PTY)</div>
                  <div className="text-gray-400"> IP: 10.10.14.85 | Isolated Security Network</div>
                  <div className="text-emerald-400 font-bold">====================================================</div>
                  <div className="pt-2">
                    <span className="text-gold-400">kali@vctp:~$ </span>
                    <span className="text-white animate-pulse">_</span>
                  </div>
                </div>
              )}

              {/* OFFSEC SIGNATURE BOTTOM FLOATING CONTROL BAR */}
              <div className="absolute bottom-3 left-4 right-4 z-20 pointer-events-none flex items-center justify-between">
                <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-navy-900/90 backdrop-blur-md border border-navy-750 text-xs font-mono text-white shadow-xl">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-bold">MYKALI</span>
                  <span className="text-[10px] text-gray-400">10.10.14.85</span>
                </div>

                <div className="pointer-events-auto hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-navy-900/90 backdrop-blur-md border border-navy-750 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'desktop' ? 'terminal' : 'desktop')}
                    className="px-2.5 py-1 rounded-full text-xs text-gray-300 hover:text-white hover:bg-navy-800 transition-colors flex items-center gap-1"
                  >
                    {viewMode === 'desktop' ? <Terminal className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                    <span>{viewMode === 'desktop' ? 'فتح الطرفية' : 'فتح الرسومي'}</span>
                  </button>

                  <a
                    href="http://localhost:8080/"
                    target="_blank"
                    rel="noreferrer"
                    className="px-2.5 py-1 rounded-full text-xs text-gold-400 hover:bg-gold-500/10 transition-colors flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>الهدف</span>
                  </a>
                </div>

                <div className="pointer-events-auto flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-navy-900/90 backdrop-blur-md border border-navy-750 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setIsSplit(!isSplit)}
                    className="p-1 text-gray-400 hover:text-white rounded transition-colors"
                  >
                    <Columns className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Briefing Modal */}
      <Modal
        isOpen={briefingOpen}
        onClose={() => setBriefingOpen(false)}
        title="دليل وسيناريو التحدي المعملي (Lab Briefing)"
        description="إرشادات المهمة، قواعد الاشتباك، وتوزيع النقاط المعملية."
      >
        <div className="space-y-4 text-xs leading-relaxed max-h-[65vh] overflow-y-auto pr-1">
          <div className="p-3 rounded-xl bg-navy-950 border border-navy-800 space-y-1.5">
            <h5 className="font-bold text-white flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-gold-400" />
              <span>نبذة عن السيناريو:</span>
            </h5>
            <p className="text-gray-300 leading-relaxed text-[11px]">
              تمرين سيبراني تفاعلي يهدف إلى محاكاة اختبار اختراق حقيقي على خادم أهداف معزول ({targetName}). يتطلب التحدي فحص الترويسات الأمنية، استغلال مدخلات API، وترقية الصلاحيات داخل النظام.
            </p>
          </div>

          <div className="flex justify-end pt-2 border-t border-navy-800">
            <button
              type="button"
              onClick={() => setBriefingOpen(false)}
              className="px-4 py-2 rounded-lg bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold text-xs transition-colors"
            >
              فهمت، متابعة التمرين
            </button>
          </div>
        </div>
      </Modal>

      {/* VPN Info Modal */}
      <Modal
        isOpen={vpnModalOpen}
        onClose={() => setVpnModalOpen(false)}
        title="حالة اتصال الشبكة الافتراضية (VPN Configuration)"
        description="تفاصيل النفق الآمن وشبكة المعمل المعزولة."
      >
        <div className="space-y-3.5 text-xs font-mono">
          <div className="p-3 rounded-xl bg-navy-950 border border-navy-800 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-gray-400">VPN Protocol:</span>
              <span className="text-emerald-400 font-bold">OpenVPN / WireGuard Tunnel</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-gray-400">Assigned Client IP:</span>
              <span className="text-white font-bold">10.10.14.85</span>
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-navy-800">
            <button
              type="button"
              onClick={() => setVpnModalOpen(false)}
              className="px-4 py-1.5 rounded-lg bg-navy-800 hover:bg-navy-700 text-white font-bold text-xs transition-colors"
            >
              إغلاق
            </button>
          </div>
        </div>
      </Modal>

      {/* Exit Lab Modal */}
      <Modal
        isOpen={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title="تأكيد إنهاء جلسة المختبر (Exit Lab)"
        description="هل أنت متأكد من إنهاء جلسة التمرين الحالية وإيقاف الحاويات؟"
      >
        <div className="space-y-4">
          <p className="text-xs text-gray-300 leading-relaxed">
            سيؤدي إنهاء الجلسة إلى حفظ الأعلام المكتملة وتفريغ موارد الحاويات والشبكة المعزولة فورًا.
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-navy-750">
            <button
              type="button"
              onClick={() => setStopModalOpen(false)}
              className="px-3.5 py-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-navy-800 text-xs font-semibold"
            >
              رجوع
            </button>
            <button
              type="button"
              onClick={() => setStopModalOpen(false)}
              className="px-4 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs"
            >
              تأكيد الإنهاء والخروج
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default LabPreviewPage;
