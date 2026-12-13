import React from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FlaskConical,
  Users,
  ClipboardList,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface CourseSidebarProps {
  courseId: string;
  courseTitle?: string;
  courseCode?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  className?: string;
}

export const CourseSidebar: React.FC<CourseSidebarProps> = ({
  courseId,
  courseTitle = 'المقرر الأكاديمي',
  courseCode = 'COURSE',
  collapsed,
  onToggleCollapse,
  className,
}) => {
  const location = useLocation();

  const courseNavItems = [
    {
      name: 'نظرة عامة',
      href: `/instructor/courses/${courseId}`,
      exact: true,
      icon: LayoutDashboard,
      description: 'الصفحة الرئيسية للمقرر وملخص المؤشرات',
    },
    {
      name: 'المعامل',
      href: `/instructor/courses/${courseId}/labs`,
      exact: false,
      icon: FlaskConical,
      description: 'المعامل المعتمدة ومقترحات المعامل الجديدة',
    },
    {
      name: 'الطلاب',
      href: `/instructor/courses/${courseId}/students`,
      exact: false,
      icon: Users,
      description: 'إدارة طلاب الشعبة ومتابعة تفاصيلهم',
    },
    {
      name: 'الأنشطة والتكليفات',
      href: `/instructor/courses/${courseId}/activities`,
      exact: false,
      icon: ClipboardList,
      description: 'التكليفات المعملية والأنشطة التفاعلية',
    },
    {
      name: 'التقدم والنتائج',
      href: `/instructor/courses/${courseId}/reports`,
      exact: false,
      icon: BarChart3,
      description: 'تقارير الأداء وجلسات التدريب',
    },
    {
      name: 'إعدادات المقرر',
      href: `/instructor/courses/${courseId}/settings`,
      exact: false,
      icon: Settings,
      description: 'بيانات المقرر الأكاديمية والصلاحيات',
    },
  ];

  return (
    <aside
      className={cn(
        'relative flex flex-col border-l border-border/80 bg-navy-950/95 backdrop-blur-xl transition-all duration-300 select-none z-30',
        collapsed ? 'w-16' : 'w-64',
        className
      )}
      dir="rtl"
    >
      {/* Course Context Header */}
      <div className="flex flex-col border-b border-border/80 p-3">
        <Link
          to="/instructor"
          className={cn(
            'flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-gold-400 transition-colors py-1.5 px-2 rounded-lg hover:bg-navy-900/60 mb-2',
            collapsed && 'justify-center px-0'
          )}
          title="العودة إلى لوحة المقررات الرئيسية"
        >
          <ArrowRight className="w-3.5 h-3.5 shrink-0 text-gold-400" />
          {!collapsed && <span>لوحة المقررات</span>}
        </Link>

        {!collapsed ? (
          <div className="bg-navy-900/80 rounded-xl p-2.5 border border-gold-500/20 shadow-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-gold-500/15 text-gold-300 border border-gold-500/30">
                {courseCode}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">مساحة المقرر</span>
            </div>
            <h2 className="text-xs font-bold text-foreground line-clamp-1" title={courseTitle}>
              {courseTitle}
            </h2>
          </div>
        ) : (
          <div className="flex justify-center py-1">
            <span
              className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30"
              title={`${courseCode}: ${courseTitle}`}
            >
              {courseCode.slice(0, 4)}
            </span>
          </div>
        )}
      </div>

      {/* Navigation List */}
      <nav aria-label="التنقل الداخلي للمقرر" className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        <TooltipProvider delayDuration={150}>
          {courseNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? location.pathname === item.href
              : location.pathname.startsWith(item.href);

            const linkContent = (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.exact}
                className={({ isActive: active }) =>
                  cn(
                    'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-200 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60',
                    active
                      ? 'bg-[#162544] text-white font-bold border border-gold-500/40 shadow-[0_0_12px_rgba(221,179,94,0.15)]'
                      : 'text-[#8E9EBA] hover:bg-[#162544]/60 hover:text-white border border-transparent',
                    collapsed && 'justify-center px-0 w-10 h-10 mx-auto'
                  )
                }
              >
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                    isActive ? 'text-gold-400' : 'text-[#8E9EBA] group-hover:text-white'
                  )}
                />
                {!collapsed && (
                  <div className="flex-1 flex flex-col min-w-0">
                    <span className="truncate">{item.name}</span>
                  </div>
                )}
              </NavLink>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                  <TooltipContent side="left" className="bg-navy-900 border-border text-foreground">
                    <p className="font-bold text-xs">{item.name}</p>
                    <p className="text-[10px] text-muted-foreground">{item.description}</p>
                  </TooltipContent>
                </Tooltip>
              );
            }

            return linkContent;
          })}
        </TooltipProvider>
      </nav>

      {/* Collapse / Expand Toggle Button Footer */}
      <div className="border-t border-border/80 p-2">
        <button
          onClick={onToggleCollapse}
          className={cn(
            'flex items-center gap-2 w-full rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-navy-900/60 hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/60',
            collapsed && 'justify-center px-0'
          )}
          title={collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
        >
          {collapsed ? (
            <ChevronLeft className="w-4 h-4 text-gold-400" />
          ) : (
            <>
              <ChevronRight className="w-4 h-4 text-gold-400 shrink-0" />
              <span>طي القائمة الجانبية</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
