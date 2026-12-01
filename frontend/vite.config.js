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
    }
  }
  return {
    plugins: [react()],
    server: { port: 3000, proxy },
    preview: { port: 4173, proxy },
    build: {
      outDir: 'dist',
      sourcemap: false,
      minify: 'esbuild'
    }
  }
})
