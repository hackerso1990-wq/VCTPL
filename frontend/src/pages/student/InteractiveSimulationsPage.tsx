import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Cpu,
  Globe,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Server,
  Shield,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const InteractiveSimulationsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialSim = searchParams.get('simId') === 'sim-tcp-http' ? 'tcp-http' : 'dns';
  const [activeSimulation, setActiveSimulation] = useState<'dns' | 'tcp-http'>(initialSim);

  // --- DNS Simulation State ---
  const [dnsStep, setDnsStep] = useState<number>(0);
  const [dnsWithCache, setDnsWithCache] = useState<boolean>(false);

  const dnsSteps = [
    {
      title: 'البداية: المتصفح يطلب عنوان نطاق',
      actor: 'العميل (Client Browser)',
      action: 'المستخدم يكتب www.vctp.edu.sa في المتصفح. يقوم المتصفح بفحص الكاش المحلي أولاً.',
      packet: 'Query: A? www.vctp.edu.sa',
      cacheHit: false,
    },
    {
      title: 'الخطوة 1: الاستعلام التكراري إلى Recursive Resolver',
      actor: 'محلل DNS (ISP / DNS Resolver)',
      action: 'يتم إرسال الطلب إلى خادم DNS المخصص للشبكة (8.8.8.8 أو خادم الجامعة).',
      packet: 'Recursive Query: A www.vctp.edu.sa',
      cacheHit: false,
    },
    {
      title: 'الخطوة 2: استعلام الخادم الجذري (Root Nameserver)',
      actor: 'Root Nameserver (.)',
      action: 'الخادم الجذري لا يملك IP الموقع، ولكنه يعيد قائمة خوادم نطاق المستوى الأعلى (TLD) الخاصة بـ .sa.',
      packet: 'Referral: Check .sa TLD Servers (ns1.nic.net.sa)',
      cacheHit: false,
    },
    {
      title: 'الخطوة 3: استعلام خادم TLD الخاص بـ .sa',
      actor: 'TLD Nameserver (.sa)',
      action: 'خادم النطاق الوطني .sa يحيل الطلب إلى خوادم النطاق الفرعي .edu.sa ثم الخادم المعتمد.',
      packet: 'Referral: Check Authoritative DNS for vctp.edu.sa',
      cacheHit: false,
    },
    {
      title: 'الخطوة 4: الخادم المعتمد يجيب بعنوان IP الفعلي',
      actor: 'Authoritative Nameserver (ns1.vctp.edu.sa)',
      action: 'الخادم الموثوق يملك سجل A الأصلي ويعيد: 172.28.0.3 مع زمن بقاء TTL=3600 ثانية.',
      packet: 'Answer: www.vctp.edu.sa IN A 172.28.0.3 (TTL=3600)',
      cacheHit: false,
    },
    {
      title: 'الخطوة 5: حفظ النتيجة في الكاش وإعادتها للمتصفح',
      actor: 'محلل DNS + المتصفح',
      action: 'يقوم المحلل بتخزين السجل في الكاش المحلي لتسريع الاستعلامات القادمة، ثم يعيد الـ IP للمتصفح لبدء الاتصال.',
      packet: 'Final Resolved: 172.28.0.3 -> Ready for HTTP Socket',
      cacheHit: true,
    },
  ];

  // --- TCP & HTTP Simulation State ---
  const [tcpStep, setTcpStep] = useState<number>(0);

  const tcpSteps = [
    {
      title: 'الخطوة 1: إرسال حزمة المزامنة (SYN)',
      sender: 'العميل (192.168.1.50:54321)',
      receiver: 'خادم الويب (172.28.0.3:80)',
      packet: 'TCP [SYN] Seq=1000, Win=65535',
      stateClient: 'SYN-SENT',
      stateServer: 'LISTEN -> SYN-RCVD',
      explanation: 'العميل ينشئ رقم تسلسل أولي عشوائي (ISN=1000) ويطلب فتح قناة اتصال موثوقة.',
    },
    {
      title: 'الخطوة 2: استجابة الخادم بالموافقة والمزامنة (SYN-ACK)',
      sender: 'خادم الويب (172.28.0.3:80)',
      receiver: 'العميل (192.168.1.50:54321)',
      packet: 'TCP [SYN, ACK] Seq=5000, Ack=1001',
      stateClient: 'SYN-SENT -> ESTABLISHED',
      stateServer: 'SYN-RCVD',
      explanation: 'الخادم يقر باستلام حزمة العميل (Ack=1001) ويرسل رقم تسلسله الخاص (Seq=5000).',
    },
    {
      title: 'الخطوة 3: إقرار العميل واكتمال المصافحة (ACK)',
      sender: 'العميل (192.168.1.50:54321)',
      receiver: 'خادم الويب (172.28.0.3:80)',
      packet: 'TCP [ACK] Seq=1001, Ack=5001',
      stateClient: 'ESTABLISHED',
      stateServer: 'ESTABLISHED',
      explanation: 'اكتملت المصافحة الثلاثية بنجاح! القناة أصبحت جاهزة لتبادل بيانات طبقة التطبيق.',
    },
    {
      title: 'الخطوة 4: إرسال طلب HTTP GET عبر القناة الموثوقة',
      sender: 'العميل (192.168.1.50:54321)',
      receiver: 'خادم الويب (172.28.0.3:80)',
      packet: 'HTTP GET /index.html HTTP/1.1 [Host: target.vctp.edu]',
      stateClient: 'ESTABLISHED',
      stateServer: 'ESTABLISHED',
      explanation: 'المتصفح يرسل ترويسات طلب الصفحة والمحتوى المطلوب عبر مقبس TCP المفتوح.',
    },
    {
      title: 'الخطوة 5: استجابة خادم الويب برمز 200 OK والمحتوى',
      sender: 'خادم الويب (172.28.0.3:80)',
      receiver: 'العميل (192.168.1.50:54321)',
      packet: 'HTTP/1.1 200 OK [Content-Type: text/html, 1540 bytes]',
      stateClient: 'ESTABLISHED',
      stateServer: 'ESTABLISHED',
      explanation: 'خادم Apache يرسل ترويسات الاستجابة متبوعة بجسم صفحة HTML، والمتصفح يبدأ التصيير.',
    },
    {
      title: 'الخطوة 6: إنهاء الاتصال بطريقة آمنة (FIN-ACK Teardown)',
      sender: 'العميل / الخادم',
      receiver: 'الطرف المقابل',
      packet: 'TCP [FIN, ACK] -> TCP [ACK]',
      stateClient: 'TIME-WAIT -> CLOSED',
      stateServer: 'CLOSED',
      explanation: 'يتم إغلاق قناة الاتصال وتحرير منافذ الذاكرة والمقابس بنجاح.',
    },
  ];

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>المحاكاة البصرية داخل المتصفح (Browser-Only)</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            مختبر المحاكاة البصرية لبروتوكولات الشبكات
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            تدريب تفاعلي فوري يعمل بنسبة 100% داخل المتصفح لفهم آليات تدفق الشبكات والأمان دون الحاجة لحاويات
          </p>
        </div>

        {/* Simulator Switcher Tabs */}
        <div className="flex items-center gap-1.5 bg-muted p-1 rounded-xl border border-border">
          <button
            onClick={() => setActiveSimulation('dns')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
              activeSimulation === 'dns'
                ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            محاكاة تدفق DNS
          </button>
          <button
            onClick={() => setActiveSimulation('tcp-http')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all',
              activeSimulation === 'tcp-http'
                ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            محاكاة مصافحة TCP وHTTP
          </button>
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          1. DNS RESOLUTION SIMULATION
          ──────────────────────────────────────────────────────────── */}
      {activeSimulation === 'dns' && (
        <Card className="p-6 space-y-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                محاكاة تدفق استعلامات DNS (Recursive vs Iterative Resolution)
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                تتبع خطوات تحويل الاسم <code className="text-primary font-mono font-bold">www.vctp.edu.sa</code> إلى عنوان IP
              </CardDescription>
            </div>

            <label className="flex items-center gap-2 cursor-pointer bg-muted px-3 py-1.5 rounded-lg border border-border text-xs">
              <input
                type="checkbox"
                checked={dnsWithCache}
                onChange={(e) => {
                  setDnsWithCache(e.target.checked);
                  if (e.target.checked) setDnsStep(5);
                  else setDnsStep(0);
                }}
                className="rounded text-primary focus:ring-0"
              />
              <span className="text-foreground text-xs font-medium">
                محاكاة وجود النتيجة في الكاش (Cache Hit)
              </span>
            </label>
          </div>

          {/* Visual Node Architecture */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            {[
              { label: 'العميل (Browser)', role: 'Client', icon: Globe, stepActive: dnsStep === 0 || dnsStep === 5 },
              { label: 'محلل DNS (Resolver)', role: 'Recursive', icon: Cpu, stepActive: dnsStep === 1 || dnsStep === 5 },
              { label: 'خادم الجذر (Root .)', role: 'Root NS', icon: Server, stepActive: dnsStep === 2 },
              { label: 'خادم TLD (.sa)', role: 'TLD NS', icon: Server, stepActive: dnsStep === 3 },
              { label: 'الخادم المعتمد', role: 'Authoritative', icon: Shield, stepActive: dnsStep === 4 },
            ].map((node, i) => {
              const Icon = node.icon;
              return (
                <div
                  key={i}
                  className={cn(
                    'p-3.5 rounded-xl border transition-all duration-200',
                    node.stepActive
                      ? 'bg-primary/10 border-primary/50 shadow-sm scale-102'
                      : 'bg-muted/40 border-border opacity-70'
                  )}
                >
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg mx-auto flex items-center justify-center mb-1.5',
                      node.stepActive
                        ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-bold text-foreground leading-tight">{node.label}</p>
                  <span className="text-[10px] text-muted-foreground font-mono mt-0.5 block">{node.role}</span>
                </div>
              );
            })}
          </div>

          {/* Current Step Description Card */}
          <div className="bg-muted/30 p-5 rounded-xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary font-mono">
                الخطوة {dnsStep + 1} من {dnsSteps.length}
              </span>
              <Badge variant="outline" className={dnsSteps[dnsStep].cacheHit ? 'border-emerald-500/30 text-emerald-500' : 'border-primary/30 text-primary'}>
                {dnsSteps[dnsStep].actor}
              </Badge>
            </div>

            <h4 className="text-sm font-bold text-foreground">{dnsSteps[dnsStep].title}</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">{dnsSteps[dnsStep].action}</p>

            <div
              className="bg-card p-3 rounded-lg border border-border text-left font-mono text-xs text-primary shadow-sm"
              style={{ direction: 'ltr' }}
            >
              <span className="text-muted-foreground block text-[10px]">// Captured Packet Data:</span>
              <span>{dnsSteps[dnsStep].packet}</span>
            </div>
          </div>

          {/* Stepper Controls */}
          <div className="flex items-center justify-between pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDnsStep(Math.max(0, dnsStep - 1))}
              disabled={dnsStep === 0}
              className="gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الخطوة السابقة</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDnsStep(0)}
              className="gap-1.5 text-muted-foreground"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة البداية</span>
            </Button>

            <Button
              size="sm"
              onClick={() => setDnsStep(Math.min(dnsSteps.length - 1, dnsStep + 1))}
              disabled={dnsStep === dnsSteps.length - 1}
              className="bg-primary text-primary-foreground hover:opacity-90 gap-1.5"
            >
              <span>الخطوة التالية</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      )}

      {/* ────────────────────────────────────────────────────────────
          2. TCP 3-WAY HANDSHAKE & HTTP SIMULATION
          ──────────────────────────────────────────────────────────── */}
      {activeSimulation === 'tcp-http' && (
        <Card className="p-6 space-y-5 shadow-sm">
          <div className="border-b border-border pb-4">
            <CardTitle className="text-base font-bold text-foreground">
              محاكاة مصافحة TCP الثلاثية وتبادل طلبات HTTP (TCP 3-Way Handshake)
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              تتبع مسار الأعلام (Flags) وأرقام التسلسل Seq وأرقام التأكيد Ack بين العميل وخادم الويب
            </CardDescription>
          </div>

          {/* Two Endpoints Visualizer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-muted/30 border border-primary/30 space-y-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                <span className="font-bold text-foreground text-xs">جهاز العميل (Client)</span>
              </div>
              <div className="font-mono text-xs text-muted-foreground space-y-1">
                <p>IP: <span className="text-foreground font-semibold">192.168.1.50</span> : Port: <span className="text-primary">54321</span></p>
                <p>
                  Socket State:{' '}
                  <span className="text-emerald-500 font-bold">
                    {tcpSteps[tcpStep].stateClient}
                  </span>
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-muted/30 border border-emerald-500/30 space-y-2">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-500" />
                <span className="font-bold text-foreground text-xs">خادم الويب (Web Server)</span>
              </div>
              <div className="font-mono text-xs text-muted-foreground space-y-1">
                <p>IP: <span className="text-foreground font-semibold">172.28.0.3</span> : Port: <span className="text-emerald-500">80</span></p>
                <p>
                  Socket State:{' '}
                  <span className="text-emerald-500 font-bold">
                    {tcpSteps[tcpStep].stateServer}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Live Packet Frame (LTR) */}
          <div className="bg-muted/30 p-5 rounded-xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-primary font-mono">
                المرحلة {tcpStep + 1} من {tcpSteps.length}: {tcpSteps[tcpStep].title}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                {tcpSteps[tcpStep].sender} ➔ {tcpSteps[tcpStep].receiver}
              </span>
            </div>

            <div
              className="p-3 bg-card rounded-lg border border-border text-left font-mono text-xs text-primary shadow-sm"
              style={{ direction: 'ltr' }}
            >
              {tcpSteps[tcpStep].packet}
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {tcpSteps[tcpStep].explanation}
            </p>
          </div>

          {/* Stepper Controls */}
          <div className="flex items-center justify-between pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTcpStep(Math.max(0, tcpStep - 1))}
              disabled={tcpStep === 0}
              className="gap-1.5"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الخطوة السابقة</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTcpStep(0)}
              className="gap-1.5 text-muted-foreground"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة المصافحة</span>
            </Button>

            <Button
              size="sm"
              onClick={() => setTcpStep(Math.min(tcpSteps.length - 1, tcpStep + 1))}
              disabled={tcpStep === tcpSteps.length - 1}
              className="bg-primary text-primary-foreground hover:opacity-90 gap-1.5"
            >
              <span>الخطوة التالية</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
