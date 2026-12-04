import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#001D57', 600: '#0A2A6B', 700: '#00164A' },
        brand: { DEFAULT: '#0875D1', 50: '#E7F1FB', 600: '#0765B5' },
        leaf: { DEFAULT: '#60C000', 50: '#EEF8E3', 700: '#3A7D00', 800: '#2E5F00' },
        surface: '#F3F7FA',
        line: '#E3EAF1',
        ink: { DEFAULT: '#001D57', muted: '#4A5B7A' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
      },
      borderRadius: { xl: '14px', '2xl': '18px', '3xl': '24px' },
      boxShadow: { card: '0 1px 2px rgba(0,29,87,.04), 0 8px 24px -12px rgba(0,29,87,.18)' },
    },
  },
  plugins: [],
} satisfies Config
