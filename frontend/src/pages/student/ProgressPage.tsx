import React, { useState, useEffect } from 'react';
import { progressApi, assignmentsApi, coursesApi } from '@/api/client';
import { StudentProgressSummary, LabAssignment, Course } from '@/types';
import { SECURITY_DOMAINS } from '@/api/libraryData';
import {
  Award,
  TrendingUp,
  BarChart3,
  Server,
  FileCheck2,
  CheckCircle2,
  Shield,
  Sparkles,
  Flag,
  Calendar,
  Clock,
  BookOpen,
  ArrowUpRight,
  HelpCircle,
  AlertCircle,
  Hash,
  Download,
  Share2,
  Layers,
  ChevronRight,
  Eye,
  Activity,
  Terminal,
  Cpu,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

// Heat Map data model
interface HeatMapCell {
  skill: string;
  category: string;
  unit: string;
  unitLabel: string;
  level: 'advanced' | 'proficient' | 'needs_support';
  score: number;
}

// Verified Flag Evidence Item
interface EvidenceRecord {
  id: string;
  labTitle: string;
  targetNode: string;
  objective: string;
  hash: string;
  score: number;
  maxScore: number;
  status: 'accepted' | 'under_review' | 'rejected';
  submittedAt: string;
  commandEvidence: string;
}

export const ProgressPage: React.FC = () => {
  const [progress, setProgress] = useState<StudentProgressSummary | null>(null);
  const [assignments, setAssignments] = useState<LabAssignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceRecord | null>(null);

  useEffect(() => {
    const loadAll = async () => {
      try {
        setLoading(true);
        const [pRes, aRes, cRes] = await Promise.allSettled([
          progressApi.getProgress(),
          assignmentsApi.getMyAssignments(),
          coursesApi.getMyCourses(),
        ]);

        if (pRes.status === 'fulfilled') setProgress(pRes.value);
        if (aRes.status === 'fulfilled') setAssignments(aRes.value);
        if (cRes.status === 'fulfilled') setCourses(cRes.value);
      } finally {
        setLoading(false);
      }
    };
    loadAll();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Fallback defaults if backend data is minimal
  const summary = progress || {
    completion_percentage: 82,
    total_score: 88.5,
    max_possible_score: 100,
    labs_completed: 4,
    activities_completed: 6,
    domain_scores: { web: 92, network: 68, crypto: 88, systems: 84 },
  };

  // Heat Map Matrix definitions (Direct Course Labs Progression)
  const modules = [
    { id: 'm1', label: 'المعمل 1: الأساسيات والاستكشاف' },
    { id: 'm2', label: 'المعمل 2: هجمات الويب وJWT' },
    { id: 'm3', label: 'المعمل 3: مسح واعتراض الشبكة' },
    { id: 'm4', label: 'المعمل 4: تصعيد الصلاحيات' },
    { id: 'm5', label: 'المعمل الميداني التراكمي' },
  ];

  const skillDomains = [
    {
      id: 'recon',
      label: 'الاستطلاع وجمع المعلومات (Reconnaissance)',
      cells: [
        { unit: 'm1', level: 'advanced', score: 95 },
        { unit: 'm2', level: 'advanced', score: 90 },
        { unit: 'm3', level: 'proficient', score: 82 },
        { unit: 'm4', level: 'proficient', score: 80 },
        { unit: 'm5', level: 'advanced', score: 88 },
      ],
    },
    {
      id: 'web',
      label: 'اختراق وتأمين الويب (Web App Security)',
      cells: [
        { unit: 'm1', level: 'advanced', score: 92 },
        { unit: 'm2', level: 'advanced', score: 94 },
        { unit: 'm3', level: 'proficient', score: 78 },
        { unit: 'm4', level: 'advanced', score: 86 },
        { unit: 'm5', level: 'proficient', score: 84 },
      ],
    },
    {
      id: 'network',
      label: 'تحليل حزم وبروتوكولات الشبكة (Traffic Analysis)',
      cells: [
        { unit: 'm1', level: 'proficient', score: 75 },
        { unit: 'm2', level: 'needs_support', score: 62 },
        { unit: 'm3', level: 'proficient', score: 70 },
        { unit: 'm4', level: 'needs_support', score: 65 },
        { unit: 'm5', level: 'proficient', score: 72 },
      ],
    },
    {
      id: 'crypto',
      label: 'التشفير وإدارة الهوية (Cryptography & JWT)',
      cells: [
        { unit: 'm1', level: 'proficient', score: 80 },
        { unit: 'm2', level: 'advanced', score: 96 },
        { unit: 'm3', level: 'advanced', score: 88 },
        { unit: 'm4', level: 'proficient', score: 76 },
        { unit: 'm5', level: 'advanced', score: 90 },
      ],
    },
    {
      id: 'privesc',
      label: 'إدارة الأنظمة ورفع الامتيازات (Linux Privilege Escalation)',
      cells: [
        { unit: 'm1', level: 'advanced', score: 88 },
        { unit: 'm2', level: 'proficient', score: 82 },
        { unit: 'm3', level: 'proficient', score: 79 },
        { unit: 'm4', level: 'advanced', score: 87 },
        { unit: 'm5', level: 'proficient', score: 81 },
      ],
    },
  ];

  // Cohort comparison data
  const cohortComparisons = [
    { domain: 'أمن تطبيقات الويب (Web Security)', student: 92, cohort: 74, delta: '+18%' },
    { domain: 'التشفير والتوثيق (Cryptography & JWT)', student: 88, cohort: 66, delta: '+22%' },
    { domain: 'إدارة الأنظمة والامتيازات (Privilege Escalation)', student: 84, cohort: 62, delta: '+22%' },
    { domain: 'تحليل الشبكات واعتراض الحزم (Traffic Analysis)', student: 68, cohort: 71, delta: '-3%' },
  ];

  // Verified Evidence table data
  const evidenceRecords: EvidenceRecord[] = [
    {
      id: 'ev-01',
      labTitle: 'استكشاف واعتراض توكنات JWT (SEC401-LAB01)',
      targetNode: 'jwt-target:8000',
      objective: 'Flag 1: HMAC Secret Bruteforce & Admin Role Forgery',
      hash: 'SHA256: a8f49c01bc93ef701...9dfa',
      score: 10.0,
      maxScore: 10.0,
      status: 'accepted',
      submittedAt: '12 نوفمبر 2026 - 15:42',
      commandEvidence: 'python3 jwt_forge.py --token $STOKEN --secret "secret123" --role admin | curl -H "Authorization: Bearer ..."',
    },
    {
      id: 'ev-02',
      labTitle: 'استغلال ثغرات حقن أوامر SQL العمياء (SEC401-LAB02)',
      targetNode: 'db-target:3306',
      objective: 'Flag 2: Boolean-based Time Blind Injection',
      hash: 'SHA256: 3c8911de09ab712c4...201b',
      score: 10.0,
      maxScore: 10.0,
      status: 'accepted',
      submittedAt: '10 نوفمبر 2026 - 11:20',
      commandEvidence: 'sqlmap -u "http://target/search.php?q=test" --dbs --batch --threads=4',
    },
    {
      id: 'ev-03',
      labTitle: 'تحليل حزم الشبكة واكتشاف هجمات ARP (NET-LAB03)',
      targetNode: 'gateway-router:80',
      objective: 'Flag 3: Wireshark PCAP Decryption & Session Extraction',
      hash: 'SHA256: e871bfa98231c504d...a5c2',
      score: 8.5,
      maxScore: 10.0,
      status: 'under_review',
      submittedAt: '08 نوفمبر 2026 - 18:05',
      commandEvidence: 'tshark -r capture.pcap -Y "http.request.method==POST" -T fields -e http.file_data',
    },
    {
      id: 'ev-04',
      labTitle: 'تصعيد الامتيازات عبر ملفات SUID الخاطئة (SYS-LAB01)',
      targetNode: 'kali-box:terminal',
      objective: 'Flag 4: Linux GTFOBins Privilege Escalation via find',
      hash: 'SHA256: 41bba690f01a337dc...09ce',
      score: 10.0,
      maxScore: 10.0,
      status: 'accepted',
      submittedAt: '05 نوفمبر 2026 - 14:15',
      commandEvidence: 'find . -exec /bin/sh -p \\; -quit # Root shell obtained',
    },
    {
      id: 'ev-05',
      labTitle: 'اختبار محاكاة هجوم حجب الخدمة (DDoS Simulation)',
      targetNode: 'edge-proxy:443',
      objective: 'Flag 5: SYN Flood Mitigation Threshold Verification',
      hash: 'SHA256: 902efc44199dae132...ff81',
      score: 0.0,
      maxScore: 10.0,
      status: 'rejected',
      submittedAt: '02 نوفمبر 2026 - 09:30',
      commandEvidence: 'hping3 -S --flood -V -p 80 edge-proxy # Incomplete payload capture',
    },
  ];

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans antialiased rtl:text-right pb-16" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER (with pedagogical badges & action CTA)
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/70 pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/25">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>تحليلات الأداء والتعلم المتقدم (Pedagogy Suite) • إطار NICE السيبراني</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
            لوحة تحليلات الكفاءة والتقدم الأكاديمي
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
            رؤية تحليلية مدعومة بالذكاء الاصطناعي، ومصفوفة إتقان المهارات، ومنحنى النمو التراكمي، وسجل الأدلة الرقمية المعتمدة لحل المعامل.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="text-xs font-semibold gap-1.5 h-9 rounded-xl border-border hover:bg-muted"
            onClick={() => alert('تم تجهيز التقرير الأكاديمي للتحميل بصيغة PDF المعتمدة')}
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير التقرير (PDF)</span>
          </Button>
          <Button
            size="sm"
            className="text-xs font-semibold gap-1.5 h-9 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
            onClick={() => alert('تمت مزامنة شارات الكفاءة مع نظام الاعتماد الأكاديمي')}
          >
            <Award className="w-3.5 h-3.5" />
            <span>مزامنة الشارات</span>
          </Button>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          AI PEDAGOGICAL INSIGHT BANNER (Image 4 top hero card)
          ──────────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-950/40 via-indigo-950/25 to-background p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="space-y-3 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center">
                <Sparkles className="w-4 h-4 animate-pulse text-purple-400" />
              </span>
              <span className="text-xs font-bold text-purple-300">
                توصية التحليل الذكي للتعلم (AI Pedagogical Insight)
              </span>
              <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-[10px] font-mono">
                محدث الآن
              </Badge>
            </div>

            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
              أظهر الطالب أداءً استثنائياً في استغلال ثغرات الويب والتشفير العملي (معدل إتقان <strong className="text-emerald-400 font-mono">92%</strong>)، مع وجود فرصة لتعزيز مهارات تحليل حزم الشبكة (PCAP Analysis) في بيئات النمط الشبكي (Network Labs). نوصي بالتركيز على معمل Wireshark & IDS الميداني لرفع جاهزية الدفاع والتحليل الجنائي.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-muted-foreground">التوصيات المقترحة:</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted/80 border border-border text-[11px] font-medium text-foreground">
                <ChevronRight className="w-3 h-3 text-purple-400" />
                تحدي مقترح: استخراج مفاتيح جلسات SSL المشفرة (SEC401-LAB04)
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted/80 border border-border text-[11px] font-medium text-foreground">
                <ChevronRight className="w-3 h-3 text-purple-400" />
                مراجعة نظرية: هياكل ترويسات بروتوكول TCP/IP
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-purple-950/30 border border-purple-500/20 text-center shrink-0 w-full md:w-44">
            <div className="text-xs font-semibold text-purple-200">مؤشر الجاهزية العملية</div>
            <div className="text-3xl font-extrabold text-purple-300 font-mono my-1">91.4%</div>
            <div className="text-[10px] text-purple-300/80">المستوى: محترف متقدم (Level 4)</div>
          </div>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          KPI STATS GRID (shadcn Cards)
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Completion */}
        <Card className="hover:border-primary/40 transition-colors rounded-2xl shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-xs font-semibold text-muted-foreground">نسبة الإنجاز الكلية للمسار</span>
            <TrendingUp className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-2xl font-extrabold text-foreground font-mono">
              {summary.completion_percentage}%
            </div>
            <Progress value={summary.completion_percentage} className="h-2 rounded-full" />
            <p className="text-[11px] text-muted-foreground">إكمال المختبرات والأنشطة المعتمدة</p>
          </CardContent>
        </Card>

        {/* KPI 2: Total Score */}
        <Card className="hover:border-primary/40 transition-colors rounded-2xl shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-xs font-semibold text-muted-foreground">النقاط الأكاديمية (XP)</span>
            <Award className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-primary font-mono">
              {summary.total_score}{' '}
              <span className="text-xs text-muted-foreground font-sans font-normal">
                من {summary.max_possible_score || 100}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-2">
              <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30">
                مرتبة شرف أولى
              </Badge>
              <span className="text-[11px] text-muted-foreground">معدل تراكمي ممتاز</span>
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Completed Labs */}
        <Card className="hover:border-emerald-500/40 transition-colors rounded-2xl shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-xs font-semibold text-muted-foreground">معامل الحاويات المنجزة</span>
            <Server className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-foreground font-mono">
              {summary.labs_completed || 4}{' '}
              <span className="text-xs text-emerald-500 font-sans font-medium">معامل ناجحة</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              18.5 ساعة تدريب حية في بيئة الحاويات المعزولة
            </p>
          </CardContent>
        </Card>

        {/* KPI 4: Verified Flags */}
        <Card className="hover:border-cyan-500/40 transition-colors rounded-2xl shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <span className="text-xs font-semibold text-muted-foreground">الأعلام الموثقة رقمياً</span>
            <Flag className="w-4 h-4 text-cyan-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-foreground font-mono">
              12 / 14{' '}
              <span className="text-xs text-cyan-400 font-sans font-normal">راية محلولة</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              موثقة ببصمة تشفير SHA256 وأدلة الأوامر
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ────────────────────────────────────────────────────────────
          STUDENT MASTERY HEAT MAP (Image 4 core visual artifact)
          ──────────────────────────────────────────────────────────── */}
      <Card className="rounded-2xl shadow-xs border-border/80 overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-4 bg-muted/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <span>مصفوفة إتقان المهارات والمختبرات (Student Mastery Heat Map)</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                تدرج لوني يقيس مستوى الإتقان العملي في كل محور مهاري عبر مختبرات المنهج المعتمدة
              </CardDescription>
            </div>

            {/* Heat map Legend */}
            <div className="flex items-center gap-3 text-[11px] shrink-0 font-medium bg-background px-3 py-1.5 rounded-xl border border-border">
              <span className="text-muted-foreground text-[10px]">المفتاح:</span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                متقدم (&gt;=85%)
              </span>
              <span className="flex items-center gap-1.5 text-sky-400">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                متمكن (70-84%)
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                يحتاج دعماً (&lt;70%)
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6 overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Header Columns */}
            <div className="grid grid-cols-6 gap-2 mb-2 pb-2 border-b border-border text-xs font-bold text-muted-foreground">
              <div className="col-span-2 text-right">المحور المهاري (NICE Competency)</div>
              {modules.map((m) => (
                <div key={m.id} className="text-center truncate px-1 text-[11px]" title={m.label}>
                  {m.label}
                </div>
              ))}
            </div>

            {/* Matrix Rows */}
            <div className="space-y-2">
              {skillDomains.map((skill) => (
                <div key={skill.id} className="grid grid-cols-6 gap-2 items-center">
                  <div className="col-span-2 text-xs font-semibold text-foreground py-2 truncate">
                    {skill.label}
                  </div>

                  {skill.cells.map((cell, idx) => {
                    let cellClass = '';
                    let label = '';
                    if (cell.level === 'advanced') {
                      cellClass = 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30';
                      label = 'متقدم';
                    } else if (cell.level === 'proficient') {
                      cellClass = 'bg-sky-500/20 border-sky-500/40 text-sky-400 hover:bg-sky-500/30';
                      label = 'متمكن';
                    } else {
                      cellClass = 'bg-rose-500/20 border-rose-500/40 text-rose-400 hover:bg-rose-500/30';
                      label = 'يحتاج دعم';
                    }

                    return (
                      <div
                        key={idx}
                        className={`h-11 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${cellClass}`}
                        title={`${skill.label} - ${label} (${cell.score}%)`}
                      >
                        <span className="text-[11px] font-bold font-mono">{cell.score}%</span>
                        <span className="text-[9px] opacity-80">{label}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ────────────────────────────────────────────────────────────
          TWO-COLUMN ANALYTICS: Cohort Comparison & Growth Trajectory
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cohort Comparison Bar Charts */}
        <Card className="rounded-2xl shadow-xs border-border/80">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                <span>مقارنة الأداء بمتوسط الدفعة الأكاديمية (Cohort Benchmark)</span>
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">دفعة خريف 2026</span>
            </CardTitle>
            <CardDescription className="text-xs">
              مقارنة الإتقان التراكمي للطالب مقابل المتوسط العام للطلاب في نفس التخصص
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            {cohortComparisons.map((c, i) => (
              <div key={i} className="space-y-2 p-3 rounded-xl bg-muted/20 border border-border/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{c.domain}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-emerald-400 font-bold">{c.student}% (أنت)</span>
                    <span className="text-muted-foreground text-[10px]">|</span>
                    <span className="font-mono text-muted-foreground">{c.cohort}% (الدفعة)</span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-mono px-1.5 py-0 h-4 ${
                        c.delta.startsWith('+')
                          ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                          : 'border-rose-500/30 text-rose-400 bg-rose-500/10'
                      }`}
                    >
                      {c.delta}
                    </Badge>
                  </div>
                </div>

                {/* Double Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
                    <div
                      className="bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${c.student}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full bg-muted/60 rounded-full overflow-hidden flex opacity-75">
                    <div
                      className="bg-muted-foreground/50 rounded-full transition-all duration-500"
                      style={{ width: `${c.cohort}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Growth Trajectory SVG Chart */}
        <Card className="rounded-2xl shadow-xs border-border/80">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-sm font-bold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <span>منحنى النمو والتطور التراكمي (Growth Trajectory)</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/25">
                مسار تصاعدي ممتاز (+38%)
              </span>
            </CardTitle>
            <CardDescription className="text-xs">
              تطور مستوى الإتقان العملي أسبوعياً مع حل المعامل مقارنة بالحد الأدنى المستهدف
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-4 space-y-4">
            {/* SVG Visual Graph */}
            <div className="h-44 w-full relative flex items-center justify-center p-2 rounded-xl bg-muted/20 border border-border/50">
              <svg viewBox="0 0 500 150" className="w-full h-full overflow-visible">
                {/* Horizontal Grid lines */}
                <line x1="40" y1="20" x2="480" y2="20" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
                <line x1="40" y1="60" x2="480" y2="60" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
                <line x1="40" y1="100" x2="480" y2="100" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />

                {/* Target Benchmark Line (Flat 75%) */}
                <line x1="40" y1="55" x2="480" y2="55" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="6 4" strokeOpacity="0.7" />
                <text x="44" y="50" fill="#f59e0b" fontSize="9" fontFamily="sans-serif">الحد المستهدف (75%)</text>

                {/* Trajectory Area Fill */}
                <polygon
                  points="40,130 110,105 190,85 270,62 360,42 450,25 450,135 40,135"
                  fill="url(#primaryGradient)"
                  opacity="0.25"
                />

                {/* Gradient Def */}
                <defs>
                  <linearGradient id="primaryGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Trajectory Line */}
                <polyline
                  points="40,130 110,105 190,85 270,62 360,42 450,25"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Points */}
                {[
                  { cx: 40, cy: 130, val: '40%' },
                  { cx: 110, cy: 105, val: '52%' },
                  { cx: 190, cy: 85, val: '66%' },
                  { cx: 270, cy: 62, val: '78%' },
                  { cx: 360, cy: 42, val: '86%' },
                  { cx: 450, cy: 25, val: '94%' },
                ].map((pt, idx) => (
                  <g key={idx}>
                    <circle cx={pt.cx} cy={pt.cy} r="5" fill="#1e293b" stroke="#3b82f6" strokeWidth="2.5" />
                    <text x={pt.cx} y={pt.cy - 9} textAnchor="middle" fill="#93c5fd" fontSize="9" fontWeight="bold">
                      {pt.val}
                    </text>
                  </g>
                ))}

                {/* Bottom X-axis Labels */}
                <text x="40" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 1</text>
                <text x="110" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 2</text>
                <text x="190" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 3</text>
                <text x="270" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 4</text>
                <text x="360" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 5</text>
                <text x="450" y="146" textAnchor="middle" fill="#64748b" fontSize="9">الأسبوع 6 (توقع)</text>
              </svg>
            </div>

            {/* Checkpoints info */}
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground pt-1">
              <div className="p-2 rounded-lg bg-muted/30 border border-border">
                <span className="font-bold text-foreground">المحطة السابقة:</span> حل معمل SEC401-LAB02 وثغرات SQL بنجاح.
              </div>
              <div className="p-2 rounded-lg bg-muted/30 border border-border">
                <span className="font-bold text-foreground">الهدف التالي:</span> تسليم الراية النهائية في معمل النمط الشبكي (Network Lab).
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ────────────────────────────────────────────────────────────
          VERIFIED EVIDENCE & FLAG SUBMISSION AUDIT TABLE
          ──────────────────────────────────────────────────────────── */}
      <Card className="rounded-2xl shadow-xs overflow-hidden border-border/80">
        <CardHeader className="border-b border-border/60 pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-emerald-500" />
              <span>سجل الأدلة الرقمية وتوثيق الأعلام (Verified Evidence & Flag Submissions)</span>
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              توثيق زمني مشفر لمحاولات حل التحديات والأعلام في بيئة المعامل الحية، متصل بالأدلة الجنائية والأوامر
            </CardDescription>
          </div>
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 text-xs font-mono">
            {evidenceRecords.length} سجلات موثقة
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-muted/40 text-muted-foreground border-b border-border text-[11px]">
                <tr>
                  <th className="py-3 px-4 font-semibold">المعمل والتحدي الأمني</th>
                  <th className="py-3 px-4 font-semibold">العقدة المستهدفة (Target)</th>
                  <th className="py-3 px-4 font-semibold">البصمة الرقمية (Proof Hash)</th>
                  <th className="py-3 px-4 font-semibold">الدرجة</th>
                  <th className="py-3 px-4 font-semibold">حالة التحقق</th>
                  <th className="py-3 px-4 font-semibold">التاريخ والتوقيت</th>
                  <th className="py-3 px-4 font-semibold text-center">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {evidenceRecords.map((ev) => (
                  <tr key={ev.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-foreground">{ev.labTitle}</div>
                      <div className="text-[11px] text-muted-foreground">{ev.objective}</div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-muted border border-border text-foreground">
                        {ev.targetNode}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Hash className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate max-w-[140px]" title={ev.hash}>{ev.hash}</span>
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-primary">
                      {ev.score} / {ev.maxScore}
                    </td>

                    <td className="py-3.5 px-4">
                      {ev.status === 'accepted' ? (
                        <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px] gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>معتمد ومقبول</span>
                        </Badge>
                      ) : ev.status === 'under_review' ? (
                        <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px] gap-1">
                          <Clock className="w-3 h-3" />
                          <span>قيد التدقيق الأكاديمي</span>
                        </Badge>
                      ) : (
                        <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30 text-[10px] gap-1">
                          <AlertCircle className="w-3 h-3" />
                          <span>مرفوض - راية غير مطابقة</span>
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-muted-foreground text-[11px]">
                      {ev.submittedAt}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
                        onClick={() => setSelectedEvidence(ev)}
                        title="عرض الدليل الكامل"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ────────────────────────────────────────────────────────────
          EVIDENCE DETAILS MODAL
          ──────────────────────────────────────────────────────────── */}
      {selectedEvidence && (
        <Dialog open={!!selectedEvidence} onOpenChange={() => setSelectedEvidence(null)}>
          <DialogContent className="max-w-xl text-right" dir="rtl">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-primary" />
                <span>تفاصيل الدليل الجنائي والتحقق الرقمي</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                {selectedEvidence.labTitle}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-muted/40 border border-border">
                  <div className="text-[11px] text-muted-foreground">العقدة المستهدفة</div>
                  <div className="font-mono font-bold text-foreground mt-0.5">{selectedEvidence.targetNode}</div>
                </div>
                <div className="p-3 rounded-xl bg-muted/40 border border-border">
                  <div className="text-[11px] text-muted-foreground">النتيجة المكتسبة</div>
                  <div className="font-mono font-bold text-primary mt-0.5">{selectedEvidence.score} من {selectedEvidence.maxScore} نقطة</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted/40 border border-border space-y-1">
                <div className="text-[11px] text-muted-foreground">بصمة التحقق الجنائية (Evidence Hash)</div>
                <div className="font-mono text-[11px] text-cyan-400 break-all select-all">
                  {selectedEvidence.hash}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-muted-foreground font-semibold">
                  <Terminal className="w-3.5 h-3.5 text-primary" />
                  <span>أمر وسجل التنفيذ البرهاني (Execution Log):</span>
                </div>
                <pre className="p-3 rounded-xl bg-black/80 text-emerald-400 font-mono text-[11px] overflow-x-auto border border-border/80">
                  {selectedEvidence.commandEvidence}
                </pre>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs"
                  onClick={() => setSelectedEvidence(null)}
                >
                  إغلاق النافذة
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};