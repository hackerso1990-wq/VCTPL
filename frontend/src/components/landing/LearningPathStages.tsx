import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Cpu,
  Terminal,
  ArrowLeft,
  CheckCircle,
  Sparkles,
  Layers,
  Code2,
  Shield,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';

interface StageInfo {
  id: 'learn' | 'simulate' | 'apply';
  stepNumber: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  keyOutputs: string[];
  interfaceType: string;
  previewTitle: string;
  previewCode: string;
  primaryActionLabel: string;
  primaryActionRoute: string;
  secondaryActionLabel: string;
  secondaryActionRoute: string;
}

const STAGES: StageInfo[] = [
  {
    id: 'learn',
    stepNumber: '01',
    title: 'تعلّم المفاهيم',
    subtitle: 'Foundation & Principles',
    icon: BookOpen,
    description:
      'استكشاف البنية المعرفية النظرية عبر المكتبة المركزية الموحدة؛ فهم مواصفات البروتوكولات، أطر التصنيف السيبراني (NICE / MITRE ATT&CK)، وآليات الحماية والدفاع قبل لمس سطر الأوامر.',
    keyOutputs: [
      'فهم دقيق لترويسات الحزم ومسارات تدفق البيانات',
      'التعرف على تصنيفات الثغرات ونواقل الهجمات (Attack Vectors)',
      'دراسة سيناريوهات افتراضية موثقة ومعتمدة أكاديمياً',
    ],
    interfaceType: 'المكتبة المركزية • وثائق وأدلة معيارية',
    previewTitle: 'VCTP Central Library • Knowledge Unit Preview',
    previewCode: `[METADATA]
Domain: Network Security & Defense
Topic: TCP/IP Stack Vulnerabilities & State Machine
Curriculum: Cyber Engineering Year 3 - Yemeni University
Outcome: Understand 3-Way Handshake, SYN Flood mitigation, and sequence forecasting.`,
    primaryActionLabel: 'استكشاف محتويات المكتبة',
    primaryActionRoute: '/library',
    secondaryActionLabel: 'استعراض المقررات المتاحة',
    secondaryActionRoute: '/explore',
  },
  {
    id: 'simulate',
    stepNumber: '02',
    title: 'حاكِ البروتوكول',
    subtitle: 'Browser-Based Simulation',
    icon: Cpu,
    description:
      'محاكاة تفاعلية بصرية تعمل فوريًا داخل المتصفح بدون أي تثبيت لبرامج إضافية. تمكّن الطالب من مراقبة الحزم وتفكيك طبقاتها (DNS Resolution, TCP Handshake, HTTP) خطوة بخطوة بالتحكم الكامل في التدفق.',
    keyOutputs: [
      'رؤية بصرية حية لحركة الحزم بين العميل والخادم',
      'تحليل وتغيير معلمات الحزم (Flags, Ports, Sequences)',
      'استيعاب لحظي لأسباب فشل الاتصال ونقاط التدخل الأمني',
    ],
    interfaceType: 'محاكي فوري بالمتصفح • Web Audio & Canvas',
    previewTitle: 'VCTP Visual Simulation Engine • Real-time Trace',
    previewCode: `>> DNS Query: resolver.univ.local >> IN A cyber-lab.internal
<< DNS Response: cyber-lab.internal -> 172.28.0.3 (TTL=300)
>> TCP SYN: 192.168.1.50:54321 -> 172.28.0.3:80 [Seq=1000]
<< TCP SYN-ACK: 172.28.0.3:80 -> 192.168.1.50:54321 [Seq=5000, Ack=1001]
>> TCP ACK: [ESTABLISHED] Handshake completed in 1.4ms.`,
    primaryActionLabel: 'تجربة المحاكي التفاعلي',
    primaryActionRoute: '/student/simulations',
    secondaryActionLabel: 'الانتقال إلى محاكي TCP',
    secondaryActionRoute: '/student/simulations',
  },
  {
    id: 'apply',
    stepNumber: '03',
    title: 'طبّق في مختبر معزول',
    subtitle: 'Isolated Docker Practice',
    icon: Terminal,
    description:
      'الانتقال للبيئة العملية الحقيقية: إطلاق حاويات Docker معزولة ومحمية مخصصة لكل طالب عبر شبكات خاصة (Isolated Bridges)، والاتصال بطرفية Linux كاملة الصلاحيات مع أدوات الأمن السيبراني الفعلية.',
    keyOutputs: [
      'تنفيذ أوامر الفحص والتحليل والاختراق على أنظمة واقعية',
      'عزل كامل يمنع أي تأثير جانبي على الشبكة الجامعية',
      'تقييم آلي ومتابعة من قِبل عضو هيئة التدريس',
    ],
    interfaceType: 'Docker Orchestration • Linux Web Terminal (xterm.js)',
    previewTitle: 'Interactive Web Terminal • xterm.js / PTY Session',
    previewCode: `ali@vctp-sandbox:~$ docker-isolate --verify-cgroups
[OK] Memory limit: 256MB | CPU quota: 0.5 cores
[OK] Network bridge: vctp-br-lab402 (Isolated)
ali@vctp-sandbox:~$ wireshark-cli -i eth0 -c 3
Capturing on 'eth0'
1 0.000000 192.168.1.50 -> 172.28.0.3 TCP 74 54321 > 80 [SYN]
2 0.000412 172.28.0.3 -> 192.168.1.50 TCP 74 80 > 54321 [SYN, ACK]
3 0.000598 192.168.1.50 -> 172.28.0.3 TCP 66 54321 > 80 [ACK]`,
    primaryActionLabel: 'تسجيل الدخول للمختبرات',
    primaryActionRoute: '/login',
    secondaryActionLabel: 'استكشاف المقررات والمختبرات',
    secondaryActionRoute: '/explore',
  },
];

