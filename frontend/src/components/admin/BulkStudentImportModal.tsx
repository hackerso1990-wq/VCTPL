import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Users,
  Copy,
  Check,
  RefreshCw,
  FileText,
  ShieldCheck,
  KeyRound,
  DownloadCloud,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  universitiesApi,
  UniversityInfo,
  BulkImportResult,
} from '../../api/client';
import { toast } from 'sonner';

interface BulkStudentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  university?: UniversityInfo | null;
  onSuccess?: () => void;
}

export const BulkStudentImportModal: React.FC<BulkStudentImportModalProps> = ({
  isOpen,
  onClose,
  university,
  onSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setFile(null);
    setResult(null);
    setIsLoading(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      validateAndSetFile(droppedFile);
    }
  };

  const validateAndSetFile = (selectedFile: File) => {
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const hasValidExt = validExtensions.some((ext) =>
      selectedFile.name.toLowerCase().endsWith(ext)
    );
    if (!hasValidExt) {
      toast.error('يرجى اختيار ملف Excel (.xlsx) أو (.csv) صالح.');
      return;
    }
    setFile(selectedFile);
    setResult(null);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('يرجى اختيار ملف أولاً.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await universitiesApi.uploadBulkStudents(file, university?.id);
      setResult(res);
      if (res.success) {
        toast.success(`تم استيراد ${res.imported_count} طالب بنجاح!`);
        if (onSuccess) onSuccess();
      } else {
        toast.error('فشلت عملية الاستيراد. تحقق من الأخطاء أدناه.');
      }
    } catch (err: any) {
      toast.error(err.message || 'حدث خطأ أثناء معالجة الملف.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    toast.success('تم نسخ كلمة المرور المؤقتة');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExportCredentialsCsv = () => {
    if (!result?.created_students?.length) return;
    const headers = 'الرقم الأكاديمي,اسم الطالب,البريد الإلكتروني,اسم المستخدم,كلمة المرور المؤقتة,القسم,التخصص\n';
    const rows = result.created_students
      .map(
        (s) =>
          `"${s.academic_number}","${s.full_name}","${s.email}","${s.username}","${s.temp_password}","${s.department}","${s.major}"`
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `VCTP_Credentials_${university?.code || 'univ'}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Quota Metrics
  const quota = university?.student_quota || 500;
  const currentCount = university?.current_students_count || 0;
  const remaining = university?.remaining_quota ?? quota - currentCount;
  const usagePercentage = Math.min(100, Math.round((currentCount / quota) * 100));

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-card border-border text-foreground font-sans rtl:text-right">
        <DialogHeader className="space-y-2 border-b border-border/60 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-gold-400">
                <FileSpreadsheet className="w-5 h-5 text-gold-500" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  استيراد مجمّع للطلاب (Excel / CSV)
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {university ? `${university.name} [${university.code}]` : 'نظام الإسناد الأكاديمي المركزي'}
                </DialogDescription>
              </div>
            </div>

            <a
              href={universitiesApi.getTemplateDownloadUrl(university?.id)}
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل النموذج القياسي</span>
            </a>
          </div>

          {/* Quota Banner */}
          <div className="p-3 rounded-lg bg-muted/40 border border-border/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <span className="text-muted-foreground">حصة الجامعة الاستيعابية:</span>
              <span className="font-bold text-foreground">
                {currentCount} / {quota} طالب
              </span>
              <Badge variant="outline" className="border-primary/40 text-primary bg-primary/5">
                متاح {remaining} مقعد
              </Badge>
            </div>
            <div className="w-full sm:w-44 flex items-center gap-2">
              <Progress value={usagePercentage} className="h-2 flex-1" />
              <span className="font-mono text-[10px] text-muted-foreground">{usagePercentage}%</span>
            </div>
          </div>
        </DialogHeader>

        {/* Step 1: Upload Dropzone (if not completed or retrying) */}
        {!result ? (
          <div className="space-y-4 py-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 ${
                isDragging
                  ? 'border-primary bg-primary/5'
                  : 'border-border/80 hover:border-primary/50 hover:bg-muted/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileInputChange}
              />
              <div className="w-14 h-14 rounded-2xl bg-muted/70 flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                <UploadCloud className="w-7 h-7 text-primary" />
              </div>

              {file ? (
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-foreground flex items-center justify-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                    {file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(file.size / 1024).toFixed(1)} KB — جاهز للتدقيق والاستيراد
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-foreground">
                    اسحب وأفلت ملف الـ Excel هنا، أو انقر للاختيار
                  </p>
                  <p className="text-xs text-muted-foreground">
                    يدعم ملفات (.xlsx) و (.csv) المحتوية على الأرقام الأكاديمية والبيانات الأساسية
                  </p>
                </div>
              )}
            </div>

            {/* Instruction Checklist */}
            <div className="rounded-lg bg-muted/20 border border-border/60 p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>قواعد التحقق والمطابقة المعيارية:</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground pr-2 leading-relaxed">
                <li>الحقول الإلزامية: الرقم الأكاديمي، الاسم الكامل، والبريد الإلكتروني الجامعي.</li>
                <li>يتم تدقيق البيانات آلياً لمنع تكرار الأرقام الأكاديمية أو البريد الإلكتروني.</li>
                <li>تُولَّد كلمات مرور مؤقتة عشوائية آمنة مع إنشاء فوري للعضوية والملف الأكاديمي.</li>
                <li>العملية تتوقف آلياً عند الوصول إلى سقف الحصة الاستيعابية للجامعة ({quota} طالب).</li>
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={handleClose} disabled={isLoading}>
                إلغاء
              </Button>
              <Button
                onClick={handleUpload}
                disabled={!file || isLoading}
                className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[130px]"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 ml-2 animate-spin" />
                    جاري الاستيراد...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4 ml-2" />
                    بدء الاستيراد
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          /* Step 2: Results & Credentials Summary */
          <div className="space-y-4 py-2">
            {/* Top Status Cards */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg border border-border/80 bg-muted/30 text-center">
                <div className="text-xs text-muted-foreground">إجمالي الصفوف</div>
                <div className="text-lg font-bold text-foreground mt-0.5">{result.total_rows}</div>
              </div>
              <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-center">
                <div className="text-xs text-emerald-500">تم استيرادها بنجاح</div>
                <div className="text-lg font-bold text-emerald-400 mt-0.5">
                  {result.imported_count}
                </div>
              </div>
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-center">
                <div className="text-xs text-amber-500">تم تخطيها / أخطاء</div>
                <div className="text-lg font-bold text-amber-400 mt-0.5">
                  {result.skipped_count}
                </div>
              </div>
            </div>

            {/* Quota Exceeded Alert */}
            {result.quota_exceeded && (
              <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  تم الوصول إلى سقف الحصة الاستيعابية للجامعة. تم إيقاف إنشاء بقية الحسابات.
                </span>
              </div>
            )}

            {/* Errors List if any */}
            {result.errors.length > 0 && (
              <div className="rounded-lg border border-red-500/30 bg-card p-3 space-y-2">
                <div className="font-semibold text-xs text-red-400 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" />
                  <span>سجل الأخطاء المستبعدة ({result.errors.length}):</span>
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
                  {result.errors.map((err, i) => (
                    <div
                      key={i}
                      className="p-2 rounded bg-muted/40 border border-border/50 flex items-start gap-2"
                    >
                      <span className="font-mono text-muted-foreground shrink-0">
                        الصف {err.row_index}:
                      </span>
                      <span className="text-red-400">{err.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Created Students Credentials Table */}
            {result.created_students && result.created_students.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-gold-500" />
                    <span>بيانات الدخول المؤقتة المنشأة ({result.created_students.length}):</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportCredentialsCsv}
                    className="h-7 text-xs border-primary/30 text-primary hover:bg-primary/10"
                  >
                    <DownloadCloud className="w-3.5 h-3.5 ml-1.5" />
                    تصدير ملف الاعتمادات (CSV)
                  </Button>
                </div>

                <div className="rounded-lg border border-border/80 overflow-hidden max-h-56 overflow-y-auto">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-muted/70 text-muted-foreground sticky top-0">
                      <tr>
                        <th className="p-2.5 font-semibold">الرقم الأكاديمي</th>
                        <th className="p-2.5 font-semibold">اسم الطالب</th>
                        <th className="p-2.5 font-semibold">اسم المستخدم</th>
                        <th className="p-2.5 font-semibold">كلمة المرور المؤقتة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {result.created_students.map((st, i) => (
                        <tr key={i} className="hover:bg-muted/30 transition-colors">
                          <td className="p-2.5 font-mono text-primary">{st.academic_number}</td>
                          <td className="p-2.5 font-medium text-foreground">{st.full_name}</td>
                          <td className="p-2.5 font-mono text-muted-foreground">{st.username}</td>
                          <td className="p-2.5">
                            <div className="inline-flex items-center gap-1.5 bg-muted/60 px-2 py-0.5 rounded border border-border/60 font-mono text-[11px]">
                              <span>{st.temp_password}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(st.temp_password, st.academic_number)}
                                className="text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {copiedKey === st.academic_number ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-border/60">
              <Button
                variant="ghost"
                size="sm"
                onClick={resetState}
                className="text-xs text-muted-foreground"
              >
                استيراد ملف آخر
              </Button>
              <Button
                size="sm"
                onClick={handleClose}
                className="bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                إغلاق
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
