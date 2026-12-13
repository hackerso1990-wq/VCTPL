import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { libraryApi, coursesApi } from '../../api/client';
import { LibraryItem, Course } from '../../types';
import { SECURITY_DOMAINS, CONTENT_TYPES } from '../../api/libraryData';
import {
  Server,
  Clock,
  CheckCircle2,
  AlertCircle,
  Play,
  ChevronRight,
  Shield,
  Layers,
  Lock,
} from 'lucide-react';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';

export const LibraryItemDetailPage: React.FC = () => {
  const { itemId } = useParams<{ itemId: string }>();
  const { isAuthenticated } = useAuth();

  const [item, setItem] = useState<LibraryItem | null>(null);
  const [myCourses, setMyCourses] = useState<Course[]>([]);
  const [, setLoading] = useState(true);

  useEffect(() => {
    if (!itemId) return;

    const data = libraryApi.getItemById(itemId);
    setItem(data || null);

    if (isAuthenticated) {
      coursesApi
        .getMyCourses()
        .then((res) => setMyCourses(res))
        .catch(() => setMyCourses([]))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [itemId, isAuthenticated]);

  if (!item) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-400 mx-auto" />
        <h2 className="text-xl font-bold text-white">العنصر غير موجود في المكتبة المركزية</h2>
        <p className="text-xs text-gray-400">قد يكون الرابط خاطئًا أو تم تعديل تصنيف المحتوى.</p>
        <Link to="/library">
          <Button variant="outline" size="sm">
            العودة للمكتبة المركزية
          </Button>
        </Link>
      </div>
    );
  }

  const domainMeta = SECURITY_DOMAINS.find((d) => d.key === item.domain);
  const typeMeta = CONTENT_TYPES.find((t) => t.key === item.content_type);

  // Check enrollment if item is tied to a course
  const isEnrolledInCourse =
    !item.course_code ||
    myCourses.some((c) => c.code.toLowerCase() === item.course_code?.toLowerCase());

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <Link to="/library" className="hover:text-white transition-colors">
          المكتبة المركزية
        </Link>
        <ChevronRight className="w-3.5 h-3.5 rotate-180" />
        <span className="text-gold-400">{domainMeta?.label}</span>
        <ChevronRight className="w-3.5 h-3.5 rotate-180" />
        <span className="text-gray-300 truncate">{item.title}</span>
      </div>

      {/* Main Hero Header */}
      <div className="bg-navy-900 border border-navy-750 rounded-2xl p-6 sm:p-7 space-y-4 shadow-navy-md">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary" size="sm">
            {typeMeta?.label}
          </Badge>
          <Badge variant="secondary" size="sm">
            {domainMeta?.label}
          </Badge>
          <Badge
            variant={
              item.difficulty === 'beginner'
                ? 'success'
                : item.difficulty === 'intermediate'
                ? 'warning'
                : 'danger'
            }
            size="sm"
          >
            المستوى: {item.difficulty === 'beginner' ? 'مبتدئ' : item.difficulty === 'intermediate' ? 'متوسط' : 'متقدم'}
          </Badge>
          {item.course_code && (
            <Link
              to={`/courses/${item.course_code.toLowerCase()}`}
              className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30 hover:bg-gold-500/25 transition-colors"
            >
              مقرر: {item.course_code}
            </Link>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
          {item.title}
        </h1>

        <p className="text-xs sm:text-sm text-gray-300 leading-relaxed max-w-3xl">
          {item.description}
        </p>

        {/* Execution Action Button based on type & status */}
        <div className="pt-3 flex flex-wrap items-center gap-4">
          {item.is_playable_in_browser ? (
            <Link to={`/student/simulations?simId=${item.id}`}>
              <Button
                variant="primary"
                size="md"
                leftIcon={<Play className="w-4 h-4 text-navy-950" />}
                className="shadow-gold-sm"
              >
                بدء المحاكاة التفاعلية مباشرة في المتصفح
              </Button>
            </Link>
          ) : item.requires_docker ? (
            isAuthenticated ? (
              isEnrolledInCourse && item.docker_assignment_id ? (
                <Link to={`/student/assignments/${item.docker_assignment_id}`}>
                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<Server className="w-4 h-4 text-navy-950" />}
                    className="shadow-gold-sm"
                  >
                    الانتقال لمختبر Docker الأكاديمي
                  </Button>
                </Link>
              ) : (
                <div className="p-3 rounded-xl bg-navy-950 border border-gold-500/30 text-xs text-gold-400 flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    هذا المختبر محصور بطلاب مقرر {item.course_code}. يجب أن تكون مسجلاً رسميًا لتشغيل الحاويات المعزولة.
                  </span>
                </div>
              )
            ) : (
              <Link to="/login">
                <Button variant="primary" size="md" leftIcon={<Lock className="w-4 h-4 text-navy-950" />}>
                  تسجيل الدخول لتشغيل المختبر
                </Button>
              </Link>
            )
          ) : (
            <Link to="/student/exercises">
              <Button variant="primary" size="md" leftIcon={<Play className="w-4 h-4 text-navy-950" />}>
                بدء التمرين الموجه
              </Button>
            </Link>
          )}

          <div className="flex items-center gap-1.5 text-xs text-gray-400 font-mono">
            <Clock className="w-4 h-4 text-gold-400" />
            <span>المدة التقديرية: {item.estimated_duration_minutes} دقيقة</span>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Objectives & Prerequisites (2 cols) */}
        <div className="md:col-span-2 space-y-6">
          <Card variant="surface" className="p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-navy-750 pb-2.5">
              <Shield className="w-4 h-4 text-gold-400" />
              <h3 className="text-sm font-bold text-white">الأهداف التعليمية المستهدفة</h3>
            </div>
            <ul className="space-y-2 text-xs text-gray-300 leading-relaxed">
              {item.educational_objectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card variant="surface" className="p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-navy-750 pb-2.5">
              <Layers className="w-4 h-4 text-gold-400" />
              <h3 className="text-sm font-bold text-white">المتطلبات السابقة والمعارف الأساسية</h3>
            </div>
            <ul className="space-y-2 text-xs text-gray-300 leading-relaxed">
              {item.prerequisites.map((prereq, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold-400 mt-1.5 shrink-0" />
                  <span>{prereq}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Specs Sidebar (1 col) */}
        <div className="space-y-5">
          <Card variant="surface" className="p-4 space-y-3">
            <h4 className="text-xs font-bold text-white border-b border-navy-750 pb-2">
              طبيعة بيئة التشغيل
            </h4>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">نمط التنفيذ:</span>
                <span className="text-white font-medium">
                  {item.is_playable_in_browser ? 'محاكاة عميل (Browser-Only)' : 'بيئة حاويات Linux'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-gray-400">حالة النشر:</span>
                <span className="text-emerald-400 font-medium">منشور ومعتمد</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-gray-400">عزل الموارد:</span>
                <span className="text-gold-400 font-mono text-[11px]">
                  {item.requires_docker ? 'Docker Cgroups + Netfilter' : 'Client Sandbox'}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-navy-750">
                <span className="text-gray-400">تاريخ النشر:</span>
                <span className="text-gray-300 font-mono text-[11px]">
                  {new Date(item.published_at).toLocaleDateString('ar-SA')}
                </span>
              </div>
            </div>
          </Card>

          <div className="p-4 rounded-xl bg-navy-900 border border-navy-750 text-xs text-gray-400 space-y-2">
            <h5 className="font-bold text-white text-xs">هل ترغب باقتراح تطوير على هذا المحتوى؟</h5>
            <p className="text-[11px] leading-relaxed">
              يمكن لمدرسي المقررات المصرح لهم رفع مقترحات توسعة أو سيناريوهات بديلة عبر بوابة الاقتراحات.
            </p>
            <Link to="/instructor/proposals" className="text-gold-400 hover:underline inline-block pt-1">
              الذهاب إلى بوابة الاقتراحات ←
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
