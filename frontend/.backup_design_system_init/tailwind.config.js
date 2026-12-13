/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Obsidian Midnight Slate (عمق سيبراني احترافي هادئ وفخم)
        navy: {
          950: '#070B14', // Obsidian Background عميق لمنع التشتت
          900: '#0C1322', // Canvas رئيسي للأسطح
          850: '#10192D', // طبقات البطاقات المرتفعة
          800: '#162038', // حاويات تفاعلية وهوفر
          750: '#1D2A48', // فواصل وشعرية الحدود (Hairline borders)
          700: '#25375C', // حدود نشطة
          600: '#324874', // تباين متوسط
        },
        // Luminous Champagne Titanium Gold (ذهبي تيتانيوم شامباني تقني فاخر)
        gold: {
          600: '#C59A45',
          500: '#DDB35E', // الذهبي المعتمد الأساسي
          400: '#ECCB85', // لمسات التركيز والتوهج
          300: '#F5DEAC',
          200: '#FAECD0',
          100: '#FDF7EB',
        },
        // Electric Cyber & Terminal Tokens (هوية المنصات العالمية مثل TryHackMe & HTB)
        cyber: {
          blue: '#1E3A8A',   // Royal Deep Blue
          cyan: '#00D2FF',   // سمائي تقني ساطع (Precision Stream)
          emerald: '#00E599',// أخضر التيرمينال السيبراني النابض
          green: '#10B981',  // أخضر النجاح الأكاديمي
          gold: '#DDB35E',   // الذهبي الفاخر
          amber: '#F59E0B',  // تنبيه متزن
          red: '#EF4444',    // أحمر حرج
          violet: '#818CF8', // بنفسجي تقني متقدم
        },
        surface: {
          light: '#F8FAFC',
          muted: '#64748B',
          dark: '#070B14',
          card: '#0C1322',
          border: '#1D2A48',
        },
      },
      fontFamily: {
        sans: ['Cairo', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
      },
      boxShadow: {
        'navy-sm': '0 1px 3px 0 rgba(7, 11, 20, 0.5)',
        'navy-md': '0 4px 16px -1px rgba(7, 11, 20, 0.6)',
        'navy-lg': '0 12px 30px -4px rgba(7, 11, 20, 0.8)',
        'gold-sm': '0 2px 10px rgba(221, 179, 94, 0.16)',
        'gold-md': '0 4px 20px rgba(221, 179, 94, 0.24)',
        'cyber-sm': '0 2px 8px rgba(12, 19, 34, 0.4)',
        'cyber-md': '0 4px 16px rgba(12, 19, 34, 0.5)',
        'cyber-glow': '0 0 20px rgba(221, 179, 94, 0.2)',
        'gold-glow': '0 0 24px rgba(221, 179, 94, 0.25)',
        'emerald-glow': '0 0 20px rgba(0, 229, 153, 0.22)',
        'cyan-glow': '0 0 20px rgba(0, 210, 255, 0.22)',
        'glass-bevel': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.25s ease-out',
        'glow-pulse': 'glowPulse 4s ease-in-out infinite alternate',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(8px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        glowPulse: {
          '0%': { opacity: '0.4' },
          '100%': { opacity: '0.8' },
        },
      },
    },
  },
  plugins: [],
}
