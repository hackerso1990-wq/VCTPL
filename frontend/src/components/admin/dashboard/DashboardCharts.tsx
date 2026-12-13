import React from 'react';
import { cn } from '@/lib/utils';

interface BarItem {
  id: string;
  label: string;
  sublabel?: string;
  value: number;
  unit?: string;
  colorClass?: string;
  onClick?: () => void;
}

export const HorizontalDistributionBars: React.FC<{
  items: BarItem[];
  emptyText?: string;
}> = ({ items, emptyText = 'لا توجد بيانات كافية للعرض.' }) => {
  if (!items || items.length === 0) {
    return <p className="text-xs text-muted-foreground py-4 text-center">{emptyText}</p>;
  }

  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
        return (
          <div
            key={item.id}
            onClick={item.onClick}
            className={cn(
              'space-y-1',
              item.onClick && 'cursor-pointer group'
            )}
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={cn('font-medium text-foreground truncate', item.onClick && 'group-hover:text-primary transition-colors')}>
                  {item.label}
                </span>
                {item.sublabel && (
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0" dir="ltr">
                    {item.sublabel}
                  </span>
                )}
              </div>
              <span className="font-mono font-bold text-foreground shrink-0">
                {item.value} {item.unit || ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all duration-500', item.colorClass || 'bg-primary')}
                style={{ width: `${Math.max(item.value > 0 ? 4 : 0, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const SimpleTrendChart: React.FC<{
  points: Array<{ date: string; count: number }>;
  emptyText?: string;
}> = ({ points, emptyText = 'لا توجد تسجيلات طلابية خلال الفترة المحددة.' }) => {
  if (!points || points.length === 0) {
    return <p className="text-xs text-muted-foreground py-6 text-center">{emptyText}</p>;
  }

  const maxCount = Math.max(...points.map((p) => p.count), 1);

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-1.5 h-32 pt-4 px-1 border-b border-border/60" dir="ltr">
        {points.map((pt) => {
          const hPct = Math.round((pt.count / maxCount) * 100);
          return (
            <div
              key={pt.date}
              className="flex-1 flex flex-col items-center justify-end gap-1 h-full group min-w-[16px]"
              title={`${pt.date}: ${pt.count}`}
            >
              <span className="text-[10px] font-mono text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                {pt.count}
              </span>
              <div
                className="w-full max-w-[28px] rounded-t-md bg-primary/80 group-hover:bg-primary transition-all"
                style={{ height: `${Math.max(pt.count > 0 ? 8 : 2, hPct)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground px-1" dir="ltr">
        <span>{points[0]?.date}</span>
        {points.length > 1 && <span>{points[points.length - 1]?.date}</span>}
      </div>
    </div>
  );
};

export const ExecutionRatioBar: React.FC<{
  total: number;
  success: number;
  failed: number;
}> = ({ total, success, failed }) => {
  if (total === 0) {
    return <p className="text-xs text-muted-foreground py-4 text-center">لا توجد عمليات تشغيل خلال الفترة المختارة.</p>;
  }

  const successPct = Math.round((success / total) * 100);
  const failedPct = Math.round((failed / total) * 100);
  const otherPct = Math.max(0, 100 - successPct - failedPct);

  return (
    <div className="space-y-3">
      <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex" dir="ltr">
        {successPct > 0 && (
          <div className="bg-emerald-500 h-full transition-all" style={{ width: `${successPct}%` }} title={`ناجحة: ${success}`} />
        )}
        {failedPct > 0 && (
          <div className="bg-rose-500 h-full transition-all" style={{ width: `${failedPct}%` }} title={`فاشلة: ${failed}`} />
        )}
        {otherPct > 0 && (
          <div className="bg-amber-500 h-full transition-all" style={{ width: `${otherPct}%` }} title="قيد التجهيز/الانتظار" />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-emerald-500 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          ناجحة: {success} ({successPct}%)
        </span>
        <span className="flex items-center gap-1.5 text-rose-500 font-medium">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          فاشلة: {failed} ({failedPct}%)
        </span>
        <span className="text-muted-foreground font-mono">الإجمالي: {total}</span>
      </div>
    </div>
  );
};
