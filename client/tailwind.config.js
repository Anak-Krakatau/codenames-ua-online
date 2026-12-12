/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './client/index.html',
    './client/src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#060811',
          900: '#0b0f1e',
          800: '#11182e',
          700: '#1a2442',
        },
        neonRed: {
          400: '#ff5c77',
          500: '#ff2e54',
          600: '#d9163c',
        },
        neonBlue: {
          400: '#38d9ff',
          500: '#00b4ff',
          600: '#0082d9',
        },
        neonGold: {
          400: '#ffd166',
          500: '#f5b041',
        },
      },
      boxShadow: {
        'neon-red': '0 0 20px rgba(255, 46, 84, 0.35), inset 0 0 12px rgba(255, 46, 84, 0.12)',
        'neon-blue': '0 0 20px rgba(0, 180, 255, 0.35), inset 0 0 12px rgba(0, 180, 255, 0.12)',
        'neon-gold': '0 0 18px rgba(245, 176, 65, 0.28)',
        'neon-assassin': '0 0 24px rgba(168, 85, 247, 0.45), inset 0 0 14px rgba(0, 0, 0, 0.8)',
        glass: '0 8px 32px rgba(0, 0, 0, 0.45)',
      },
      keyframes: {
        cardPop: {
          '0%': { transform: 'scale(0.94)' },
          '50%': { transform: 'scale(1.03)' },
          '100%': { transform: 'scale(1)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.75' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        cardPop: 'cardPop 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        pulseGlow: 'pulseGlow 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
