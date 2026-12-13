import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/context/AuthContext';
import { User, LogOut, Shield, ChevronDown, LayoutDashboard, ExternalLink } from 'lucide-react';

export const UserProfileMenu: React.FC = () => {
  const { user, logout, primaryRole } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const initials = (user.username || user.first_name || 'U')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'مدير النظام';
      case 'instructor':
        return 'مدرب أكاديمي';
      case 'student':
        return 'طالب متدرب';
      default:
        return 'مستخدم';
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl bg-navy-900/80 border border-navy-750 hover:border-gold-500/35 transition-all text-right focus:outline-none focus:ring-1 focus:ring-gold-500/40"
          aria-label="قائمة المستخدم"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold-500/20 to-navy-850 border border-gold-500/30 flex items-center justify-center text-xs font-mono font-bold text-gold-400">
            {initials}
          </div>
          <div className="hidden sm:block text-right">
            <span className="text-xs font-bold text-white block leading-tight truncate max-w-[110px]">
              {user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
            </span>
            <span className="text-[10px] text-gray-400 font-mono block leading-tight">
              {getRoleLabel(primaryRole)}
            </span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-56 text-right">
        <DropdownMenuLabel className="font-normal p-3 pb-2">
          <div className="flex flex-col space-y-1">
            <p className="text-xs font-bold text-white leading-none">
              {user.first_name ? `${user.first_name} ${user.last_name || ''}` : user.username}
            </p>
            <p className="text-[10px] text-gray-400 font-mono truncate">
              {user.email || user.username}
            </p>
            <div className="pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gold-500/10 text-gold-400 border border-gold-500/25">
                <Shield className="w-2.5 h-2.5" />
                {getRoleLabel(primaryRole)}
              </span>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <NavLink
            to="/student/dashboard"
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium cursor-pointer"
          >
            <LayoutDashboard className="w-4 h-4 text-gold-400 shrink-0" />
            <span>لوحة التحكم</span>
          </NavLink>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <NavLink
            to="/student/profile"
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium cursor-pointer"
          >
            <User className="w-4 h-4 text-gray-400 shrink-0" />
            <span>الملف الأكاديمي</span>
          </NavLink>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={handleLogout}
          className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 focus:text-rose-300 focus:bg-rose-950/30 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>تسجيل الخروج</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
