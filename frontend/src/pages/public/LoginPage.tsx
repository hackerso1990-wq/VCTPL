import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth, resolvePrimaryRole, getHomePathForRole } from '../../context/AuthContext';
import { Shield, Lock, User, AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Card, CardContent } from '../../components/common/Card';
import { Button } from '../../components/common/Button';

export const LoginPage: React.FC = () => {
  const { login, isAuthenticated, homePath } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Redirect if already logged in to the user's role-specific dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate(homePath, { replace: true });
    }
  }, [isAuthenticated, homePath, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const loggedInUser = await login({ username: username.trim(), password });
      const targetPath = loggedInUser
        ? getHomePathForRole(resolvePrimaryRole(loggedInUser))
        : homePath;
      navigate(targetPath, { replace: true });
    } catch (err: any) {
      setError(err.message || 'فشل تسجيل الدخول. تحقق من صحة البيانات المدخلة.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 relative overflow-hidden">
      {/* Background ambient */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[250px] bg-navy-800/40 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute top-1/3 left-1/3 w-[200px] h-[150px] bg-gold-500/10 blur-[80px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 group mb-2">
            <div className="w-10 h-10 rounded-xl bg-navy-800 border border-gold-500/40 flex items-center justify-center text-gold-400 shadow-gold-sm">
              <Shield className="w-5 h-5 group-hover:scale-105 transition-transform" />
            </div>
          </Link>
          <h2 className="text-2xl font-extrabold text-white">تسجيل الدخول إلى المنصة</h2>
          <p className="text-xs text-gray-400">
            أدخل بيانات حسابك الجامعي المعتمد للوصول إلى بيئة المختبرات الافتراضية
          </p>
        </div>

        <Card variant="cyber" className="shadow-navy-lg border-navy-750">
          <CardContent className="p-7 space-y-5">
            {error && (
              <div className="p-3.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2.5 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-300 block">
                  اسم المستخدم أو البريد الأكاديمي
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="اسم المستخدم"
                    required
                    autoFocus
                    className="w-full bg-navy-950 border border-navy-750 rounded-lg pr-10 pl-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-colors font-mono"
                    style={{ direction: 'ltr', textAlign: 'right' }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-gray-300 block">كلمة المرور</label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-navy-950 border border-navy-750 rounded-lg pr-10 pl-10 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-gold-500 focus:ring-1 focus:ring-gold-500 transition-colors font-mono"
                    style={{ direction: 'ltr', textAlign: 'right' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  rightIcon={<ArrowLeft className="w-4 h-4" />}
                  className="w-full py-2.5"
                >
                  تسجيل الدخول للمختبر
                </Button>
              </div>
            </form>

            <div className="pt-4 border-t border-navy-750 text-center">
              <p className="text-[11px] text-gray-500">
                تسجيل الدخول محمي ببروتوكولات TLS وCSRF ومعتمد عبر خادم الجلسات الجامعي.
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-[11px] text-gray-500">
          منصة VCTP — جميع الاتصالات مشفرة ومعزولة بحسب المعايير الأكاديمية.
        </p>
      </div>
    </div>
  );
};
