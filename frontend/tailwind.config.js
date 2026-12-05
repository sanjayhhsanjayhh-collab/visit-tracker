/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#0B0B0F',
          card: '#15151D',
          cardHover: '#1B1B26',
          border: 'rgba(255, 255, 255, 0.08)',
          purple: '#8B5CF6',
          blue: '#6366F1',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 40px -12px rgba(139, 92, 246, 0.35)',
        card: '0 12px 32px -12px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
};
