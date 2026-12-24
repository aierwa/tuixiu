import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '按时退休 · 家庭账本',
        short_name: '按时退休',
        description: '好好记账，按时退休',
        theme_color: '#f5f7f4',
        start_url: '/tuixiu/',
        display: 'standalone',
        background_color: '#f5f7f4',
        scope: '/tuixiu/',
        icons: [
          { src: '/tuixiu/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/tuixiu/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    })
  ],
  server: {
    allowedHosts: ['discourageable-gilberte-impeccably.ngrok-free.dev'],
    proxy: {
      '/api/tencent-asr': {
        target: 'https://asr.tencentcloudapi.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/tencent-asr/, '')
      }
    }
  },
  base: '/tuixiu/'
})