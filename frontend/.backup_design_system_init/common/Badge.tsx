import React from 'react';
import { twMerge } from 'tailwind-merge';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'gold'
  | 'cyber'
  | 'queued'
  | 'provisioning'
  | 'running'
  | 'stopped'
  | 'failed';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md' | 'lg';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'md',
  dot = false,
  className,
  ...props
}) => {
  const variantStyles: Record<BadgeVariant, string> = {
    default: 'bg-navy-800 text-gray-300 border-navy-700',
    primary: 'bg-gold-500/10 text-gold-400 border-gold-500/30',
    secondary: 'bg-navy-850 text-gray-400 border-navy-750',
    success: 'bg-emerald-950/40 text-emerald-400 border-emerald-500/30',
    warning: 'bg-amber-950/40 text-amber-400 border-amber-500/30',
    danger: 'bg-rose-950/40 text-rose-400 border-rose-500/30',
    gold: 'bg-gold-500/15 text-gold-400 border-gold-500/40 shadow-[0_0_10px_rgba(198,161,91,0.1)]',
    cyber: 'bg-sky-950/40 text-sky-400 border-sky-500/30',
    queued: 'bg-amber-950/50 text-amber-400 border-amber-500/40 animate-pulse',
    provisioning: 'bg-sky-950/50 text-sky-400 border-sky-500/40 animate-pulse',
    running: 'bg-emerald-950/50 text-emerald-400 border-emerald-500/40',
    stopped: 'bg-slate-900/60 text-slate-400 border-slate-700/50',
    failed: 'bg-rose-950/60 text-rose-400 border-rose-500/50',
  };

  const dotColors: Record<BadgeVariant, string> = {
    default: 'bg-gray-400',
    primary: 'bg-gold-400',
    secondary: 'bg-gray-500',
    success: 'bg-emerald-400',
    warning: 'bg-amber-400',
    danger: 'bg-rose-400',
    gold: 'bg-gold-400',
    cyber: 'bg-sky-400',
    queued: 'bg-amber-400 animate-ping',
    provisioning: 'bg-sky-400 animate-ping',
    running: 'bg-emerald-400',
    stopped: 'bg-slate-400',
    failed: 'bg-rose-500',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-0.5',
    lg: 'text-sm px-3.5 py-1',
  };

  return (
    <span
      className={twMerge(
        'inline-flex items-center gap-1.5 font-medium rounded-full border transition-colors',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {dot && <span className={twMerge('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />}
      {children}
    </span>
  );
};
