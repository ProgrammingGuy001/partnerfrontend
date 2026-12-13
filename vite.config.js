import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app shows its own "Update available" toast (UpdatePrompt) instead of reloading mid-check-in.
      registerType: 'prompt',
      manifest: {
        // Stable install identity: start_url may change (the ?source tag) without making a new app.
        id: '/',
        description: 'Check in at site, follow your jobs and checklists, and order materials.',
        categories: ['business', 'productivity'],
        dir: 'ltr',
        name: 'Modula Partner',
        short_name: 'Modula',
        // ?source=pwa tells installed launches apart in server logs.
        start_url: '/?source=pwa',
        display: 'standalone',
        orientation: 'portrait',
        // Hex of the --background and --primary tokens in src/styles/index.css; a manifest cannot read CSS variables.
        background_color: '#fdfaf4',
        theme_color: '#723d1c',
        icons: [
          { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // Logo inside the 80% safe zone; regenerate all icons with scripts/pwa-icons.py.
          { src: '/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Long-press menu on the home-screen icon.
        shortcuts: [
          { name: 'Check in/out', url: '/attendance', icons: [{ src: '/pwa/icon-192.png', sizes: '192x192' }] },
          { name: 'Order materials', url: '/requisite', icons: [{ src: '/pwa/icon-192.png', sizes: '192x192' }] },
          { name: 'My schedule', url: '/roster', icons: [{ src: '/pwa/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        // Cache the app shell only. API responses are never served from the service worker.
        navigateFallbackDenylist: [/^\/api\//],
        globPatterns: ['**/*.{js,css,html,png,svg,json,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, './src'),
      '@components': path.resolve(rootDir, './src/components'),
      '@pages': path.resolve(rootDir, './src/pages'),
      '@store': path.resolve(rootDir, './src/store'),
      '@api': path.resolve(rootDir, './src/api'),
      '@utils': path.resolve(rootDir, './src/utils'),
      '@hooks': path.resolve(rootDir, './src/hooks'),
      '@assets': path.resolve(rootDir, './src/assets'),
    },
  },
  build: {
    sourcemap: false, // Don't expose source maps in production
    rollupOptions: {
      output: {
        // Framework code changes rarely; separate chunks stay cached across app deploys.
        // Matched by path because React's CJS internals (react-dom/cjs, scheduler) escape name-based entries.
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (/node_modules\/(react-router|react-router-dom)\//.test(id)) return 'router';
          if (/node_modules\/@tanstack\/(react-query|query-core)\//.test(id)) return 'query';
        },
      },
    },
  },
  server: {
    port: 3000,
    open: true,
    headers: {
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "frame-ancestors 'none'",
    },
  },
});
