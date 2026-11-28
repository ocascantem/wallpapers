import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Servido bajo /wallpaperslive/ en producción (nginx en el server Oracle).
// En dev, el API local corre en 127.0.0.1:8006 (server/, systemd: wallpapers-api).
export default defineConfig({
  base: '/wallpaperslive/',
  plugins: [react()],
  server: {
    proxy: {
      '/wallpaperslive/api': {
        target: 'http://127.0.0.1:8006',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/wallpaperslive\/api/, '')
      }
    }
  }
})
