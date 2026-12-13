import React from 'react';
import { twMerge } from 'tailwind-merge';

interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'busy' | 'pending';
  label?: string;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  className,
}) => {
  const statusConfig = {
    online: {
      dot: 'bg-cyber-green',
      glow: 'shadow-[0_0_8px_rgba(22,199,154,0.6)]',
      text: 'متصل',
    },
    offline: {
      dot: 'bg-gray-500',
      glow: '',
      text: 'غير متصل',
    },
    busy: {
      dot: 'bg-cyber-amber',
      glow: 'shadow-[0_0_8px_rgba(245,166,35,0.6)]',
      text: 'مشغول',
    },
    pending: {
      dot: 'bg-cyber-cyan animate-ping',
      glow: 'shadow-[0_0_8px_rgba(0,210,255,0.6)]',
      text: 'قيد التجهيز',
    },
  };

  const config = statusConfig[status];

  return (
    <div className={twMerge('inline-flex items-center gap-2 text-xs', className)}>
      <span className="relative flex h-2.5 w-2.5">
        {status === 'online' && (
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyber-green opacity-75" />
        )}
        <span
          className={twMerge(
            'relative inline-flex rounded-full h-2.5 w-2.5',
            config.dot,
            config.glow
          )}
        />
      </span>
      {label && <span className="text-gray-300 font-medium">{label}</span>}
      {!label && <span className="text-gray-300 font-medium">{config.text}</span>}
    </div>
  );
};
