import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'rectangular' | 'circular' | 'text';
}

function Skeleton({
  className,
  variant = 'rectangular',
  ...props
}: SkeletonProps) {
  const variantStyles = {
    rectangular: 'rounded-xl',
    circular: 'rounded-full',
    text: 'rounded-md h-4 my-1.5',
  };

  return (
    <div
      className={cn(
        'animate-pulse bg-muted/70 border border-border/40',
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
}

export { Skeleton };
