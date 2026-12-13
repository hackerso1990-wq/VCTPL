import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Cpu,
  Server,
  Laptop,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';

interface HandshakeStep {
  stepIndex: number;
  name: string;
  flag: string;
  direction: 'client_to_server' | 'server_to_client' | 'bidirectional';
  seq: number;
  ack: number;
  statusText: string;
  technicalDetails: string;
  securityInsight: string;
  stateClient: string;
  stateServer: string;
}

const STEPS: HandshakeStep[] = [
  {
    stepIndex: 0,
    name: 'التهيئة وجاهزية القناة (Idle / Ready)',
    flag: 'NONE',
    direction: 'bidirectional',
    seq: 0,
    ack: 0,
    statusText: 'العميل والخادم جاهزان؛ لم يتم إرسال أي حزم بعد.',
    technicalDetails: 'Client (192.168.1.50:54321) [CLOSED]  |  Server (172.28.0.3:80) [LISTEN]',
    securityInsight: 'الخادم في وضع الاستماع (LISTEN) يقبل اتصالات المنافذ المسموحة بجدار الحماية فقط.',
    stateClient: 'CLOSED',
    stateServer: 'LISTEN',
  },
  {
    stepIndex: 1,
    name: 'الخطوة الأولى: إرسال حزمة المزامنة (SYN)',
    flag: 'SYN',
    direction: 'client_to_server',
    seq: 1000,
    ack: 0,
    statusText: 'يرسل العميل حزمة SYN برقم تسلسلي أولي (ISN) عشوائي لطلب إنشاء الجلسة.',
    technicalDetails: 'Client >> [SYN] Seq=1000, Win=65535, MSS=1460 >> Server:80',
    securityInsight: 'نقطة استغلال هجمات حجب الخدمة (SYN Flood)؛ يتم التصدي لها بواسطة آليات SYN Cookies في الكيرنل.',
    stateClient: 'SYN_SENT',
    stateServer: 'SYN_RCVD',
  },
  {
    stepIndex: 2,
    name: 'الخطوة الثانية: المزامنة والإقرار (SYN-ACK)',
    flag: 'SYN + ACK',
    direction: 'server_to_client',
    seq: 5000,
    ack: 1001,
    statusText: 'يقر الخادم باستلام حزمة العميل (Ack=1001) ويرسل رقمه التسلسلي الخاص (Seq=5000).',
    technicalDetails: 'Server:80 >> [SYN, ACK] Seq=5000, Ack=1001, Win=28960 >> Client',
    securityInsight: 'يجب أن تكون الأرقام التسلسلية غير قابلة للتخمين العشوائي لمنع هجمات انتحال جلسات TCP Spoofing.',
    stateClient: 'SYN_SENT',
    stateServer: 'SYN_RCVD',
  },
  {
    stepIndex: 3,
    name: 'الخطوة الثالثة: إقرار العميل وإتمام الاتصال (ACK)',
    flag: 'ACK',
    direction: 'client_to_server',
    seq: 1001,
    ack: 5001,
    statusText: 'يقر العميل برقم الخادم، وتنتقل حالة الاتصال إلى ESTABLISHED في كلا الطرفين.',
    technicalDetails: 'Client >> [ACK] Seq=1001, Ack=5001, Win=65535 >> Server:80 [ESTABLISHED]',
    securityInsight: 'اكتملت المصافحة الثلاثية بنجاح؛ أصبحت قناة الاتصال الآن مهيأة لنقل بيانات الطبقات العليا كـ HTTP.',
    stateClient: 'ESTABLISHED',
    stateServer: 'ESTABLISHED',
  },
  {
    stepIndex: 4,
    name: 'تبادل البيانات: طلب HTTP واستجابة الخادم',
    flag: 'PSH + ACK',
    direction: 'bidirectional',
    seq: 1001,
    ack: 5001,
    statusText: 'إرسال طلب GET للموقع واستلام الرد 200 OK محملًا بالبيانات المشفرة أو الترويسات.',
    technicalDetails: 'Client >> GET /index.html HTTP/1.1  <==>  Server >> HTTP/1.1 200 OK (Content-Length: 1420)',
    securityInsight: 'في بيئات التدريب السيبراني، يحلل المتدرب هذه المرحلة عبر Wireshark لكشف تسريب الحقول أو تزوير الشهادات.',
    stateClient: 'ESTABLISHED',
    stateServer: 'ESTABLISHED',
  },
];

