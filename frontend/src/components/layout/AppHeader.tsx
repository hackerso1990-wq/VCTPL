import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Sun,
  Moon,
  LogOut,
  User as UserIcon,
  Award,
  Shield,
  ExternalLink,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bell,
  Search,
  Terminal,
  Layers,
  GraduationCap,
  FileText,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { AppSidebar } from './AppSidebar';

interface AppHeaderProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  hideSidebarToggle?: boolean;
  customBreadcrumbs?: React.ReactNode;
}

const ROUTE_LABELS: Record<string, string> = {
  student: 'بوابة الطالب',
  dashboard: 'لوحة التحكم',
  courses: 'المقررات الأكاديمية',
  assignments: 'التكليفات والواجبات',
  exams: 'الاختبارات والتقييمات',
  simulations: 'المحاكاة التفاعلية',
  exercises: 'التمارين الموجهة',
  'self-paced': 'التدريب الذاتي',
  labs: 'جلسات المعامل النشطة',
  workspace: 'بيئة المختبر التفاعلية',
  progress: 'سجل التقدم والنتائج',
  profile: 'الملف الشخصي والصلاحيات',
  instructor: 'بوابة هيئة التدريس',
  proposals: 'مقترحات المحتوى',
  'admin-portal': 'بوابة الإشراف المركزية',
  library: 'المكتبة الرقمية',
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  collapsed = false,
  onToggleCollapse,
  hideSidebarToggle = false,
  customBreadcrumbs,
}) => {
  const { user, primaryRole, homePath, logout } = useAuth();
  const { theme, toggleTheme, direction, toggleDirection } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Build dynamic breadcrumbs from location.pathname
  const pathSegments = location.pathname.split('/').filter(Boolean);

  const roleLabels: Record<string, { text: string; badgeClass: string }> = {
    student: {
      text: 'طالب سيبراني',
      badgeClass: 'bg-cyber-blue/15 text-cyber-cyan border-cyber-cyan/30',
    },
    instructor: {
      text: 'عضو هيئة تدريس',
      badgeClass: 'bg-gold-500/15 text-gold-400 border-gold-500/35',
    },
    platform_admin: {
      text: 'مدير المنصة',
      badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35',
    },
    university_admin: {
      text: 'مسؤول جامعة',
      badgeClass: 'bg-gold-500/15 text-gold-400 border-gold-500/35',
    },
    guest: {
      text: 'زائر',
      badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    },
  };

  const activeRoleBadge = roleLabels[primaryRole] || roleLabels.student;

  return (
    <header className="sticky top-0 z-20 h-16 w-full border-b border-border/80 bg-navy-950/80 backdrop-blur-xl select-none">
      <div className="flex h-full items-center justify-between px-4 sm:px-6">
        {/* Left Side (in RTL: Right Side) - Sidebar toggle & Breadcrumbs */}
        <div className="flex items-center gap-3">
          {/* Institutional Brand Logo when Sidebar is hidden */}
          {hideSidebarToggle && (
            <Link to="/instructor" className="flex items-center gap-2.5 mr-1 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-gold-500/20 via-gold-500/10 to-transparent border border-gold-500/30 text-gold-400 shadow-[0_0_12px_rgba(221,179,94,0.15)] group-hover:border-gold-500/50 transition-all">
                <Shield className="h-5 w-5 text-gold-400" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-black tracking-wider text-foreground">VCTP</span>
                <span className="text-[10px] text-muted-foreground font-medium">بوابة هيئة التدريس</span>
              </div>
            </Link>
          )}

          {/* Mobile Sheet Trigger */}
          {!hideSidebarToggle && (
            <div className="lg:hidden">
              <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
                <SheetTrigger asChild>
                  <button
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-navy-900/80 text-muted-foreground hover:bg-navy-800 hover:text-foreground transition-colors"
                    aria-label="فتح القائمة الرئيسية"
                  >
                    <Menu className="h-4 w-4" />
                  </button>
                </SheetTrigger>
                <SheetContent side="right" className="p-0 w-72 bg-navy-950 border-border">
                  <AppSidebar
                    collapsed={false}
                    onToggleCollapse={() => setMobileSidebarOpen(false)}
                    className="w-full h-full border-0"
                  />
                </SheetContent>
              </Sheet>
            </div>
          )}

          {/* Desktop Sidebar Toggle Button */}
          {!hideSidebarToggle && onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="hidden lg:flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-navy-900/60 text-muted-foreground hover:bg-navy-900 hover:text-foreground hover:border-gold-500/30 transition-all shadow-sm"
              title={collapsed ? 'توسيع الشريط الجانبي (Ctrl+B)' : 'طي الشريط الجانبي (Ctrl+B)'}
            >
              {collapsed ? (
                <ChevronLeft className="h-4 w-4 text-gold-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-gold-400" />
              )}
            </button>
          )}

          {/* Dynamic Breadcrumbs */}
          {customBreadcrumbs ? (
            customBreadcrumbs
          ) : (
            <Breadcrumb className="hidden sm:flex">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to={homePath} className="text-muted-foreground hover:text-foreground">
                    الرئيسية
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>

              {pathSegments.map((segment, index) => {
                const isLast = index === pathSegments.length - 1;
                const pathUrl = `/${pathSegments.slice(0, index + 1).join('/')}`;
                const label = ROUTE_LABELS[segment] || segment;

                return (
                  <React.Fragment key={pathUrl}>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      {isLast ? (
                        <BreadcrumbPage>{label}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <Link to={pathUrl}>{label}</Link>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </React.Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
          )}
        </div>

        {/* Right Side (in RTL: Left Side) - Actions, Theme, Notifications & User Menu */}
        <div className="flex items-center gap-2.5">
          {/* Quick Environment / Session Indicator if in Workspace */}
          {location.pathname.includes('/workspace/') && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>المختبر متصل</span>
            </div>
          )}

          {/* Language / Direction Toggle */}
          <button
            onClick={toggleDirection}
            aria-label={direction === 'rtl' ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'}
            className="flex h-9 items-center justify-center px-2.5 rounded-xl border border-border/70 bg-navy-900/60 text-muted-foreground hover:text-foreground hover:bg-navy-900 transition-colors text-xs font-bold font-mono"
            title={direction === 'rtl' ? 'Switch to English (LTR)' : 'التبديل إلى العربية (RTL)'}
          >
            {direction === 'rtl' ? 'EN' : 'عربي'}
          </button>

          {/* Dark / Light Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-navy-900/60 text-muted-foreground hover:text-foreground hover:bg-navy-900 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-gold-400 transition-transform duration-200 hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 text-navy-300 transition-transform duration-200 hover:-rotate-12" />
            )}
          </button>

          {/* Notifications Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-navy-900/60 text-muted-foreground hover:text-foreground hover:bg-navy-900 transition-colors"
                aria-label="الإشعارات والتنبيهات"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-gold-500 shadow-gold-sm" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <span className="font-bold text-xs text-foreground">الإشعارات والتنبيهات</span>
                <span className="text-[10px] bg-gold-500/20 text-gold-400 px-2 py-0.5 rounded-full font-mono">
                  جديد
                </span>
              </div>
              <div className="py-2 px-3 space-y-2 max-h-64 overflow-y-auto">
                <div className="p-2.5 rounded-lg bg-navy-900/80 border border-navy-750 hover:border-gold-500/30 transition-colors">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
                    <span>بيئة المختبر جاهزة</span>
                    <span className="text-[9px] text-muted-foreground font-mono">الآن</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    تم تجهيز مختبر اختبار الاختراق بنجاح وجاهز للتشغيل.
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-navy-900/40 border border-transparent hover:border-border transition-colors">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
                    <span>موعد تسليم التكليف</span>
                    <span className="text-[9px] text-muted-foreground font-mono">أمس</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    ينتهي موعد تسليم تكليف تحليل الثغرات الأمنية غداً الساعة 11:59 مساءً.
                  </p>
                </div>
              </div>
              {primaryRole === 'student' && (
                <div className="p-2 border-t border-border text-center">
                  <Link
                    to="/student/notifications"
                    className="text-[11px] font-semibold text-gold-400 hover:text-gold-300 transition-colors"
                  >
                    عرض جميع الإشعارات والتنبيهات
                  </Link>
                </div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile Dropdown Menu */}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2.5 p-1.5 pl-3 rounded-xl bg-navy-900/80 border border-border/80 hover:border-gold-500/40 hover:bg-navy-900 transition-all outline-none">
                  <div className="w-7 h-7 rounded-lg bg-navy-800 border border-gold-500/30 flex items-center justify-center text-gold-400 font-bold text-xs shrink-0">
                    {user.first_name ? user.first_name[0] : user.username[0]?.toUpperCase() || 'U'}
                  </div>
                  <div className="hidden md:flex flex-col text-right">
                    <span className="text-xs font-bold text-foreground leading-tight truncate max-w-[120px]">
                      {user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
                    </span>
                    <span className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                      {user.student_profile?.student_number || user.email || 'حساب مفعل'}
                    </span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200" />
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-64 p-2">
                <DropdownMenuLabel className="font-normal p-2">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground truncate">{user.username}</span>
                      <span className={cn('text-[9px] px-2 py-0.5 rounded border font-semibold', activeRoleBadge.badgeClass)}>
                        {activeRoleBadge.text}
                      </span>
                    </div>
                    {user.email && (
                      <span className="text-[11px] text-muted-foreground truncate font-mono">
                        {user.email}
                      </span>
                    )}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                {primaryRole === 'student' && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link to="/student/profile" className="flex items-center gap-2 cursor-pointer">
                        <UserIcon className="h-3.5 w-3.5 text-gold-400" />
                        <span>الملف الشخصي والصلاحيات</span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem asChild>
                      <Link to="/student/progress" className="flex items-center gap-2 cursor-pointer">
                        <Award className="h-3.5 w-3.5 text-gold-400" />
                        <span>معدل التقدم والشهادات</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}

                {primaryRole === 'instructor' && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link to="/instructor" className="flex items-center gap-2 cursor-pointer">
                        <GraduationCap className="h-3.5 w-3.5 text-gold-400" />
                        <span>لوحة المقررات المسندة</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/instructor/proposals" className="flex items-center gap-2 cursor-pointer">
                        <FileText className="h-3.5 w-3.5 text-gold-400" />
                        <span>مقترحات المحتوى</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}

                {primaryRole === 'platform_admin' && (
                  <>
                    <DropdownMenuItem asChild>
                      <Link to="/admin-portal" className="flex items-center gap-2 cursor-pointer">
                        <Layers className="h-3.5 w-3.5 text-emerald-400" />
                        <span>بوابة الإشراف المركزية</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/university/students" className="flex items-center gap-2 cursor-pointer">
                        <Shield className="h-3.5 w-3.5 text-gold-400" />
                        <span>إدارة الجامعات والطلاب</span>
                      </Link>
                    </DropdownMenuItem>
                  </>
                )}

                {primaryRole === 'university_admin' && (
                  <DropdownMenuItem asChild>
                    <Link to="/university/students" className="flex items-center gap-2 cursor-pointer">
                      <Shield className="h-3.5 w-3.5 text-gold-400" />
                      <span>إدارة طلاب الجامعة والحصص</span>
                    </Link>
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-rose-400 focus:text-rose-300 focus:bg-rose-950/30 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 ml-2" />
                  <span>تسجيل الخروج الآمن</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
};
