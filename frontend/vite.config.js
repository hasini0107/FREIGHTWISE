import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Dev/preview only: the API base is empty by default, so the browser calls /api on the Vite
  // origin and this proxy forwards it to Flask. A deployed build uses VITE_API_BASE_URL (src/config.js).
  const proxy = {
    '/api': {
      target: env.VITE_DEV_PROXY_TARGET || 'http://localhost:5000',
      changeOrigin: true
    },
    '/health': {
      target: env.VITE_DEV_PROXY_TARGET || 'http://localhost:5000',
      changeOrigin: true
    }
  }
  return {
    plugins: [react()],
    server: { host: 'localhost', port: 3000, strictPort: true, proxy },
    preview: { port: 4173, proxy },
    build: {
      outDir: 'dist',
      sourcemap: false,
      minify: 'esbuild',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          // Stable vendor chunks cache across deploys; pages are split by React.lazy in App.jsx.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
            if (/node_modules\/(recharts|d3-[^/]+|victory-vendor|internmap|decimal\.js-light|es-toolkit|immer|redux|react-redux|@reduxjs)\//.test(id)) return 'charts'
            if (id.includes('node_modules/lucide-react')) return 'icons'
            return 'vendor'
          }
        }
      }
    }
  }
})
