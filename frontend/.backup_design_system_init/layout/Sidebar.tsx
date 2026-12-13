import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  FileCheck2,
  Terminal,
  User,
  ExternalLink,
  Shield,
  Sparkles,
  Award,
  FileCode,
  CheckSquare,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Sidebar: React.FC = () => {
  const { user } = useAuth();

  const academicLinks = [
    { name: 'لوحة التحكم', href: '/student/dashboard', icon: LayoutDashboard },
    { name: 'مقرراتي المسجلة', href: '/student/courses', icon: BookOpen },
    { name: 'التكليفات الأكاديمية', href: '/student/assignments', icon: FileCheck2 },
    { name: 'الاختبارات والتقييمات', href: '/student/exams', icon: CheckSquare },
  ];

  const practicalLinks = [
    { name: 'المحاكاة التفاعلية', href: '/student/simulations', icon: Sparkles },
    { name: 'التمارين الموجهة', href: '/student/exercises', icon: FileCode },
    { name: 'التدريب الذاتي', href: '/student/self-paced', icon: Award },
    { name: 'جلسات المعامل النشطة', href: '/student/labs', icon: Terminal },
  ];

  const profileLinks = [
    { name: 'التقدم الأكاديمي والنتائج', href: '/student/progress', icon: TrendingUp },
    { name: 'الملف الشخصي والصلاحيات', href: '/student/profile', icon: User },
  ];

  return (
    <aside className="w-64 shrink-0 hidden lg:block bg-navy-950/70 border-l border-navy-750 min-h-[calc(100vh-4rem)] p-4 space-y-5">
      {/* University Context Banner */}
      <div className="p-3.5 rounded-xl bg-navy-900/90 border border-navy-750 shadow-navy-sm">
        <div className="flex items-center gap-2 text-xs font-semibold text-gold-400 mb-1">
          <Shield className="w-3.5 h-3.5 text-gold-400" />
          <span>الجامعة والكلية</span>
        </div>
        <p className="text-xs font-bold text-white truncate">
          {user?.memberships?.[0]?.university?.name || 'جامعة التدريب السيبراني'}
        </p>
        <p className="text-[10px] text-gray-400 font-mono mt-0.5">
          كود الجامعة: {user?.memberships?.[0]?.university?.code || 'VCTP-UNI'}
        </p>
      </div>

      {/* Section 1: Academic Track */}
      <div className="space-y-1">
        <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          المسار الأكاديمي الرسمي
        </div>
        {academicLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-navy-900 text-gold-400 border border-gold-500/35 font-semibold shadow-gold-sm'
                    : 'text-gray-300 hover:bg-navy-900/80 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Section 2: Practical & Simulations */}
      <div className="space-y-1">
        <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          التطبيق والمحاكاة
        </div>
        {practicalLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-navy-900 text-gold-400 border border-gold-500/35 font-semibold shadow-gold-sm'
                    : 'text-gray-300 hover:bg-navy-900/80 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Section 3: Records & Profile */}
      <div className="space-y-1">
        <div className="px-3 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
          السجلات والتقييم
        </div>
        {profileLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-navy-900 text-gold-400 border border-gold-500/35 font-semibold shadow-gold-sm'
                    : 'text-gray-300 hover:bg-navy-900/80 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Direct link to Django classic templates */}
      <div className="pt-2 border-t border-navy-750">
        <a
          href="/student/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-3 py-1.5 rounded-lg text-xs text-gray-400 hover:text-gray-200 hover:bg-navy-900 border border-transparent hover:border-navy-750 transition-colors"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5" />
            <span>قالب Django الكلاسيكي</span>
          </span>
          <span className="font-mono text-[10px] bg-navy-800 px-1.5 py-0.5 rounded text-gray-400 border border-navy-700">
            SSR
          </span>
        </a>
      </div>
    </aside>
  );
};
