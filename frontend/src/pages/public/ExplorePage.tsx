import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, ChevronLeft, Building2 } from 'lucide-react';
import { coursesApi } from '../../api/client';
import { Course } from '../../types';
import { Card, CardHeader, CardContent, CardFooter } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Skeleton } from '../../components/common/Skeleton';

export const ExplorePage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUniversity, setSelectedUniversity] = useState<string>('ALL');

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setLoading(true);
        const data = await coursesApi.getPublicCourses();
        setCourses(data);
      } catch (err) {
        console.error('فشل جلب المقررات العامة', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCourses();
  }, []);

  const universities = Array.from(
    new Set(courses.map((c) => c.university?.name).filter((name): name is string => Boolean(name)))
  );

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (course.description && course.description.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesUni =
      selectedUniversity === 'ALL' || course.university?.name === selectedUniversity;

    return matchesSearch && matchesUni;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <Badge variant="gold" size="sm">
          الدليل الأكاديمي المفتوح
        </Badge>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">استكشاف المقررات والمسارات السيبرانية</h1>
        <p className="text-xs sm:text-sm text-gray-400 max-w-2xl leading-relaxed">
          تصفح المقررات الأكاديمية والسيناريوهات العملية المتاحة عبر الجامعات الشريكة في منصة VCTP.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-navy-900 p-3.5 rounded-xl border border-navy-750">
        <div className="relative w-full sm:w-96">
          <Search className="w-3.5 h-3.5 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="ابحث باسم المقرر، الرمز، أو الكلمات المفتاحية..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-navy-950 border border-navy-750 rounded-lg pr-9 pl-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-gray-400 whitespace-nowrap">الجامعة:</span>
          <select
            value={selectedUniversity}
            onChange={(e) => setSelectedUniversity(e.target.value)}
            className="bg-navy-950 border border-navy-750 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-gold-500"
          >
            <option value="ALL">جميع الجامعات</option>
            {universities.map((uni) => (
              <option key={uni} value={uni}>
                {uni}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Courses Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <Card key={n} variant="surface" className="p-5 space-y-4">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="text-center py-14 bg-navy-900 rounded-xl border border-navy-750 space-y-2">
          <BookOpen className="w-8 h-8 text-gray-500 mx-auto" />
          <h3 className="text-base font-bold text-white">لا توجد نتائج مطابقة</h3>
          <p className="text-xs text-gray-400">جرب تعديل كلمات البحث أو اختيار جامعة أخرى.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.map((course) => (
            <Card
              key={course.id}
              variant="interactive"
              className="flex flex-col justify-between border-navy-750 hover:border-gold-500/40"
            >
              <div>
                <CardHeader className="pb-3 border-none">
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gold-500/15 text-gold-400 border border-gold-500/30">
                      {course.code}
                    </span>
                    <Badge variant="default" size="sm">
                      {course.credit_hours || 3} ساعات معتمدة
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="pt-0 space-y-2.5">
                  <h3 className="text-base font-bold text-white leading-snug">{course.title}</h3>

                  <div className="flex items-center gap-1.5 text-xs text-gray-400">
                    <Building2 className="w-3.5 h-3.5 text-gold-400" />
                    <span>{course.university?.name || 'جامعة التدريب السيبراني'}</span>
                  </div>

                  <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed">
                    {course.description || 'مقرر تطبيقي يركز على تزويد الطالب بالمهارات العملية والتقنية.'}
                  </p>
                </CardContent>
              </div>

              <CardFooter className="justify-between bg-navy-950/40 border-t border-navy-750">
                <div className="text-[11px] text-gray-400">
                  {course.department || 'قسم الأمن السيبراني'}
                </div>
                <Link to={`/courses/${course.code.toLowerCase()}`}>
                  <Button variant="primary" size="sm" rightIcon={<ChevronLeft className="w-3.5 h-3.5" />} className="shadow-gold-sm text-xs font-bold">
                    تفاصيل المقرر
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
