import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// The free tournament maker is a light page for visitors and search engines,
// not the installable app: don't register the service worker there (it would
// download the whole app and send "/" straight to the app, past the landing).
function tournamentMakerWithoutPwa() {
  return {
    name: 'tournament-maker-without-pwa',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['volleyball-tournament-maker.html']
      if (!page || page.type !== 'asset') return
      page.source = String(page.source)
        .replace(/<link rel="manifest"[^>]*>/g, '')
        .replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>/g, '')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  build: {
    rollupOptions: {
      // The app, plus the free tournament maker: a page of its own that
      // doesn't load the app (volleyball-tournament-maker.html).
      input: {
        main: 'index.html',
        tournamentMaker: 'volleyball-tournament-maker.html',
      },
      output: {
        // Libraries change far less often than app code: keep them in their
        // own files so a deploy doesn't make phones download them again.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('@supabase')) return 'vendor-supabase'
          if (id.includes('react-router')) return 'vendor-router'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react'
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Sandnet',
        short_name: 'Sandnet',
        description: 'Run beach volleyball tournaments and leagues from your phone: live scoring, standings and stats.',
        // Light by default, so the launch screen matches the light splash.
        // The theme-color meta in index.html follows the dark toggle at runtime.
        theme_color: '#F5F6F8',
        background_color: '#F5F6F8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Let the server handle full-page visits to /api (OAuth callbacks) and
        // static pages (privacy, landing, sitemap, the free tournament maker); otherwise the SPA fallback
        // swallows them.
        navigateFallbackDenylist: [/^\/api\//, /^\/privacy\.html$/, /^\/landing\.html$/, /^\/sitemap\.xml$/, /^\/robots\.txt$/, /^\/volleyball-tournament-maker/],
        skipWaiting: true,
        // Reloads short-link pages still showing an old saved copy of the app
        // when this service worker takes over (public/sw-old-copy-reload.js).
        importScripts: ['/sw-old-copy-reload.js'],
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // League logos and banners. Each upload gets a new file name, so a
            // cached copy never goes stale: serve it straight from the phone.
            urlPattern: /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'league-images',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Data: try the network, but on a weak signal show the last copy
            // after 3 s instead of making the user wait 10.
            urlPattern: /^https:\/\/[^/]+\.supabase\.co\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-cache',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
    tournamentMakerWithoutPwa(),
  ],
})
