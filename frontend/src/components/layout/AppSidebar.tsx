import React from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Award,
  TrendingUp,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Layers,
  HelpCircle,
  Building2,
  ArrowUpRight,
  Shield,
  FileCode,
  Home,
  Monitor,
  Database,
  History,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface NavItem {
  name: string;
  enName?: string;
  href: string;
  icon: React.ElementType;
}

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  className?: string;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  className,
}) => {
  const { user, primaryRole, homePath } = useAuth();
  const location = useLocation();

  // Canonical 6 Core Student Navigation Items (VCTP-RD-01 Specification)
  const canonicalStudentLinks: NavItem[] = [
    { name: 'لوحة التحكم', enName: 'Dashboard', href: '/student/dashboard', icon: LayoutDashboard },
    { name: 'مقرراتي التدريبية', enName: 'Courses', href: '/student/courses', icon: BookOpen },
    { name: 'التدريب الذاتي', enName: 'Self-Paced', href: '/student/self-paced', icon: Award },
    { name: 'سجل الإنجاز والمهارات', enName: 'Progress', href: '/student/progress', icon: TrendingUp },
    { name: 'مركز الإشعارات', enName: 'Notifications', href: '/student/notifications', icon: Bell },
    { name: 'الملف والإعدادات', enName: 'Settings', href: '/student/profile', icon: Settings },
  ];

  const instructorLinks: NavItem[] = [
    { name: 'لوحة الأستاذ', href: '/instructor', icon: GraduationCap },
    { name: 'مقترحات المحتوى', href: '/instructor/proposals', icon: FileCode },
  ];

  const platformAdminLinks: NavItem[] = [
    { name: 'الرئيسية', href: '/admin-portal', icon: Home },
    { name: 'الجامعات', href: '/admin/universities', icon: Building2 },
    { name: 'مراقبة المنصة', href: '/admin-portal#section-services', icon: Monitor },
    { name: 'الموارد والمختبرات', href: '/admin-portal#section-labs', icon: Database },
    { name: 'السجلات والتدقيق', href: '/admin-portal#section-activities', icon: History },
    { name: 'التنبيهات والإشعارات', href: '/admin-portal#section-alerts', icon: Bell },
  ];

  const universityAdminLinks: NavItem[] = [
    { name: 'إدارة طلاب الجامعة والحصص', href: '/university/students', icon: Building2 },
    { name: 'الهوية البصرية وإعدادات الجامعة', href: '/university/settings', icon: Settings },
  ];

  const renderNavGroup = (title: string, links: NavItem[]) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 py-1.5 text-[10px] font-bold text-[#8E9EBA] uppercase tracking-wider text-right">
          {title}
        </div>
      )}
      {links.map((item) => {
        const Icon = item.icon;
        const hasHash = item.href.includes('#');
        const isActive = hasHash
          ? `${location.pathname}${location.hash}` === item.href
          : item.href === '/admin-portal'
          ? location.pathname === '/admin-portal' && !location.hash
          : location.pathname === item.href ||
            (item.href !== '/student/dashboard' && location.pathname.startsWith(item.href));

        const linkContent = (
          <NavLink
            key={item.href}
            to={item.href}
            className={() =>
              cn(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-200 select-none',
                isActive
                  ? primaryRole === 'platform_admin'
                    ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25'
                    : 'bg-[#162544] text-white font-bold border border-[#00E5FF]/40 shadow-[0_0_12px_rgba(0,229,255,0.15)]'
                  : 'text-[#8E9EBA] hover:bg-[#162544]/60 hover:text-white border border-transparent',
                collapsed && 'justify-center px-0 w-10 h-10 mx-auto'
              )
            }
          >
            <Icon
              className={cn(
                'w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110',
                isActive ? 'text-white' : 'text-[#8E9EBA] group-hover:text-white'
              )}
            />
            {!collapsed && <span className="truncate">{item.name}</span>}
          </NavLink>
        );

        if (collapsed) {
          return (
            <TooltipProvider key={item.href} delayDuration={100}>
              <Tooltip>
                <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                <TooltipContent side="left" className="bg-[#111C33] border-[#1E2D4E] text-xs text-white font-sans">
                  {item.name}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        }

        return linkContent;
      })}
    </div>
  );

  return (
    <aside
      className={cn(
        'relative flex flex-col border-l border-[#1E2D4E] bg-[#090E1A] transition-all duration-300 ease-in-out shrink-0 select-none z-30 font-sans text-right',
        collapsed ? 'w-16' : 'w-64',
        className
      )}
    >
      {/* Brand & Context Header */}
      <div className="flex items-center justify-between p-3.5 border-b border-[#1E2D4E] h-16">
        <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'justify-center w-full')}>
          <div className="w-9 h-9 rounded-xl bg-[#162947] border border-[#00E5FF]/40 p-1 shadow-[0_0_15px_rgba(0,229,255,0.2)] shrink-0 flex items-center justify-center">
            <Shield className="w-5 h-5 text-[#00E5FF]" />
          </div>
          {!collapsed && (
            <div className="flex flex-col text-right min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm tracking-wide text-white">CyberInclude</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#00E5FF]/15 text-[#00E5FF] font-mono font-bold border border-[#00E5FF]/30">
                  VCTP
                </span>
              </div>
              <span className="text-[10px] text-[#8E9EBA] truncate">
                {user?.memberships?.[0]?.university?.name || 'منصة التدريب السيبراني'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Sections — Strictly isolated by user primaryRole */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 space-y-4">
        {primaryRole === 'student' &&
          renderNavGroup('مساحة الطالب', canonicalStudentLinks)}

        {primaryRole === 'instructor' &&
          renderNavGroup('بوابة هيئة التدريس', instructorLinks)}

        {primaryRole === 'platform_admin' &&
          renderNavGroup('إدارة المنصة المركزية', platformAdminLinks)}

        {primaryRole === 'university_admin' &&
          renderNavGroup('إدارة الجامعة', universityAdminLinks)}
      </div>

      {/* Study Coaching Widget — Student only */}
      {!collapsed && primaryRole === 'student' && (
        <div className="mx-3 my-2 p-3.5 rounded-2xl bg-[#0D182E] border border-[#1C2C4E] text-right space-y-2 select-none shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              الإرشاد الأكاديمي والتقني
            </span>
            <Link
              to="/student/profile"
              className="w-6 h-6 rounded-full bg-[#182744] hover:bg-[#00E5FF]/20 flex items-center justify-center text-[#00E5FF] hover:scale-110 transition-transform"
              title="تواصل مع المرشد الأكاديمي"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <p className="text-[10px] text-[#8E9EBA] leading-relaxed">
            هل تحتاج مساعدة في دراستك أو معاملك؟ فريق الإرشاد هنا لمساعدتك!
          </p>
        </div>
      )}

      {/* Bottom Help & Collapse Toggle */}
      <div className="p-3 border-t border-[#1E2D4E] space-y-2">
        {!collapsed && (
          <Link
            to={homePath}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#8E9EBA] hover:text-white hover:bg-[#162544]/60 cursor-pointer transition-colors"
          >
            <HelpCircle className="w-4 h-4 text-[#00E5FF]" />
            <span>لوحة التحكم الرئيسية</span>
          </Link>
        )}

        <button
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center gap-2 p-2 rounded-xl text-[#8E9EBA] hover:text-white hover:bg-[#162544] border border-[#1E2D4E] text-xs transition-colors"
          title={collapsed ? 'توسيع القائمة (Ctrl+B)' : 'طي القائمة (Ctrl+B)'}
        >
          {collapsed ? (
            <ChevronLeft className="w-4 h-4 text-[#00E5FF]" />
          ) : (
            <>
              <ChevronRight className="w-4 h-4 text-[#00E5FF]" />
              <span className="text-[11px] font-medium">طي القائمة الجانبية</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
