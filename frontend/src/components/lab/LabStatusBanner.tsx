import React, { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  StopCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../common/Button';
import { LabSession } from '../../types';

interface LabStatusBannerProps {
  session: LabSession;
  onStopSession?: () => void;
  onRequestNewSession?: () => void;
  stopping?: boolean;
}

export const LabStatusBanner: React.FC<LabStatusBannerProps> = ({
  session,
  onStopSession,
  onRequestNewSession,
  stopping = false,
}) => {
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    if (session.status !== 'RUNNING' || !session.expires_at) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const expires = new Date(session.expires_at!).getTime();
      const diff = expires - now;

      if (diff <= 0) {
        setTimeLeft('00:00:00 (انتهت الجلسة)');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const pad = (n: number) => n.toString().padStart(2, '0');
      setTimeLeft(`${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [session.status, session.expires_at]);

  if (session.status === 'RUNNING') {
    return (
      <div className="bg-navy-900 border border-emerald-500/40 rounded-xl p-4 shadow-navy-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-950/50 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm sm:text-base">المختبر قيد التشغيل والعمل</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-950/40 text-emerald-400 border border-emerald-500/40">
                ACTIVE LAB
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              الحاويات التفاعلية والشبكة المعزولة جاهزة لتنفيذ التمارين العملية.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-navy-950 px-3.5 py-1.5 rounded-lg border border-navy-750 text-xs font-mono">
            <Clock className="w-3.5 h-3.5 text-gold-400" />
            <span className="text-gray-400">الوقت المتبقي:</span>
            <span className="text-gold-400 font-bold tracking-wider">{timeLeft || 'جاري الحساب...'}</span>
          </div>

          {onStopSession && (
            <Button
              variant="danger"
              size="sm"
              onClick={onStopSession}
              loading={stopping}
              leftIcon={<StopCircle className="w-4 h-4" />}
            >
              إنهاء المختبر
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (session.status === 'QUEUED') {
    return (
      <div className="bg-navy-900 border border-amber-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-950/50 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm sm:text-base">طلب المختبر في قائمة الانتظار</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-950/40 text-amber-400 border border-amber-500/40">
                QUEUED
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              يقوم عامل الطابور المركزي بحجز موارد الحاويات والشبكة المعزولة...
            </p>
          </div>
        </div>

        {onStopSession && (
          <Button variant="danger" size="sm" onClick={onStopSession}>
            إلغاء الطلب
          </Button>
        )}
      </div>
    );
  }

  if (session.status === 'PROVISIONING') {
    return (
      <div className="bg-navy-900 border border-gold-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navy-800 border border-gold-500/40 flex items-center justify-center text-gold-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-sm sm:text-base">جاري إنشاء وتشغيل حاويات المختبر</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-gold-500/15 text-gold-400 border border-gold-500/40">
                PROVISIONING
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              يتم إطلاق شبكة Docker وإنشاء جسر الاتصال الآمن مع خادم الطرفية.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (session.status === 'STOPPED') {
    return (
      <div className="bg-navy-900 border border-navy-750 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-navy-800 border border-navy-700 flex items-center justify-center text-gray-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-white text-sm sm:text-base">جلسة المختبر متوقفة ومنتهية</span>
            <p className="text-xs text-gray-400 mt-0.5">
              تم تنظيف حاويات Docker وتحرير موارد المعالج والذاكرة.
            </p>
          </div>
        </div>

        {onRequestNewSession && (
          <Button
            variant="primary"
            size="sm"
            onClick={onRequestNewSession}
            leftIcon={<RefreshCw className="w-4 h-4 text-navy-950" />}
          >
            طلب جلسة جديدة
          </Button>
        )}
      </div>
    );
  }

  // FAILED
  return (
    <div className="bg-navy-900 border border-rose-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-rose-950/50 border border-rose-500/40 flex items-center justify-center text-rose-400">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div>
          <span className="font-bold text-white text-sm sm:text-base">تعذر تشغيل بيئة المختبر</span>
          <p className="text-xs text-rose-300 mt-0.5">
            {(session as any).error_message || 'حدث خطأ غير متوقع أثناء إطلاق بيئة الحاويات المعزولة.'}
          </p>
        </div>
      </div>

      {onRequestNewSession && (
        <Button variant="outline" size="sm" onClick={onRequestNewSession}>
          محاولة جديدة
        </Button>
      )}
    </div>
  );
};
