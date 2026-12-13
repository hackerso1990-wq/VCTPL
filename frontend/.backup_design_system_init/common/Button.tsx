import React from 'react';
import { twMerge } from 'tailwind-merge';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'gold'
  | 'danger'
  | 'outline'
  | 'ghost';

export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  className,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-navy-950 disabled:opacity-50 disabled:cursor-not-allowed select-none rounded-xl active:scale-[0.98]';

  const variantStyles: Record<ButtonVariant, string> = {
    primary:
      'bg-gradient-to-b from-gold-400 to-gold-500 hover:from-gold-300 hover:to-gold-400 text-navy-950 font-bold shadow-gold-sm hover:shadow-gold-md border border-gold-300/60 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] focus:ring-gold-400',
    secondary:
      'bg-navy-850 hover:bg-navy-800 text-gray-200 border border-white/[0.08] hover:border-gold-500/40 shadow-navy-sm shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] focus:ring-navy-600',
    gold:
      'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:from-gold-500 hover:to-gold-300 text-navy-950 font-extrabold shadow-gold-sm hover:shadow-gold-md border border-gold-300/70 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.45)] focus:ring-gold-400',
    danger:
      'bg-rose-700 hover:bg-rose-600 text-white shadow-sm border border-rose-600/40 focus:ring-rose-500',
    outline:
      'bg-transparent hover:bg-navy-850/70 text-gold-400 border border-gold-500/35 hover:border-gold-400 focus:ring-gold-500',
    ghost:
      'bg-transparent hover:bg-navy-850/60 text-gray-300 hover:text-white border border-transparent focus:ring-navy-700',
  };

  const sizeStyles: Record<ButtonSize, string> = {
    sm: 'text-xs px-3.5 py-1.5 gap-1.5',
    md: 'text-sm px-4.5 py-2.2 gap-2',
    lg: 'text-base px-6 py-2.8 gap-2.5',
  };

  return (
    <button
      className={twMerge(baseStyles, variantStyles[variant], sizeStyles[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        <>
          {leftIcon && <span className="shrink-0">{leftIcon}</span>}
          {children}
          {rightIcon && <span className="shrink-0">{rightIcon}</span>}
        </>
      )}
    </button>
  );
};
