import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { cn } from '@/lib/utils';

export const ModernAppShell: React.FC = () => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vctp_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const isWorkspace = location.pathname.includes('/workspace/');
  const isInstructorMain = location.pathname === '/instructor' || location.pathname === '/instructor/';
  const isInstructorCourseWorkspace = location.pathname.startsWith('/instructor/courses');
  const hideAppSidebar = isInstructorMain || isInstructorCourseWorkspace;

  // Toggle and persist sidebar collapsed state
  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vctp_sidebar_collapsed', String(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  }, []);

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleToggleCollapse();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleCollapse]);

  return (
    <div className="min-h-screen flex bg-background text-foreground antialiased selection:bg-gold-500/30 selection:text-gold-200">
      {/* Collapsible Sidebar (Hidden on small screens, handled via Sheet in AppHeader) */}
      {!hideAppSidebar && (
        <div className="hidden lg:block shrink-0 h-screen sticky top-0">
          <AppSidebar
            collapsed={collapsed}
            onToggleCollapse={handleToggleCollapse}
            className="h-full"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AppHeader
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          hideSidebarToggle={hideAppSidebar}
        />

        <main
          className={cn(
            'flex-1 min-w-0 transition-all duration-200',
            isWorkspace || isInstructorCourseWorkspace
              ? 'p-0 w-full overflow-hidden'
              : 'w-full p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto'
          )}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default ModernAppShell;
