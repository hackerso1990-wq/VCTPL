import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { libraryApi } from '@/api/client';
import {
  Sparkles,
  Clock,
  ChevronLeft,
  Compass,
  Play,
  Search,
  Filter,
  Layers,
  Terminal,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const SelfPacedPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Items available for self-paced learning (simulations, lessons, exercises)
  const allItems = useMemo(() => {
    return libraryApi
      .getItems()
      .filter((item) => item.content_type !== 'quiz');
  }, []);

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = typeFilter === 'all' || item.content_type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [allItems, searchQuery, typeFilter]);

  return (
    <div className="space-y-6 pb-16 text-right select-none" dir="rtl">
      {/* ────────────────────────────────────────────────────────────
          PAGE HEADER
          ──────────────────────────────────────────────────────────── */}
      <div className="border-b border-border pb-5 space-y-1">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/15 text-primary border border-primary/30">
          <Compass className="w-3.5 h-3.5" />
          <span>مسار الاستكشاف المفتوح</span>
        </span>
        <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
          التدريب الذاتي والمحاكاة المفتوحة
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          أنشطة وسيناريوهات تفاعلية مخصصة للتعلم والتجربة الذاتية دون التأثير على التقييم الأكاديمي الرسمي أو التسليم الإلزامي
        </p>
      </div>

      {/* ────────────────────────────────────────────────────────────
          POLICY BANNER
          ──────────────────────────────────────────────────────────── */}
      <div className="bg-card p-4 rounded-xl border border-border flex items-center justify-between text-xs shadow-sm">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-primary shrink-0" />
          <span className="text-muted-foreground">
            <strong className="text-foreground">حرية كاملة في التجربة:</strong> الأنشطة هنا تمنحك إمكانية إعادة المحاولات وتجربة الأوامر بلا حدود زمنية إلزامية وبلا احتساب درجات فصلية.
          </span>
        </div>
        <Badge variant="outline" className="text-cyber-cyan border-cyber-cyan/30 text-[10px] font-mono hidden sm:inline-flex">
          SELF-PACED
        </Badge>
      </div>

      {/* ────────────────────────────────────────────────────────────
          SEARCH & FILTER BAR
          ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="بحث في محتوى التدريب الذاتي..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pr-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'الكل' },
            { id: 'simulation', label: 'محاكاة فورية' },
            { id: 'exercise', label: 'تمارين ذاتية' },
            { id: 'lesson', label: 'دروس تفاعلية' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                typeFilter === tab.id
                  ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ────────────────────────────────────────────────────────────
          ITEMS GRID
          ──────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredItems.map((item) => (
          <Card
            key={item.id}
            className="flex flex-col justify-between hover:border-primary/40 transition-all duration-200 group shadow-sm"
          >
            <div>
              <CardHeader className="pb-2.5">
                <div className="flex items-center justify-between w-full">
                  <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                    {item.content_type === 'simulation'
                      ? 'محاكاة فورية'
                      : item.content_type === 'lesson'
                      ? 'درس تفاعلي'
                      : item.content_type === 'exercise'
                      ? 'تمرين ذاتي'
                      : 'مختبر تجريبي'}
                  </Badge>

                  <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{item.estimated_duration_minutes} دقيقة</span>
                  </span>
                </div>

                <CardTitle className="text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-2 mt-2">
                  {item.title}
                </CardTitle>
                <CardDescription className="text-xs line-clamp-3 leading-relaxed mt-1">
                  {item.description}
                </CardDescription>
              </CardHeader>
            </div>

            <CardFooter className="pt-3 border-t border-border flex items-center justify-between text-xs">
              <span className="text-emerald-500 font-medium text-[11px] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{item.is_playable_in_browser ? 'متاح مباشرة بالمتصفح' : 'محاكاة معزولة'}</span>
              </span>

              <Link
                to={
                  item.is_playable_in_browser
                    ? `/student/simulations?simId=${item.id}`
                    : `/library/${item.id}`
                }
              >
                <Button size="sm" className="gap-1.5 text-xs bg-primary text-primary-foreground hover:opacity-90">
                  <span>بدء التدريب</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};
