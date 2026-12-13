import React, { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Bell, CheckCheck, Terminal, Award, AlertTriangle, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type?: 'lab' | 'assignment' | 'system' | 'security';
}

const defaultNotifications: NotificationItem[] = [
  {
    id: '1',
    title: 'جلسة معملية نشطة',
    message: 'تم تشغيل حاوية Linux Lab 01 بنجاح.',
    time: 'منذ 5 دقائق',
    read: false,
    type: 'lab',
  },
  {
    id: '2',
    title: 'تكليف أكاديمي جديد',
    message: 'تم نشر تمرين الشبكات الآمنة من قِبل المدرب.',
    time: 'منذ ساعتين',
    read: false,
    type: 'assignment',
  },
  {
    id: '3',
    title: 'تنبيه أمني',
    message: 'اكتمل فحص النطاق السحابي للمنصة بنجاح.',
    time: 'أمس',
    read: true,
    type: 'security',
  },
];

export const NotificationsDropdown: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(defaultNotifications);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const getTypeIcon = (type?: string) => {
    switch (type) {
      case 'lab':
        return <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />;
      case 'assignment':
        return <Award className="w-3.5 h-3.5 text-gold-400" />;
      case 'security':
        return <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />;
      default:
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />;
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative p-2 rounded-xl text-gray-300 hover:text-white hover:bg-navy-850/80 border border-transparent hover:border-navy-750 transition-colors focus:outline-none focus:ring-1 focus:ring-gold-500/30"
          aria-label="التنبيهات"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1 left-1 w-2 h-2 rounded-full bg-gold-400 ring-2 ring-navy-950 animate-pulse" />
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-80 p-0 text-right">
        <div className="flex items-center justify-between px-4 py-3 border-b border-navy-800">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white">التنبيهات</span>
            {unreadCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-gold-500/20 text-gold-400 border border-gold-500/30">
                {unreadCount} جديد
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-[10px] text-gray-400 hover:text-gold-400 flex items-center gap-1 transition-colors"
            >
              <CheckCheck className="w-3 h-3" />
              <span>تحديد كمقروء</span>
            </button>
          )}
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-navy-800/50">
          {notifications.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className={cn(
                'flex items-start gap-3 p-3.5 cursor-pointer rounded-none transition-colors',
                !item.read ? 'bg-navy-850/50 hover:bg-navy-850' : 'hover:bg-navy-900/60'
              )}
            >
              <div className="w-7 h-7 rounded-lg bg-navy-800 border border-navy-700/60 flex items-center justify-center shrink-0 mt-0.5">
                {getTypeIcon(item.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <h5 className="text-xs font-bold text-white truncate">{item.title}</h5>
                  <span className="text-[10px] text-gray-500 font-mono shrink-0">{item.time}</span>
                </div>
                <p className="text-[11px] text-gray-400 leading-snug line-clamp-2">
                  {item.message}
                </p>
              </div>
            </DropdownMenuItem>
          ))}
        </div>

        <DropdownMenuSeparator />
        <div className="p-2 text-center">
          <span className="text-[10px] text-gray-500 font-mono">نظام الإشعارات الآمن — VCTP</span>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
