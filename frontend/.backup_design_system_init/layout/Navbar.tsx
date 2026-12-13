import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import {
  Shield,
  Terminal,
  LogOut,
  User as UserIcon,
  BookOpen,
  FileCheck2,
  Cpu,
  ChevronDown,
  Menu,
  X,
  ExternalLink,
  Sparkles,
  Award,
  FileText,
  Sun,
  Moon,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout, primaryRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const publicNavLinks = [
    { label: 'الرئيسية', path: '/' },
    { label: 'المكتبة المركزية', path: '/library', highlight: true },
    { label: 'استكشاف المقررات', path: '/explore' },
  ];

  const studentLinks = [
    { label: 'لوحة التحكم', path: '/student/dashboard', icon: Cpu },
    { label: 'مقرراتي', path: '/student/courses', icon: BookOpen },
    { label: 'التكليفات', path: '/student/assignments', icon: FileCheck2 },
    { label: 'المحاكاة', path: '/student/simulations', icon: Sparkles },
    { label: 'جلسات المختبر', path: '/student/labs', icon: Terminal },
  ];

  const roleLabels: Record<string, { text: string; variant: any }> = {
    student: { text: 'طالب', variant: 'primary' },
    instructor: { text: 'أستاذ مقرر', variant: 'gold' },
    admin: { text: 'مشرف نظام', variant: 'gold' },
    guest: { text: 'زائر', variant: 'secondary' },
  };

  const activeRoleConfig = roleLabels[primaryRole] || roleLabels.guest;

  const isActive = (path: string) => {
    if (path === '/' && location.pathname !== '/') return false;
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-navy-950/80 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_4px_24px_rgba(7,11,20,0.5)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-gold-600 via-gold-500 to-gold-400 p-0.5 shadow-gold-sm transition-all group-hover:scale-105">
                <div className="w-full h-full bg-navy-950 rounded-[10px] flex items-center justify-center">
                  <Shield className="w-5 h-5 text-gold-400 group-hover:scale-110 transition-transform" />
                </div>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg tracking-wider text-white">VCTP</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-400 font-mono font-semibold border border-gold-500/30">
                    الجامعة اليمنية
                  </span>
                </div>
                <span className="text-[11px] text-gray-400 font-medium -mt-0.5">
                  كلية الهندسة والحاسوب • قسم الأمن السيبراني
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1.5 mr-4">
              {publicNavLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    isActive(link.path)
                      ? 'text-gold-400 bg-navy-900/90 border border-gold-500/35 font-bold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]'
                      : link.highlight
                      ? 'text-gold-300 hover:text-white hover:bg-navy-900/60 font-medium'
                      : 'text-gray-300 hover:text-white hover:bg-navy-900/60'
                  }`}
                >
                  {link.label}
                </Link>
              ))}

              {isAuthenticated && (
                <div className="flex items-center gap-1 border-r border-navy-800 pr-3 mr-2">
                  {studentLinks.map((link) => {
                    const Icon = link.icon;
                    return (
                      <Link
                        key={link.path}
                        to={link.path}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          isActive(link.path)
                            ? 'text-gold-400 bg-navy-900 border border-gold-500/30 font-semibold'
                            : 'text-gray-300 hover:text-white hover:bg-navy-900/80'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{link.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </nav>
          </div>

          {/* Right Area: Auth & Profiles */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2.5 p-1.5 pl-3 rounded-xl bg-navy-900/90 border border-navy-750 hover:border-gold-500/40 transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-navy-800 border border-gold-500/30 flex items-center justify-center text-gold-400 font-bold text-xs">
                    {user.first_name ? user.first_name[0] : user.username[0].toUpperCase()}
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-white leading-tight">
                      {user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {user.student_profile?.student_number || user.email || 'مستخدم نشط'}
                    </div>
                  </div>
                  <Badge variant={activeRoleConfig.variant} size="sm" className="mr-1">
                    {activeRoleConfig.text}
                  </Badge>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div
                    className="absolute left-0 mt-2 w-64 rounded-xl bg-navy-900 border border-navy-750 shadow-navy-lg py-2 z-50 animate-in fade-in duration-150"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-navy-750">
                      <p className="text-[11px] text-gray-400">مسجل الدخول كـ</p>
                      <p className="text-xs font-bold text-white font-mono mt-0.5">{user.username}</p>
                      {user.student_profile && (
                        <p className="text-[11px] text-gold-400 font-mono mt-0.5">
                          رقم الطالب: {user.student_profile.student_number}
                        </p>
                      )}
                    </div>

                    <div className="py-1">
                      <Link
                        to="/student/profile"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-gray-300 hover:bg-navy-850 hover:text-white"
                      >
                        <UserIcon className="w-3.5 h-3.5" />
                        <span>الملف الشخصي والأدوار</span>
                      </Link>

                      <Link
                        to="/student/progress"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-gray-300 hover:bg-navy-850 hover:text-white"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>معدل التقدم والنتائج</span>
                      </Link>

                      <Link
                        to="/instructor/proposals"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs text-gold-400 hover:bg-navy-850 hover:text-white"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>مقترحات المحتوى واللابات</span>
                      </Link>

                      {user.is_staff && (
                        <Link
                          to="/admin-portal"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2 px-4 py-2 text-xs text-gold-300 hover:bg-navy-850 hover:text-white"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>بوابة الإشراف المركزية</span>
                        </Link>
                      )}

                      <a
                        href="/student/"
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between px-4 py-2 text-xs text-gray-400 hover:bg-navy-850 hover:text-gray-200"
                      >
                        <span className="flex items-center gap-2">
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>عرض قالب Django الأصلي</span>
                        </span>
                        <span className="text-[10px] bg-navy-800 px-1.5 py-0.5 rounded border border-navy-700 font-mono">
                          SSR
                        </span>
                      </a>
                    </div>

                    <div className="pt-1 border-t border-navy-750">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-400 hover:bg-rose-950/30 hover:text-rose-300"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>تسجيل الخروج</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    تسجيل الدخول
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="primary" size="sm" rightIcon={<Shield className="w-3.5 h-3.5" />}>
                    دخول المختبر
                  </Button>
                </Link>
              </div>
            )}

            {/* Dark / Light Theme Toggle Button (Desktop) */}
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              title={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              className="p-2 rounded-xl bg-navy-900/90 border border-navy-750 hover:border-gold-500/40 text-gray-300 hover:text-gold-400 transition-all duration-200 shadow-navy-sm flex items-center justify-center group"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400 transition-transform duration-300 group-hover:rotate-45" />
              ) : (
                <Moon className="w-4 h-4 text-gold-500 transition-transform duration-300 group-hover:-rotate-12" />
              )}
            </button>
          </div>

          {/* Mobile menu trigger & Theme toggle */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              title={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              className="p-2 rounded-lg bg-navy-900 border border-navy-750 text-gray-300 hover:text-gold-400"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-gold-500" />
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-navy-900 border border-navy-750 text-gray-300 hover:text-white"
              aria-label="القائمة"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-navy-950 border-b border-navy-750 px-4 pt-2 pb-6 space-y-2 animate-in slide-in-from-top-4 duration-150">
          {publicNavLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-gray-300 hover:bg-navy-900 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
          {isAuthenticated && (
            <div className="pt-2 border-t border-navy-750 space-y-1">
              {studentLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gold-400 hover:bg-navy-900"
                >
                  <link.icon className="w-4 h-4" />
                  <span>{link.label}</span>
                </Link>
              ))}
              <Link
                to="/instructor/proposals"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gold-400 hover:bg-navy-900"
              >
                <FileText className="w-4 h-4" />
                <span>مقترحات المحتوى</span>
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-950/20"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}
          {!isAuthenticated && (
            <div className="pt-2 border-t border-navy-750">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center py-2.5 rounded-lg bg-gold-500 text-navy-950 font-bold text-sm"
              >
                تسجيل الدخول
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
