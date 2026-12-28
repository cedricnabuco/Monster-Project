/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
  build: {
    // Emit .vite/manifest.json so the bundle-budget script can resolve exactly
    // which chunks/css the initial HTML entry loads (entry + its static
    // imports), instead of guessing by filename.
    manifest: true,
    rollupOptions: {
      output: {
        // Split third-party code into stable, long-term cacheable chunks so a
        // change in app code doesn't bust the vendor cache. Recharts is the
        // heaviest dependency and only StatsPage uses it, so it gets its own
        // chunk that the initial route (Catalog) never has to download.
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-charts': ['recharts'],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      includeAssets: ['favicon.ico', 'favicon-32x32.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      workbox: {
        runtimeCaching: [
          {
            // Cache GET responses from the same-origin "/api" backend with a
            // stale-while-revalidate strategy: on open, the app renders the
            // last cached data immediately and revalidates in the background,
            // which masks network latency and backend/Neon cold starts.
            // Exports are excluded so downloads always hit the network fresh.
            // Workbox only caches GET requests, so mutations are unaffected.
            urlPattern: ({ url, request, sameOrigin }) =>
              sameOrigin &&
              request.method === 'GET' &&
              url.pathname.startsWith('/api/') &&
              !url.pathname.startsWith('/api/export'),
            handler: 'StaleWhileRevalidate',
            method: 'GET',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24, // 1 day
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Monster Project',
        short_name: 'Monster',
        description: 'Catálogo pessoal, ranking, diário e estatísticas das bebidas Monster.',
        lang: 'pt-BR',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
})
