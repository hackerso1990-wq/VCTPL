import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'surface' | 'glass' | 'interactive' | 'cyber' | 'gold';
  glow?: 'none' | 'gold' | 'navy' | 'green';
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', glow = 'none', children, ...props }, ref) => {
    const variantStyles = {
      default:
        'bg-card text-card-foreground border border-border shadow-sm',
      surface:
        'bg-secondary/50 text-secondary-foreground border border-border/80 shadow-navy-sm',
      glass:
        'glass-panel border-white/10 dark:border-white/[0.08]',
      interactive:
        'bg-card text-card-foreground border border-border hover:border-gold-500/40 shadow-sm hover:shadow-gold-sm transition-all duration-200 hover:-translate-y-0.5 cursor-pointer',
      cyber:
        'bg-card text-card-foreground border border-border relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-[2px] before:bg-gradient-to-r before:from-gold-400 before:via-gold-500 before:to-transparent',
      gold:
        'bg-card text-card-foreground border border-gold-500/40 shadow-gold-sm relative overflow-hidden',
    };

    const glowStyles = {
      none: '',
      gold: 'shadow-[0_0_20px_rgba(221,179,94,0.18)] border-gold-500/40',
      navy: 'shadow-[0_4px_24px_rgba(7,11,20,0.7)]',
      green: 'shadow-[0_0_20px_rgba(0,229,153,0.18)] border-emerald-500/35',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'rounded-2xl transition-all duration-200',
          variantStyles[variant],
          glowStyles[glow],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);
Card.displayName = 'Card';

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 p-6 border-b border-border/60', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      'text-base font-bold leading-none tracking-tight text-foreground',
      className
    )}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-xs text-muted-foreground leading-relaxed', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-5', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center p-6 pt-0 border-t border-border/60', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
