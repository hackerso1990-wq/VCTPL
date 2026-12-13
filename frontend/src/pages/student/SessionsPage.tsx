import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { labApi } from '@/api/client';
import { LabSession } from '@/types';
import {
  Terminal,
  Play,
  RefreshCw,
  XCircle,
  StopCircle,
  Clock,
  Cpu,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export const SessionsPage: React.FC = () => {
  const [sessions, setSessions] = useState<LabSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const fetchSessions = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await labApi.getMySessions();
      setSessions(data);
    } catch (err: any) {
      toast.error('تعذر جلب جلسات المختبر', {
        description: err.message || 'يرجى مراجعة اتصال الخادم.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleCancelSession = async (sessionId: string) => {
    try {
      setActionLoadingId(sessionId);
      await labApi.cancelSession(sessionId);
      toast.info('تم إلغاء طلب الجلسة من الطابور');
      await fetchSessions(true);
    } catch (err: any) {
      toast.error('فشل إلغاء طلب الجلسة', { description: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleStopSession = async (sessionId: string) => {
    try {
      setActionLoadingId(sessionId);
      await labApi.stopSession(sessionId);
      toast.success('تم إنهاء جلسة المختبر وتحرير موارد الحاوية بنجاح');
      await fetchSessions(true);
    } catch (err: any) {
      toast.error('فشل إيقاف الجلسة', { description: err.message });
    } finally {
      setActionLoadingId(null);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'RUNNING':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px] font-mono gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>RUNNING</span>
          </Badge>
        );
      case 'QUEUED':
        return (
          <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[10px] font-mono gap-1">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>QUEUED</span>
          </Badge>
        );
      case 'PROVISIONING':
        return (
          <Badge className="bg-cyber-cyan/15 text-cyber-cyan border-cyber-cyan/30 text-[10px] font-mono gap-1">
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span>PROVISIONING</span>
          </Badge>
        );
      case 'STOPPED':
        return (
          <Badge variant="secondary" className="text-[10px] font-mono text-muted-foreground">
            STOPPED
          </Badge>
        );
      case 'FAILED':
        return (
          <Badge className="bg-rose-500/15 text-rose-500 border-rose-500/30 text-[10px] font-mono">
            FAILED
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
            <Terminal className="w-3.5 h-3.5" />
            <span>إدارة الحاويات المعزولة</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            جلسات المعامل والمختبرات النشطة
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            سجل كامل بجميع الحاويات المعزولة التي تم إنشاؤها لحسابك ومتابعة حالات دورة حياتها ومواردها
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchSessions(true)}
          disabled={refreshing}
          className="gap-2"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin text-primary')} />
          <span>تحديث السجل</span>
        </Button>
      </div>

      {/* ────────────────────────────────────────────────────────────
          SESSIONS LIST
          ──────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-2">
              <Skeleton className="h-6 w-1/4" />
              <Skeleton className="h-4 w-1/2" />
            </Card>
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <Terminal className="w-12 h-12 mx-auto text-muted-foreground" />
          <h3 className="text-base font-bold text-foreground">لا توجد جلسات مختبر مسجلة حتى الآن</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            يمكنك بدء جلسة معملية جديدة معزولة من خلال استعراض التكليفات الأكاديمية المطروحة.
          </p>
          <div className="pt-2">
            <Link to="/student/assignments">
              <Button size="sm" className="bg-primary text-primary-foreground hover:opacity-90">
                تصفح التكليفات المعملية
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {sessions.map((session) => (
            <Card
              key={session.id}
              className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-primary/40 transition-colors shadow-sm"
            >
              <div className="flex items-start sm:items-center gap-4">
                <div
                  className={cn(
                    'w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0',
                    session.status === 'RUNNING'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500'
                      : 'bg-muted border-border text-muted-foreground'
                  )}
                >
                  <Terminal className="w-5 h-5" />
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-foreground">
                      جلسة: {session.id.slice(0, 14)}...
                    </span>
                    {getStatusBadge(session.status)}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-mono">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>بدء الطلب: {new Date(session.created_at).toLocaleTimeString('ar-SA')}</span>
                    </span>
                    {session.expires_at && (
                      <span>
                        الصلاحية حتى: {new Date(session.expires_at).toLocaleTimeString('ar-SA')}
                      </span>
                    )}
                    <span className="text-foreground">العقد: {session.nodes?.length || 2} حاويات معزولة</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 justify-end pt-3 md:pt-0 border-t md:border-t-0 border-border">
                {session.status === 'RUNNING' ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleStopSession(session.id)}
                      disabled={actionLoadingId === session.id}
                      className="border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs"
                    >
                      <StopCircle className="w-3.5 h-3.5 ml-1" />
                      <span>{actionLoadingId === session.id ? 'جارٍ الإنهاء...' : 'إيقاف'}</span>
                    </Button>
                    <Link to={`/student/workspace/${session.id}`}>
                      <Button
                        size="sm"
                        className="bg-primary text-primary-foreground hover:opacity-90 text-xs gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>فتح بيئة العمل</span>
                      </Button>
                    </Link>
                  </>
                ) : session.status === 'QUEUED' ? (
                  <>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleCancelSession(session.id)}
                      disabled={actionLoadingId === session.id}
                      className="text-xs"
                    >
                      <XCircle className="w-3.5 h-3.5 ml-1" />
                      <span>إلغاء الطلب</span>
                    </Button>
                    <Link to={`/student/workspace/${session.id}`}>
                      <Button variant="outline" size="sm" className="text-xs gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>متابعة الطابور</span>
                      </Button>
                    </Link>
                  </>
                ) : session.status === 'PROVISIONING' ? (
                  <Link to={`/student/workspace/${session.id}`}>
                    <Button size="sm" className="bg-primary text-primary-foreground hover:opacity-90 text-xs gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>متابعة التجهيز</span>
                    </Button>
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground font-mono">مكتملة ومحررة</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
