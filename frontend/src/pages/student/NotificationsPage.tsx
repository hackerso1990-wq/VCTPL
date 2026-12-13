import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  Terminal,
  Award,
  AlertTriangle,
  ShieldCheck,
  Calendar,
  Filter,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'lab' | 'assignment' | 'system' | 'security';
  link?: string;
}

const initialNotifications: NotificationItem[] = [
  {
    id: '1',
    title: 'جلسة معملية نشطة',
    message: 'تم تشغيل بيئة SEC-401 (JWT Authentication Bypass) بنجاح وجاهزة للتطبيق.',
    time: 'منذ 5 دقائق',
    read: false,
    type: 'lab',
    link: '/student/courses',
  },
  {
    id: '2',
    title: 'تكليف أكاديمي جديد',
    message: 'تم تعيين معمل اختبار اختراق تطبيقات الويب (SEC-401) كجزء من الوحدة الثانية.',
    time: 'منذ ساعتين',
    read: false,
    type: 'assignment',
    link: '/student/courses',
  },
  {
    id: '3',
    title: 'تنبيه أمان البيئة المعزولة',
    message: 'اكتمل عزل الشبكة الداخلية (172.28.0.0/16) وتطبيق سياسات منع الوصول للإنترنت.',
    time: 'منذ يوم',
    read: true,
    type: 'security',
  },
  {
    id: '4',
    title: 'تحديث منصة VCTP',
    message: 'تم تحديث مشغل سطح المكتب Guacamole ودعم محاكي الطرفية التفاعلية لجميع بيئات المعامل.',
    time: 'منذ 3 أيام',
    read: true,
    type: 'system',
  },
];

export const NotificationsPage: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [filterType, setFilterType] = useState<string>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filterType === 'all') return true;
    if (filterType === 'unread') return !n.read;
    return n.type === filterType;
  });

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'lab':
        return <Terminal className="w-5 h-5 text-emerald-400" />;
      case 'assignment':
        return <Award className="w-5 h-5 text-amber-400" />;
      case 'security':
        return <ShieldCheck className="w-5 h-5 text-cyan-400" />;
      case 'system':
      default:
        return <Bell className="w-5 h-5 text-indigo-400" />;
    }
  };

  return (
    <div className="w-full space-y-6 font-sans antialiased rtl:text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              مركز الإشعارات والتنبيهات
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-bold border border-primary/30">
                {unreadCount} غير مقروء
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            تابع التحديثات الأكاديمية وحالة المعامل والتكليفات والتنبيهات الأمنية الخاصة بك.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="px-3.5 py-2 rounded-xl bg-card border border-border hover:bg-muted text-xs font-medium text-foreground flex items-center gap-2 transition-colors"
            >
              <CheckCheck className="w-4 h-4 text-primary" />
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-border/40 text-xs font-medium">
        {[
          { key: 'all', label: 'جميع الإشعارات' },
          { key: 'unread', label: 'غير المقروءة' },
          { key: 'lab', label: 'المعامل والبيئات' },
          { key: 'assignment', label: 'التكليفات' },
          { key: 'security', label: 'الأمان والشبكة' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilterType(tab.key)}
            className={`px-4 py-2 rounded-xl transition-all whitespace-nowrap ${
              filterType === tab.key
                ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                : 'bg-card text-muted-foreground hover:text-foreground hover:bg-muted border border-border/60'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-card border border-border/60 space-y-3">
            <Bell className="w-10 h-10 text-muted-foreground mx-auto stroke-1" />
            <h3 className="text-sm font-bold text-foreground">لا توجد إشعارات حالياً</h3>
            <p className="text-xs text-muted-foreground">
              أنت مطلع على جميع التحديثات والتكليفات في حسابك الأكاديمي.
            </p>
          </div>
        ) : (
          filteredNotifications.map((item) => (
            <div
              key={item.id}
              className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                item.read
                  ? 'bg-card/60 border-border/60 opacity-80'
                  : 'bg-card border-primary/30 shadow-xs ring-1 ring-primary/10'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl bg-muted/60 border border-border/80 shrink-0">
                  {getIcon(item.type)}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.message}
                  </p>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {item.time}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                {item.link && (
                  <Link
                    to={item.link}
                    className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 text-xs font-semibold transition-colors"
                  >
                    عرض التفاصيل
                  </Link>
                )}
                {!item.read && (
                  <button
                    onClick={() => markAsRead(item.id)}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    title="تحديد كمقروء"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => deleteNotification(item.id)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  title="حذف الإشعار"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
