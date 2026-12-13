import React from 'react';
import { Toaster as Sonner } from 'sonner';
import { useTheme } from '@/context/ThemeContext';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'dark' } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      dir="rtl"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-navy-900 group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-navy-lg group-[.toaster]:rounded-xl font-sans text-xs',
          description: 'group-[.toast]:text-muted-foreground text-[11px]',
          actionButton:
            'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground font-bold text-xs rounded-lg',
          cancelButton:
            'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground text-xs rounded-lg',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
