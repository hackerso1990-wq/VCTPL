import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 font-medium rounded-full border transition-colors select-none',
  {
    variants: {
      variant: {
        default: 'bg-secondary text-secondary-foreground border-border',
        primary: 'bg-gold-500/10 text-gold-400 border-gold-500/30',
        secondary: 'bg-secondary/80 text-muted-foreground border-border/80',
        destructive: 'bg-destructive/15 text-destructive border-destructive/30',
        outline: 'text-foreground border-border bg-transparent',
        success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        warning: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
        danger: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        gold: 'bg-gold-500/15 text-gold-400 border-gold-500/40 shadow-gold-sm',
        cyber: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
        queued: 'bg-amber-500/20 text-amber-400 border-amber-500/40 animate-pulse',
        provisioning: 'bg-sky-500/20 text-sky-400 border-sky-500/40 animate-pulse',
        running: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
        stopped: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
        failed: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
      },
      size: {
        sm: 'text-[11px] px-2 py-0.5',
        md: 'text-xs px-2.5 py-0.5',
        lg: 'text-sm px-3.5 py-1',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

const dotColors: Record<string, string> = {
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

function Badge({
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  children,
  ...props
}: BadgeProps) {
  const resolvedVariant = variant || 'default';
  return (
    <span
      className={cn(badgeVariants({ variant: resolvedVariant, size }), className)}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full shrink-0',
            dotColors[resolvedVariant] || 'bg-gray-400'
          )}
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
