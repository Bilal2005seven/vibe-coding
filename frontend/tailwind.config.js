/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  safelist: [
    // Opacity variants used throughout that aren't in default scale
    { pattern: /bg-(orange|amber|red|green|yellow|white|black)-(50|100|200|300|400|500|600|700|800|900|950)\/(5|8|10|15|18|20|25|30|35|40|50|60|70|75|80|90)/ },
    { pattern: /text-(orange|amber|red|green|yellow)-(50|100|200|300|400|500|600)\/(30|40|50|60|70)/ },
    { pattern: /border-(orange|amber|red|green|yellow)-(400|500|600)\/(10|15|20|25|30|35|40|45|50)/ },
  ],
  theme: {
    extend: {
      colors: {
        warm: {
          950: '#080400',
          900: '#100700',
          850: '#180b00',
          800: '#1c1100',
          700: '#261700',
          600: '#321e00',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'monospace'],
      },
      animation: {
        'float':      'float 3s ease-in-out infinite',
        'orb-pulse':  'orbPulse 2s ease-in-out infinite',
        'slide-up':   'slideUp 0.4s ease-out',
        'fade-in':    'fadeIn 0.3s ease-out',
        'slide-left': 'slideLeft 0.35s ease-out',
        'spin-slow':  'spin 2s linear infinite',
      },
      keyframes: {
        float:     { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        orbPulse:  { '0%,100%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(249,115,22,0.45)' }, '50%': { transform: 'scale(1.1)', boxShadow: '0 0 0 20px rgba(249,115,22,0)' } },
        slideUp:   { from: { opacity: '0', transform: 'translateY(18px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        fadeIn:    { from: { opacity: '0' }, to: { opacity: '1' } },
        slideLeft: { from: { opacity: '0', transform: 'translateX(40px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
      },
      boxShadow: {
        'glow-orange': '0 0 40px rgba(249,115,22,0.25)',
        'glow-amber':  '0 0 40px rgba(251,191,36,0.2)',
        'glow-sm':     '0 0 16px rgba(249,115,22,0.2)',
      },
      backgroundImage: {
        'grad-brand':   'linear-gradient(135deg, #f97316, #fbbf24)',
        'grad-hero':    'linear-gradient(135deg, #ea580c 0%, #f97316 40%, #fbbf24 100%)',
        'grad-surface': 'linear-gradient(135deg, rgba(249,115,22,0.08), rgba(251,191,36,0.04))',
      },
    },
  },
  plugins: [],
};
