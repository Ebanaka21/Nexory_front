/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",          // если есть index.html в корне
    "./src/**/*.{js,ts,jsx,tsx}" // все компоненты React
  ],
  theme: {
    extend: {
      colors: {
        // Primary Brand Colors (Purple Base)
        'brand': {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',  // Main Purple
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
        },

        // Complementary Accent (Teal - opposite on color wheel)
        'accent': {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',  // Main Teal
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },

        // Analogous Colors (Blue-Purple & Red-Purple for harmony)
        'analogous-blue': '#5865f2',
        'analogous-pink': '#ec4899',

        // Discord colors (keep for compatibility)
        'discord-primary': '#5865f2',
        'discord-hover': '#4752c4',
        'discord-purple': '#7113cf',

        // Status colors (enhanced)
        'status': {
          online: '#3ba55c',
          away: '#faa61a',
          dnd: '#ed4245',
          offline: '#747f8d',
          streaming: '#593695',
        },

        // Background (enhanced depth)
        'bg': {
          primary: '#050505',
          secondary: '#0b0b0c',
          tertiary: '#111111',
          elevated: '#1a1a1a',
          glass: 'rgba(11, 6, 16, 0.6)',
        },

        // Text (better hierarchy)
        'text': {
          primary: '#ffffff',
          secondary: '#dbdee1',
          tertiary: '#949ba4',
          muted: '#6b7280',
          disabled: '#4e5058',
        },

        // Semantic Colors
        'success': '#3ba55c',
        'warning': '#faa61a',
        'error': '#ed4245',
        'info': '#5865f2',

        // Legacy (keep for backwards compatibility)
        'text-primary': '#ffffff',
        'text-secondary': '#b9bbbe',
        'text-muted': '#6b7280',
        'bg-primary': '#0b0b0c',
        'bg-secondary': '#0e0e11',
        'bg-tertiary': '#2f3136',
        'status-online': '#43b581',
        'status-away': '#f59e0b',
        'status-dnd': '#ef4444',
        'status-offline': '#6b7280',
        "dark-purple": "#4C1D95",
      },
      animation: {
        'fade-in': 'fadeIn 200ms ease-in',
        'slide-in': 'slideIn 200ms ease-out',
        'slide-up': 'slideUp 300ms cubic-bezier(0.32, 0.72, 0, 1)',
        'scale-in': 'scaleIn 200ms cubic-bezier(0.32, 0.72, 0, 1)',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-glow': 'pulseGlow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'breathe-slow': 'breatheSlow 10s ease-in-out infinite',
        'breathe-drift': 'breatheDrift 14s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideIn: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(139, 92, 246, 0.3)' },
          '50%': { boxShadow: '0 0 40px rgba(139, 92, 246, 0.6)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
        glow: {
          '0%': { opacity: '0.5', filter: 'blur(20px)' },
          '100%': { opacity: '0.8', filter: 'blur(30px)' },
        },
        breatheSlow: {
          '0%': { transform: 'translate(0%, 0%) scale(1)' },
          '25%': { transform: 'translate(5%, 10%) scale(1.05)' },
          '50%': { transform: 'translate(-4%, 6%) scale(1.02)' },
          '75%': { transform: 'translate(-7%, -3%) scale(1.07)' },
          '100%': { transform: 'translate(0%, 0%) scale(1)' },
        },
        breatheDrift: {
          '0%': { transform: 'translate(0%, 0%) scale(1)' },
          '25%': { transform: 'translate(-7%, -6%) scale(1.06)' },
          '50%': { transform: 'translate(5%, -9%) scale(1.03)' },
          '75%': { transform: 'translate(8%, 5%) scale(1.08)' },
          '100%': { transform: 'translate(0%, 0%) scale(1)' },
        },
      },
      zIndex: {
        '45': '45',
        '60': '60',
        '70': '70',
      },
    },
  },
  plugins: [],
};