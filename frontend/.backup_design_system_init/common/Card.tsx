import React from 'react';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'surface' | 'glass' | 'interactive' | 'cyber' | 'gold';
  glow?: 'none' | 'gold' | 'navy' | 'green';
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  glow = 'none',
  className,
  ...props
}) => {
  const variantStyles = {
    default:
      'bg-navy-900/90 backdrop-blur-md border border-white/[0.08] shadow-navy-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]',
    surface:
      'bg-navy-850/90 backdrop-blur-md border border-white/[0.07] shadow-navy-sm shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]',
    glass:
      'bg-navy-900/75 backdrop-blur-xl border border-white/[0.09] shadow-navy-lg shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]',
    interactive:
      'bg-navy-900/90 hover:bg-navy-850/95 backdrop-blur-md border border-white/[0.08] hover:border-gold-500/45 shadow-navy-md hover:shadow-gold-sm shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer',
    cyber:
      'bg-navy-900/90 backdrop-blur-md border border-white/[0.08] shadow-navy-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] relative overflow-hidden before:absolute before:top-0 before:left-0 before:right-0 before:h-[2px] before:bg-gradient-to-r before:from-gold-400 before:via-gold-500 before:to-transparent',
    gold:
      'bg-navy-900/90 backdrop-blur-md border border-gold-500/40 shadow-gold-sm relative overflow-hidden',
  };

  const glowStyles = {
    none: '',
    gold: 'shadow-[0_0_20px_rgba(221,179,94,0.18)] border-gold-500/40',
    navy: 'shadow-[0_4px_24px_rgba(7,11,20,0.7)]',
    green: 'shadow-[0_0_20px_rgba(0,229,153,0.18)] border-emerald-500/35',
  };

  return (
    <div
      className={twMerge(
        'rounded-2xl text-gray-100 transition-all duration-200',
        variantStyles[variant],
        glowStyles[glow],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={twMerge('px-5 py-4 border-b border-navy-750/70 flex items-center justify-between', className)}
    {...props}
  />
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  className,
  ...props
}) => (
  <h3
    className={twMerge('text-base font-bold text-white tracking-tight', className)}
    {...props}
  />
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  className,
  ...props
}) => (
  <p
    className={twMerge('text-xs text-gray-400 leading-relaxed', className)}
    {...props}
  />
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div className={twMerge('p-5 space-y-3', className)} {...props} />
);

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={twMerge('px-5 py-3.5 border-t border-navy-750/70 flex items-center', className)}
    {...props}
  />
);