export const TCPHandshakeSimulator: React.FC = () => {
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentStepIndex((prev) => (prev < STEPS.length - 1 ? prev + 1 : 0));
      }, 3500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying]);

  const step = STEPS[currentStepIndex];

  const handleNext = () => {
    setIsPlaying(false);
    setCurrentStepIndex((prev) => Math.min(STEPS.length - 1, prev + 1));
  };

  const handlePrev = () => {
    setIsPlaying(false);
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  return (
    <div className="rounded-3xl border border-white/[0.09] bg-navy-900/80 shadow-2xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] overflow-hidden backdrop-blur-xl">
      {/* Visualizer Top Bar */}
      <div className="flex flex-wrap items-center justify-between px-6 py-4 bg-navy-950/70 border-b border-white/[0.07] gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" />
          </div>
          <span className="text-xs text-gray-200 font-mono font-semibold">
            VCTP Network Protocol Visualizer • TCP / IP Stack
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="gold" size="sm">
            محاكاة تفاعلية مباشرة
          </Badge>
          <Link
            to="/student/simulations"
            className="text-[11px] text-gray-400 hover:text-gold-400 flex items-center gap-1 transition-colors mr-2 font-mono"
          >
            <span>المحاكي الكامل</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Network Nodes Diagram */}
        <div className="relative p-6 rounded-xl bg-navy-900/80 border border-navy-750 overflow-hidden">
          {/* Subtle Grid in background */}
          <div className="absolute inset-0 cyber-grid-dense opacity-20 pointer-events-none" />

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            {/* Client Node */}
            <div className="flex flex-col items-center text-center p-4 rounded-xl bg-navy-850/90 border border-navy-700/80 shadow-navy-sm">
              <div className="w-12 h-12 rounded-xl bg-navy-800 border border-gold-500/40 flex items-center justify-center text-gold-400 mb-2">
                <Laptop className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-white text-sm">محطة العميل (Client)</h4>
              <p className="font-mono text-[11px] text-gray-400 mt-0.5" style={{ direction: 'ltr' }}>
                192.168.1.50:54321
              </p>
              <div className="mt-2.5">
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                    step.stateClient === 'ESTABLISHED'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : step.stateClient === 'SYN_SENT'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'bg-navy-700 text-gray-400'
                  }`}
                >
                  {step.stateClient}
                </span>
              </div>
            </div>

            {/* In-Transit Connection & Packet Representation */}
            <div className="flex flex-col items-center justify-center text-center px-2 py-2">
              <div className="w-full flex items-center justify-center gap-2 mb-2">
                <div
                  className={`h-0.5 flex-1 transition-all duration-500 ${
                    step.direction === 'client_to_server'
                      ? 'bg-gradient-to-l from-gold-400 to-transparent'
                      : step.direction === 'server_to_client'
                      ? 'bg-gradient-to-r from-cyan-400 to-transparent'
                      : 'bg-navy-700'
                  }`}
                />
                <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-navy-950 border border-gold-500/40 text-gold-300 font-bold shadow-gold-sm">
                  {step.flag}
                </span>
                <div
                  className={`h-0.5 flex-1 transition-all duration-500 ${
                    step.direction === 'client_to_server'
                      ? 'bg-gradient-to-r from-gold-400 to-transparent'
                      : step.direction === 'server_to_client'
                      ? 'bg-gradient-to-l from-cyan-400 to-transparent'
                      : 'bg-navy-700'
                  }`}
                />
              </div>

              <div className="text-[11px] font-mono text-gray-300 mt-1">
                {step.direction === 'client_to_server' && '>> حزمة صادرة من العميل >>'}
                {step.direction === 'server_to_client' && '<< رد صادر من الخادم <<'}
                {step.direction === 'bidirectional' && '⇄ قناة الاتصال نشطة ⇄'}
              </div>
            </div>

            {/* Server Node */}
            <div className="flex flex-col items-center text-center p-4 rounded-xl bg-navy-850/90 border border-navy-700/80 shadow-navy-sm">
              <div className="w-12 h-12 rounded-xl bg-navy-800 border border-gold-500/40 flex items-center justify-center text-gold-400 mb-2">
                <Server className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-white text-sm">خادم الهدف (Web Server)</h4>
              <p className="font-mono text-[11px] text-gray-400 mt-0.5" style={{ direction: 'ltr' }}>
                172.28.0.3:80 (HTTP)
              </p>
              <div className="mt-2.5">
                <span
                  className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider ${
                    step.stateServer === 'ESTABLISHED'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      : step.stateServer === 'SYN_RCVD'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'bg-navy-700 text-gray-400'
                  }`}
                >
                  {step.stateServer}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Step Explanation & Security Note */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-2 p-4 rounded-xl bg-navy-900 border border-navy-750">
            <div className="flex items-center gap-2 text-gold-400 font-bold text-xs">
              <ShieldCheck className="w-4 h-4" />
              <span>{step.name}</span>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed">
              {step.statusText}
            </p>
            <div
              className="p-3 bg-navy-950 rounded-lg border border-navy-800 font-mono text-[11px] text-emerald-400 overflow-x-auto select-all"
              style={{ direction: 'ltr' }}
            >
              {step.technicalDetails}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-750 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-amber-400 text-xs font-semibold mb-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>الأهمية والتحليل الأمني</span>
              </div>
              <p className="text-[11px] text-gray-400 leading-relaxed">
                {step.securityInsight}
              </p>
            </div>

            <div className="pt-3 mt-3 border-t border-navy-800/80 flex items-center justify-between text-[10px] text-gray-500 font-mono">
              <span>RFC 793 / TCP SPEC</span>
              <span>المرحلة {currentStepIndex + 1} من {STEPS.length}</span>
            </div>
          </div>
        </div>

        {/* Playback Controls & Progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {/* Progress dots */}
          <div className="flex items-center gap-2">
            {STEPS.map((s, idx) => (
              <button
                key={s.stepIndex}
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentStepIndex(idx);
                }}
                className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition-all ${
                  idx === currentStepIndex
                    ? 'bg-gold-500 text-navy-950 shadow-gold-sm scale-105'
                    : 'bg-navy-850 text-gray-400 hover:bg-navy-800 hover:text-white border border-navy-750'
                }`}
                title={s.name}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {/* Stepper buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePrev}
              disabled={currentStepIndex === 0}
              leftIcon={<ChevronRight className="w-4 h-4" />}
            >
              السابق
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPlaying(!isPlaying)}
              leftIcon={
                isPlaying ? (
                  <Pause className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                )
              }
            >
              {isPlaying ? 'إيقاف مؤقت' : 'تشغيل تلقائي'}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleNext}
              disabled={currentStepIndex === STEPS.length - 1}
              rightIcon={<ChevronLeft className="w-4 h-4" />}
            >
              التالي
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              title="إعادة تعيين المحاكاة"
            >
              <RotateCcw className="w-3.5 h-3.5 text-gray-400 hover:text-white" />
            </Button>
          </div>

          {/* Direct CTA */}
          <Link to="/student/simulations">
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowLeft className="w-4 h-4" />}
              className="shadow-gold-sm text-xs"
            >
              تشغيل المحاكي المتقدم
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};
