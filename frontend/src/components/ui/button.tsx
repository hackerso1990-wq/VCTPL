import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground font-bold shadow-gold-sm hover:brightness-105 hover:shadow-gold-md border border-gold-300/40 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35)]',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm border border-destructive/40',
        outline:
          'border border-gold-500/35 bg-transparent hover:bg-accent/40 text-gold-400 hover:text-gold-300',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-accent border border-border shadow-navy-sm',
        ghost:
          'hover:bg-accent/60 text-muted-foreground hover:text-foreground',
        link:
          'text-gold-400 underline-offset-4 hover:underline',
        gold:
          'bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:from-gold-500 hover:to-gold-300 text-navy-950 font-extrabold shadow-gold-sm hover:shadow-gold-md border border-gold-300/70 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.45)]',
        cyber:
          'bg-cyber-blue/40 text-cyber-cyan border border-cyber-cyan/40 hover:bg-cyber-blue/60 hover:border-cyber-cyan shadow-[0_0_15px_rgba(0,210,255,0.15)]',
      },
      size: {
        default: 'h-10 px-4 py-2 gap-2',
        sm: 'h-8 rounded-lg px-3 text-xs gap-1.5',
        lg: 'h-12 rounded-xl px-8 text-base gap-2.5',
        icon: 'h-9 w-9',
        'icon-lg': 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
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
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
