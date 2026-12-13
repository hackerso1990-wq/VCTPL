import React from 'react';
import { twMerge } from 'tailwind-merge';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'rectangular' | 'circular' | 'text';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = 'rectangular',
  ...props
}) => {
  const variantStyles = {
    rectangular: 'rounded-lg',
    circular: 'rounded-full',
    text: 'rounded h-4 my-1.5',
  };

  return (
    <div
      className={twMerge(
        'animate-pulse bg-navy-800/60 border border-navy-700/30',
        variantStyles[variant],
        className
      )}
      {...props}
    />
  );
};
