/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Unslop Ink Neutral Ramp
        abyss: '#090b10',      // Deepest shell / sidebar
        canvas: '#0d1117',     // Main page background
        surface: '#131722',    // Card / panel surface
        raised: '#1b212f',     // Hover / active row / input background
        active: '#232b3d',     // Selected / high-emphasis row
        hairline: 'rgba(238, 240, 245, 0.08)',
        hairlineStrong: 'rgba(238, 240, 245, 0.16)',
        
        // Text roles
        frost: '#eef0f5',      // Primary text
        mist: '#a3a9b8',       // Secondary text
        dim: '#7a8296',        // Muted text & icons

        // Quiet maritime accent (used with restraint)
        accent: {
          DEFAULT: '#0284c7',  // Cobalt / marine sky
          light: '#38bdf8',
          subtle: 'rgba(56, 189, 248, 0.10)',
        },

        // Semantic states (toned down)
        status: {
          success: '#4cc38a',
          warning: '#f59e0b',
          danger: '#e5484d',
          info: '#38bdf8',
        },

        // Backward compatibility mappings during migration
        panel: '#131722',
        panel2: '#1b212f',
        panel3: '#232b3d',
        cyan: {
          DEFAULT: '#38bdf8',
          dim: '#0284c7',
        },
        azure: '#2563eb',
        amber: '#f59e0b',
        coral: '#e5484d',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(0, 0, 0, 0.3), inset 0 1px 0 0 rgba(255, 255, 255, 0.04)',
        panel: '0 4px 16px -4px rgba(0, 0, 0, 0.4), inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
        dropdown: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(238, 240, 245, 0.1)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: 0, transform: 'translateY(4px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
      },
      animation: {
        rise: 'rise 0.2s cubic-bezier(0.16, 1, 0.3, 1) both',
      },
    },
  },
  plugins: [],
}
