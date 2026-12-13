import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  GraduationCap,
  Info,
  Palette,
  Settings,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UniversityBrandingPanel } from '../../components/admin/UniversityBrandingPanel';

interface CurrentUniversityInfo {
  id: string;
  name: string;
  code: string;
  description: string;
  official_domain: string;
  contact_email: string;
  student_quota: number;
  current_students_count: number;
  remaining_quota: number;
  status: string;
}

/**
 * صفحة إعدادات الجامعة والهوية البصرية لمسؤول الجامعة (VCTPL-UX-PA-002-S02)
 * مصممة بامتداد كامل للشاشة (Full-Width) ومرونة استجابية لجميع المقاسات.
 */
export const UniversitySettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('branding');
  const [uniInfo, setUniInfo] = useState<CurrentUniversityInfo | null>(null);

  useEffect(() => {
    fetch('/api/universities/current/', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.id) setUniInfo(d);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-4 space-y-4" dir="rtl">
      {/* شريط المسار + ترويسة الصفحة */}
      <div className="space-y-1.5">
        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
          <span>لوحة التحكم</span>
          <span>›</span>
          <span>إعدادات الجامعة</span>
          <span>›</span>
          <span className="text-foreground font-semibold">الهوية البصرية</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-foreground">
                الهوية البصرية للجامعة
              </h1>
              <p className="text-xs text-muted-foreground">
                إدارة عناصر الهوية البصرية للجامعة بما يتوافق مع المعايير المعتمدة
              </p>
            </div>
          </div>

          {uniInfo && (
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" className="font-mono">
                {uniInfo.code}
              </Badge>
              <span className="font-semibold text-foreground">{uniInfo.name}</span>
            </div>
          )}
        </div>
      </div>

      {/* شريط التبويبات الأفقي المرن */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4" dir="rtl">
        <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList className="w-full justify-start h-auto p-1.5 bg-card border border-border/80 rounded-2xl gap-1 flex-nowrap min-w-max">
            <TabsTrigger
              value="branding"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-[#1e3a8a] data-[state=active]:text-white"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>الهوية البصرية</span>
            </TabsTrigger>
            <TabsTrigger
              value="general"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>المعلومات العامة</span>
            </TabsTrigger>
            <TabsTrigger
              value="academic"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>الإعدادات الأكاديمية</span>
            </TabsTrigger>
            <TabsTrigger
              value="accounts"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Users className="w-3.5 h-3.5" />
              <span>إعدادات الحسابات</span>
            </TabsTrigger>
            <TabsTrigger
              value="notifications"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>الإشعارات</span>
            </TabsTrigger>
            <TabsTrigger
              value="other"
              className="gap-2 px-4 py-2 rounded-xl text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>إعدادات أخرى</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="branding" className="mt-0">
          <UniversityBrandingPanel universityId={null} />
        </TabsContent>

        <TabsContent value="general" className="mt-0">
          <Card className="p-6 border-border/80 rounded-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <h2 className="text-sm font-bold text-foreground">المعلومات المؤسسية والسعة المعتمدة</h2>
              <Badge variant="outline" className="text-[10px]">للقراءة فقط (تُدار من مدير المنصة)</Badge>
            </div>
            {uniInfo ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">الاسم الرسمي</span>
                  <strong className="text-foreground">{uniInfo.name}</strong>
                </div>
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">الرمز الداخلي</span>
                  <strong className="font-mono text-foreground">{uniInfo.code}</strong>
                </div>
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">النطاق الرسمي</span>
                  <strong className="font-mono text-foreground">{uniInfo.official_domain || '—'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">الحد الأقصى للطلاب</span>
                  <strong className="font-mono text-foreground">{uniInfo.student_quota}</strong>
                </div>
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">الطلاب النشطون حالياً</span>
                  <strong className="font-mono text-emerald-600">{uniInfo.current_students_count}</strong>
                </div>
                <div className="p-3 rounded-xl bg-muted/30 border border-border/50">
                  <span className="text-muted-foreground block mb-1">المقاعد المتبقية</span>
                  <strong className="font-mono text-blue-600">{uniInfo.remaining_quota}</strong>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">جارٍ تحميل بيانات الجامعة...</p>
            )}
          </Card>
        </TabsContent>

        {['academic', 'accounts', 'notifications', 'other'].map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey} className="mt-0">
            <Card className="p-8 border-border/80 rounded-2xl flex flex-col items-center justify-center text-center space-y-2">
              <Info className="w-8 h-8 text-muted-foreground/60" />
              <h3 className="text-sm font-bold text-foreground">هذا القسم بانتظار الاعتماد</h3>
              <p className="text-xs text-muted-foreground max-w-md">
                لم يتم اعتماد المواصفات التفصيلية لهذا القسم بعد، ويقتصر التنفيذ المعتمد حالياً على الهوية البصرية وصورة الجامعة والمعلومات العامة.
              </p>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};
