import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function suppressHmrPlugin(): import('vite').Plugin {
  return {
    name: 'suppress-hmr-plugin',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        return [
          {
            tag: 'script',
            injectTo: 'head-prepend',
            children: `(function() {
  if (typeof window === 'undefined') return;
  const OrigWebSocket = window.WebSocket;
  if (OrigWebSocket) {
    function HmrWebSocket(url, protocols) {
      const isHmr = protocols === 'vite-hmr' || (Array.isArray(protocols) && protocols.includes('vite-hmr'));
      if (isHmr) {
        const target = new EventTarget();
        target.url = url;
        target.protocols = protocols;
        target.readyState = 1;
        target.OPEN = 1;
        target.CONNECTING = 0;
        target.CLOSING = 2;
        target.CLOSED = 3;
        target.send = function() {};
        target.close = function() {
          target.readyState = 3;
          target.dispatchEvent(new Event('close'));
        };
        setTimeout(function() {
          target.dispatchEvent(new Event('open'));
        }, 0);
        return target;
      }
      return new OrigWebSocket(url, protocols);
    }
    HmrWebSocket.prototype = OrigWebSocket.prototype;
    HmrWebSocket.CONNECTING = OrigWebSocket.CONNECTING;
    HmrWebSocket.OPEN = OrigWebSocket.OPEN;
    HmrWebSocket.CLOSING = OrigWebSocket.CLOSING;
    HmrWebSocket.CLOSED = OrigWebSocket.CLOSED;
    window.WebSocket = HmrWebSocket;
  }
  const origError = console.error;
  console.error = function() {
    const first = arguments[0];
    if (typeof first === 'string' && first.includes('[vite]') && (first.includes('WebSocket') || first.includes('websocket'))) {
      return;
    }
    if (first instanceof Error && first.message && first.message.includes('WebSocket closed without opened')) {
      return;
    }
    return origError.apply(console, arguments);
  };
  window.addEventListener('unhandledrejection', function(event) {
    if (event && event.reason && typeof event.reason.message === 'string' && event.reason.message.includes('WebSocket closed without opened')) {
      event.preventDefault();
    }
  });
})();`,
          },
        ];
      },
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      suppressHmrPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png', 'favicon.png'],
        manifest: {
          id: '/',
          name: 'Kio Health',
          short_name: 'Kio',
          description: 'Understand your habits. Improve your health.',
          theme_color: '#F5F5F3',
          background_color: '#F5F5F3',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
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
            {
              src: '/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          cacheId: 'kio-health-v2',
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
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
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio iframe environment.
      hmr: false,
      watch: null,
    },
  };
});
