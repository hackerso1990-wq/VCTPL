import React from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, LucideIcon } from 'lucide-react';

export interface StatsCardProps {
  title: string;
  value: string | number;
  change?: {
    value: string | number;
    isPositive?: boolean;
    period?: string;
  };
  icon?: LucideIcon;
  variant?: 'gold' | 'cyber' | 'emerald' | 'default';
  description?: string;
  className?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  change,
  icon: Icon,
  variant = 'gold',
  description,
  className,
}) => {
  const iconVariants = {
    gold: 'bg-gold-500/10 text-gold-400 border border-gold-500/25 shadow-gold-sm',
    cyber: 'bg-cyan-500/10 text-cyber-cyan border border-cyber-cyan/25 shadow-cyber-sm',
    emerald: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
    default: 'bg-navy-800 text-gray-300 border border-navy-700',
  };

  return (
    <div
      className={cn(
        'rounded-2xl p-5 bg-navy-900/90 border border-navy-750/80 backdrop-blur-md shadow-navy-md hover:border-gold-500/35 transition-all duration-200 group relative overflow-hidden',
        className
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-gray-400 block tracking-tight mb-1">
            {title}
          </span>
          <h4 className="text-2xl font-black text-white tracking-tight font-mono">
            {value}
          </h4>
        </div>

        {Icon && (
          <div
            className={cn(
              'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
              iconVariants[variant]
            )}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {(change || description) && (
        <div className="mt-3.5 pt-3 border-t border-navy-800/80 flex items-center justify-between text-xs">
          {change ? (
            <div className="flex items-center gap-1.5 font-medium">
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-bold text-xs',
                  change.isPositive ? 'text-emerald-400' : 'text-rose-400'
                )}
              >
                {change.isPositive ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span dir="ltr">{change.value}</span>
              </span>
              <span className="text-gray-400 text-[11px]">
                {change.period || 'مقارنة بالأسبوع الماضي'}
              </span>
            </div>
          ) : (
            <span className="text-gray-400 text-[11px]">{description}</span>
          )}
        </div>
      )}
    </div>
  );
};
