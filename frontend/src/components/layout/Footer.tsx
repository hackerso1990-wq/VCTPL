import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Terminal, Lock, Server, GraduationCap, ChevronLeft, Layers } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-navy-950 border-t border-navy-750 text-gray-400 py-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          {/* Brand & Academic Affiliation Col */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-navy-900 border border-gold-500/30 flex items-center justify-center text-gold-400">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <span className="text-base font-extrabold text-white tracking-wider">VCTP</span>
                <span className="text-[10px] text-gold-400 mr-2 font-mono">الجامعة اليمنية</span>
              </div>
            </div>

            <p className="text-xs text-gray-400 leading-relaxed">
              منصة التدريب السيبراني الافتراضي (VCTP) — مشروع تخرج جامعي يخدم طلبة قسم الأمن السيبراني بكلية الهندسة وعلوم الحاسوب، للربط بين المعرفة النظرية والممارسة المعملية المعزولة.
            </p>

            <div className="flex items-center gap-2 text-xs text-emerald-400 pt-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>بيئة معملية معزولة وآمنة (Docker & Cgroups)</span>
            </div>
          </div>

          {/* Real Domain Links into Central Library */}
          <div>
            <h4 className="text-xs font-bold text-white mb-3 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-gold-400" />
              <span>المجالات السيبرانية (المكتبة)</span>
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  to="/library?domain=network"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>أمن الشبكات والبروتوكولات</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/library?domain=web"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>أمن تطبيقات الويب (OWASP)</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/library?domain=linux"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>Linux وتصليد الخوادم</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/library?domain=forensics"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>التحقيق الجنائي الرقمي</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/library?domain=soc"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>الدفاع السيبراني ومركز SOC</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
              <li>
                <Link
                  to="/library?domain=crypto"
                  className="hover:text-gold-400 transition-colors flex items-center justify-between group"
                >
                  <span>التشفير وحماية البيانات</span>
                  <ChevronLeft className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Technical Specs */}
          <div>
            <h4 className="text-xs font-bold text-white mb-3">البنية التحتية والتقنيات</h4>
            <ul className="space-y-2 text-xs font-mono">
              <li className="flex items-center gap-2 text-gray-300">
                <Server className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>Docker Engine & Isolated Bridges</span>
              </li>
              <li className="flex items-center gap-2 text-gray-300">
                <Terminal className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>Django ASGI (Daphne) + Channels</span>
              </li>
              <li className="flex items-center gap-2 text-gray-300">
                <Lock className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>Multi-Tenant RBAC & Web PTY (xterm.js)</span>
              </li>
              <li className="flex items-center gap-2 text-gray-300">
                <GraduationCap className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>React 18 + TypeScript + Vite</span>
              </li>
            </ul>
          </div>

          {/* Academic Project Affiliation */}
          <div>
            <h4 className="text-xs font-bold text-white mb-3">الانتماء والتوثيق الأكاديمي</h4>
            <div className="space-y-2 text-xs text-gray-400 leading-relaxed">
              <p>
                <strong className="text-white">الجامعة اليمنية</strong>
              </p>
              <p>كلية الهندسة وعلوم الحاسوب</p>
              <p className="text-gold-400 font-semibold">قسم الأمن السيبراني</p>
            </div>

            <div className="mt-4 p-3 rounded-xl bg-navy-900 border border-navy-750 text-[11px] text-gray-400 space-y-1">
              <span className="text-gray-200 font-semibold block">ملاحظة الهوية البصرية:</span>
              <p className="leading-relaxed">
                في حال توفر الشعار المتجهي (Vector SVG) المعتمد للجامعة اليمنية، يتم استبداله بالرمز التجريدي للمشروع.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-navy-750/80 flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} VCTP Platform — الجامعة اليمنية • كلية الهندسة وعلوم الحاسوب • قسم الأمن السيبراني.</p>
          <div className="flex items-center gap-4 text-gray-500 font-mono text-[11px]">
            <span>ENGINE: ENTERPRISE-VCTP</span>
            <span>•</span>
            <span>RTL-UI: ACTIVE</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
