/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
        base: ['1rem', { lineHeight: '1.55rem' }],
      },
      colors: {
        // Maritime Enterprise Light Palette (matching reference design)
        abyss: '#ffffff',
        canvas: '#f4f7fa',
        surface: '#ffffff',
        raised: '#f8fafc',
        active: '#eaf4fb',
        navy: {
          DEFAULT: '#0c2d42',
          hover: '#092334',
          soft: '#143d59',
        },
        hairline: '#e2e8f0',
        hairlineStrong: '#cbd5e1',

        // High-contrast neutral slate text roles
        frost: '#0b1220',      // Primary text
        mist: '#1e293b',       // Secondary text
        dim: '#475569',        // Muted text & icons

        // Ice-blue & navy button tokens
        btn: {
          DEFAULT: '#0c2d42',
          hover: '#092334',
          subtle: '#eaf4fb',
          border: '#cde5f5',
          text: '#0c2d42',
        },

        // Semantic clinical status colors
        status: {
          success: '#0f766e',
          successBg: '#ccfbf1',
          warning: '#b45309',
          warningBg: '#ffedd5',
          danger: '#b91c1c',
          dangerBg: '#fee2e2',
          info: '#0369a1',
          infoBg: '#e0f2fe',
        },

        // Compatibility aliases
        panel: '#ffffff',
        panel2: '#f8fafc',
        panel3: '#eaf4fb',
        cyan: {
          DEFAULT: '#0c2d42',
          dim: '#0369a1',
        },
        azure: '#0c2d42',
        amber: '#b45309',
        coral: '#b91c1c',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.03)',
        panel: '0 8px 24px -4px rgba(15, 23, 42, 0.08)',
        dropdown: '0 10px 28px -4px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.06)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: 0, transform: 'translateY(4px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
      },
      animation: {
        rise: 'rise 0.2s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
