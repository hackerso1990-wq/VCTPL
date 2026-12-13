import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number;
  max?: number;
  variant?: 'gold' | 'cyber' | 'emerald' | 'default';
  showLabel?: boolean;
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, max = 100, variant = 'gold', showLabel = false, ...props }, ref) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

    const barVariants = {
      default: 'bg-primary',
      gold: 'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 shadow-gold-sm',
      cyber: 'bg-gradient-to-r from-cyber-blue via-cyber-cyan to-cyber-emerald shadow-[0_0_12px_rgba(0,210,255,0.35)]',
      emerald: 'bg-gradient-to-r from-emerald-600 to-emerald-400',
    };

    return (
      <div className="w-full space-y-1">
        {showLabel && (
          <div className="flex justify-between items-center text-xs font-mono text-muted-foreground">
            <span>التقدم الإجمالي</span>
            <span className="font-bold text-foreground">{Math.round(percentage)}%</span>
          </div>
        )}
        <div
          ref={ref}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={value}
          className={cn(
            'relative h-2 w-full overflow-hidden rounded-full bg-secondary/80 border border-border/50',
            className
          )}
          {...props}
        >
          <div
            className={cn('h-full transition-all duration-500 ease-out rounded-full', barVariants[variant])}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  }
);
Progress.displayName = 'Progress';

export { Progress };