export const LearningPathStages: React.FC = () => {
  const [activeStageId, setActiveStageId] = useState<'learn' | 'simulate' | 'apply'>('simulate');

  const currentStage = STAGES.find((s) => s.id === activeStageId) || STAGES[1];
  const IconComponent = currentStage.icon;

  return (
    <div className="space-y-8">
      {/* 3 Step Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STAGES.map((stage) => {
          const isSelected = stage.id === activeStageId;
          const StageIcon = stage.icon;

          return (
            <button
              key={stage.id}
              onClick={() => setActiveStageId(stage.id)}
              className={`p-5 rounded-2xl text-right transition-all duration-200 border relative group ${
                isSelected
                  ? 'bg-navy-900 border-gold-500 shadow-gold-sm ring-1 ring-gold-500/40'
                  : 'bg-navy-950/70 border-navy-750 hover:bg-navy-900/60 hover:border-navy-700'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${
                    isSelected
                      ? 'bg-gold-500 text-navy-950 font-bold'
                      : 'bg-navy-850 text-gold-400 border border-gold-500/20'
                  }`}
                >
                  <StageIcon className="w-5 h-5" />
                </div>
                <span className="font-mono text-sm font-extrabold text-gold-400/80">
                  {stage.stepNumber}
                </span>
              </div>

              <h3 className="text-base font-bold text-white mb-1">
                {stage.title}
              </h3>
              <p className="text-xs text-gray-400 font-mono" style={{ direction: 'ltr' }}>
                {stage.subtitle}
              </p>

              {/* Bottom active indicator */}
              <div
                className={`mt-4 h-1 rounded-full transition-all duration-300 ${
                  isSelected ? 'bg-gold-500 w-full' : 'bg-transparent w-0'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Dynamic Stage Details & Interactive Mockup */}
      <div className="p-6 sm:p-8 rounded-2xl bg-navy-900/90 border border-navy-750 shadow-navy-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Details Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-2">
              <Badge variant="gold" size="sm">
                المرحلة {currentStage.stepNumber}
              </Badge>
              <span className="text-xs text-gray-400 font-medium">
                {currentStage.interfaceType}
              </span>
            </div>

            <h3 className="text-2xl font-extrabold text-white">
              {currentStage.title} — {currentStage.subtitle}
            </h3>

            <p className="text-sm text-gray-300 leading-relaxed">
              {currentStage.description}
            </p>

            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold text-gold-400 uppercase tracking-wider">
                المخرجات والمهارات المكتسبة:
              </h4>
              <ul className="space-y-2 text-xs text-gray-300">
                {currentStage.keyOutputs.map((item, index) => (
                  <li key={index} className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4">
              <Link to={currentStage.primaryActionRoute}>
                <Button
                  variant="primary"
                  size="md"
                  rightIcon={<ArrowLeft className="w-4 h-4" />}
                  className="shadow-gold-sm text-xs font-bold"
                >
                  {currentStage.primaryActionLabel}
                </Button>
              </Link>

              <Link to={currentStage.secondaryActionRoute}>
                <Button variant="secondary" size="md" className="text-xs">
                  {currentStage.secondaryActionLabel}
                </Button>
              </Link>
            </div>
          </div>

          {/* Interactive Code / Mockup Preview Column */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-navy-750 bg-navy-950 shadow-navy-md overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-navy-900/90 border-b border-navy-750">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                  <span className="text-[11px] text-gray-400 font-mono ml-2">
                    {currentStage.previewTitle}
                  </span>
                </div>
                <Code2 className="w-4 h-4 text-gray-500" />
              </div>

              <div
                className="p-4 sm:p-5 font-mono text-xs leading-relaxed bg-navy-950 text-gray-200 overflow-x-auto select-all"
                style={{ direction: 'ltr' }}
              >
                <pre className="font-mono text-xs whitespace-pre-wrap">
                  {currentStage.previewCode}
                </pre>
              </div>

              <div className="px-4 py-2 bg-navy-900/50 border-t border-navy-800 flex items-center justify-between text-[11px] text-gray-400">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Interactive Engine Ready</span>
                </span>
                <span className="font-mono text-gray-500">VCTP CORE</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
