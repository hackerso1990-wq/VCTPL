import tailwindcssAnimate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ['class', "class"],
  theme: {
  	extend: {
  		colors: {
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			navy: {
  				'600': '#324874',
  				'700': '#25375C',
  				'750': '#1D2A48',
  				'800': '#162038',
  				'850': '#10192D',
  				'900': '#0C1322',
  				'950': '#070B14'
  			},
  			gold: {
  				'100': '#FDF7EB',
  				'200': '#FAECD0',
  				'300': '#F5DEAC',
  				'400': '#ECCB85',
  				'500': '#DDB35E',
  				'600': '#C59A45'
  			},
  			cyber: {
  				blue: '#1E3A8A',
  				cyan: '#00D2FF',
  				emerald: '#00E599',
  				green: '#10B981',
  				gold: '#DDB35E',
  				amber: '#F59E0B',
  				red: '#EF4444',
  				violet: '#818CF8'
  			},
  			surface: {
  				light: '#F8FAFC',
  				muted: '#64748B',
  				dark: '#070B14',
  				card: '#0C1322',
  				border: '#1D2A48'
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		fontFamily: {
  			sans: [
  				'Noto Sans Arabic',
  				'Inter',
  				'Cairo',
  				'system-ui',
  				'-apple-system',
  				'sans-serif'
  			],
  			mono: [
  				'JetBrains Mono',
  				'Fira Code',
  				'Courier New',
  				'monospace'
  			]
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
  			'glass-bevel': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.08)'
  		},
  		animation: {
  			'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
  			'fade-in': 'fadeIn 0.25s ease-out',
  			'slide-up': 'slideUp 0.25s ease-out',
  			'glow-pulse': 'glowPulse 4s ease-in-out infinite alternate',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		},
  		keyframes: {
  			fadeIn: {
  				'0%': {
  					opacity: '0'
  				},
  				'100%': {
  					opacity: '1'
  				}
  			},
  			slideUp: {
  				'0%': {
  					transform: 'translateY(8px)',
  					opacity: '0'
  				},
  				'100%': {
  					transform: 'translateY(0)',
  					opacity: '1'
  				}
  			},
  			glowPulse: {
  				'0%': {
  					opacity: '0.4'
  				},
  				'100%': {
  					opacity: '0.8'
  				}
  			},
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		}
  	}
  },
  plugins: [tailwindcssAnimate],
}
