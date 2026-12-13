import React from 'react';
import { AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface SectionStateWrapperProps {
  id?: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  loading: boolean;
  error: string | null;
  hasData: boolean;
  isStale?: boolean;
  lastUpdated?: string | null;
  updateModeLabel?: string;
  onRetry?: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function formatTimeAr(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const SectionStateWrapper: React.FC<SectionStateWrapperProps> = ({
  id,
  title,
  subtitle,
  icon,
  loading,
  error,
  hasData,
  isStale = false,
  lastUpdated,
  updateModeLabel,
  onRetry,
  headerActions,
  children,
}) => {
  return (
    <section id={id} className="space-y-3.5 scroll-mt-20">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-2.5">
        <div className="flex items-center gap-2.5">
          {icon && (
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              {icon}
            </div>
          )}
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <span>{title}</span>
              {isStale && hasData && (
                <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/40">
                  بيانات قديمة (تعذر التحديث الأخير)
                </Badge>
              )}
            </h2>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {updateModeLabel && (
            <Badge variant="secondary" className="text-[10px] font-normal">
              {updateModeLabel}
            </Badge>
          )}
          {lastUpdated && (
            <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
              <Clock className="w-3 h-3 text-muted-foreground" />
              {formatTimeAr(lastUpdated)}
            </span>
          )}
          {headerActions}
        </div>
      </div>

      {/* Loading Skeleton when no prior data exists */}
      {loading && !hasData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4 space-y-3 border-border/60">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-32" />
            </Card>
          ))}
        </div>
      )}

      {/* Error with no prior data */}
      {error && !hasData && !loading && (
        <Card className="p-5 border-destructive/40 bg-destructive/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">تعذر تحميل بيانات «{title}»</p>
              <p className="text-xs text-muted-foreground mt-0.5">{error}</p>
            </div>
          </div>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5 shrink-0">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </Button>
          )}
        </Card>
      )}

      {/* Stale warning banner when keeping last known valid data */}
      {error && hasData && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
          <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            فشل التحديث الأخير ({error}) — يتم عرض آخر بيانات ناجحة بتاريخ {formatTimeAr(lastUpdated)}.
          </span>
          {onRetry && (
            <Button variant="ghost" size="sm" onClick={onRetry} className="h-7 text-xs gap-1">
              <RefreshCw className="w-3 h-3" />
              إعادة المحاولة
            </Button>
          )}
        </div>
      )}

      {/* Content */}
      {hasData && children}
    </section>
  );
};
