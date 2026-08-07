import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages serves this as a project site under /notes-pwa/; the dev
  // server keeps serving from the root so `npm run dev` is unaffected.
  base: command === 'build' ? '/notes-pwa/' : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Notes - アウトライナーメモ',
        short_name: 'Notes',
        description: 'オフラインで使えるアウトライナー型メモアプリ',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        background_color: '#0f1117',
        theme_color: '#4f46e5',
        lang: 'ja',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      },
    }),
  ],
}))
