/**
 * AcceptInvitationPage — P-01: تفعيل حساب مسؤول الجامعة الأول
 * ==============================================================
 * يفتح مسؤول الجامعة رابط التفعيل (/accept-invitation?token=...)
 * ويعين كلمة المرور لإكمال تفعيل الحساب.
 */
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { universitiesApi } from '../../api/client';

export const AcceptInvitationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [successData, setSuccessData] = useState<{
    university_code?: string;
    university_name?: string;
    username?: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors: string[] = [];

    if (!token.trim()) {
      validationErrors.push('رمز الدعوة مطلوب.');
    }
    if (password.length < 8) {
      validationErrors.push('كلمة المرور يجب ألا تقل عن 8 أحرف.');
    }
    if (password !== confirmPassword) {
      validationErrors.push('كلمتا المرور غير متطابقتين.');
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    setErrors([]);

    try {
      const res = await universitiesApi.acceptInvitation(token.trim(), password);
      if (!res.ok) {
        setErrors(res.errors || ['تعذر تفعيل الحساب.']);
        return;
      }
      setSuccessData({
        university_code: res.university_code,
        university_name: res.university_name,
        username: res.username,
      });
    } catch (err: any) {
      const msg = err?.data?.errors || err?.data?.error || err?.message || 'حدث خطأ أثناء تفعيل الحساب.';
      setErrors(Array.isArray(msg) ? msg : [msg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12" dir="rtl">
      <Card className="w-full max-w-md border-border/80 shadow-lg">
        <CardHeader className="text-center space-y-2 pb-4 border-b border-border/60">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-gold-400" />
          </div>
          <CardTitle className="text-xl font-bold">
            تفعيل حساب مسؤول الجامعة
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            أكمل إعداد حسابك المؤسسي بتعيين كلمة مرور قوية.
          </p>
        </CardHeader>

        <CardContent className="pt-6">
          {successData ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-foreground">
                  تم تفعيل حسابك بنجاح
                </h3>
                <p className="text-xs text-muted-foreground">
                  تم ربط الحساب بجامعة{' '}
                  <strong className="text-foreground">{successData.university_name}</strong>{' '}
                  ({successData.university_code}).
                </p>
              </div>

              <div className="rounded-xl border border-border/60 bg-muted/30 p-3 text-sm flex justify-between items-center">
                <span className="text-muted-foreground">اسم المستخدم:</span>
                <span className="font-mono font-bold text-foreground" dir="ltr">
                  {successData.username}
                </span>
              </div>

              <Link to="/login" className="block">
                <Button className="w-full gap-2">
                  <span>الانتقال إلى تسجيل الدخول</span>
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errors.length > 0 && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-1">
                  {errors.map((err, i) => (
                    <p key={i} className="text-xs text-destructive flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{err}</span>
                    </p>
                  ))}
                </div>
              )}

              {!initialToken && (
                <div className="space-y-1.5">
                  <label htmlFor="token" className="text-sm font-medium block">
                    رمز الدعوة <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="أدخل رمز الدعوة المستلم"
                    dir="ltr"
                    className="font-mono"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="password" className="text-sm font-medium block">
                  كلمة المرور الجديدة <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 أحرف على الأقل"
                    dir="ltr"
                  />
                  <KeyRound className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="confirmPassword" className="text-sm font-medium block">
                  تأكيد كلمة المرور <span className="text-destructive">*</span>
                </label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد إدخال كلمة المرور"
                  dir="ltr"
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                {loading ? 'جارٍ التفعيل...' : 'تفعيل الحساب'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
