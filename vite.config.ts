import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  let fallbackFirebaseEnv: Record<string, string> = {};
  const localConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!process.env.VITE_FIREBASE_API_KEY && fs.existsSync(localConfigPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(localConfigPath, 'utf-8')) as Record<string, string>;
      fallbackFirebaseEnv = {
        'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(parsed.apiKey ?? ''),
        'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(parsed.authDomain ?? ''),
        'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(parsed.projectId ?? ''),
        'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(parsed.storageBucket ?? ''),
        'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(parsed.messagingSenderId ?? ''),
        'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(parsed.appId ?? ''),
        'import.meta.env.VITE_FIREBASE_DATABASE_ID': JSON.stringify(parsed.firestoreDatabaseId ?? ''),
      };
    } catch {
      // Ignore malformed optional local config
    }
  }

  return {
    define: fallbackFirebaseEnv,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: 'ThinkFirst — Independent Thinking Coach',
          short_name: 'ThinkFirst',
          description:
            'Rebuild independent thinking, develop healthy AI habits, verify AI outputs, and reduce AI dependency over time.',
          theme_color: '#0F766E',
          background_color: '#F6F8FA',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          categories: ['education', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: false as const,
      ws: false as const,
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
