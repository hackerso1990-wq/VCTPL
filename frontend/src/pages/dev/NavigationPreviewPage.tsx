import React from 'react';
import { Navigation5 } from '@/components/ui/navigation-5';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const NavigationPreviewPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen w-full bg-neutral-100 transition-colors duration-200 dark:bg-neutral-900">
      {/* Dev Control Bar */}
      <div className="border-b border-neutral-200 bg-white/80 px-6 py-3 backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-950/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-neutral-500">
              Dev Preview
            </span>
            <span className="rounded bg-neutral-200 px-2 py-0.5 text-xs font-mono dark:bg-neutral-800 dark:text-neutral-300">
              Navigation-5 Component
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              className="gap-2 text-xs"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>الوضع الفاتح (Light)</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>الوضع الداكن (Dark)</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Actual Navigation-5 Component */}
      <div className="w-full">
        <Navigation5 />
      </div>

      {/* Demo Content */}
      <div className="mx-auto max-w-5xl px-6 py-20 text-center">
        <h1 className="text-3xl font-extrabold text-neutral-900 dark:text-white sm:text-4xl">
          Navigation-5 Component Preview
        </h1>
        <p className="mt-4 text-base text-neutral-600 dark:text-neutral-400">
          معاينة حية للمكون الأصلي مع اختبار كافة التفاعلات، القوائم المنسدلة، القائمة الجانبية للشاشات الصغيرة، والوضعين الداكن والفاتح.
        </p>
      </div>
    </div>
  );
};
