import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { defineConfig, minifySync, type Plugin, type UserConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const SENSITIVE_MODULES_RE = /src[\\/](utils[\\/]cryptoVault|services[\\/](copyrightProtection|offlineStorage))\.tsx?$/;

const SENSITIVE_LITERALS = [
  '_mx_vault_0x9f7a',
  '_mx_sec_store_e4',
  '_mx_sec_seed_k7',
  'moxiangge_sec',
  'moxiangge-offline-app-v1',
  'moxiang_offline_bundle_cached',
  'https://moxiangge.ai.studio/',
  'moxiang_sec_',
];

function encodeXorExpression(literal: string, key: number): string {
  const encodedBytes: number[] = [];
  for (let i = 0; i < literal.length; i++) {
    encodedBytes.push(literal.charCodeAt(i) ^ key);
  }
  return `((k,a)=>a.map(c=>String.fromCharCode(c^k)).join(''))(${key},[${encodedBytes.join(',')}])`;
}

/**
 * Lightweight Vite/Rollup obfuscation, minification, and SHA-256 integrity seal plugin.
 * Runs exclusively during production builds without adding any runtime dependencies.
 */
function moxiangCodeShieldPlugin(): Plugin {
  const buildXorKey = 0x37 + (crypto.randomBytes(1)[0] % 0x40);
  const buildVersion = `mx-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  let outDir = 'dist';

  return {
    name: 'moxiang-code-shield',
    apply: 'build',

    configResolved(config) {
      outDir = path.resolve(process.cwd(), config.build.outDir || 'dist');
    },

    transform(code, id) {
      if (!SENSITIVE_MODULES_RE.test(id)) return null;

      let transformed = code;
      let didModify = false;

      for (const literal of SENSITIVE_LITERALS) {
        const singleQuoted = `'${literal}'`;
        const doubleQuoted = `"${literal}"`;
        if (transformed.includes(singleQuoted) || transformed.includes(doubleQuoted)) {
          const decodedExpr = encodeXorExpression(literal, buildXorKey);
          transformed = transformed
            .split(singleQuoted)
            .join(decodedExpr)
            .split(doubleQuoted)
            .join(decodedExpr);
          didModify = true;
        }
      }

      return didModify ? { code: transformed, map: null } : null;
    },

    renderChunk(code, chunk) {
      if (!chunk.fileName.endsWith('.js')) return null;

      const result = minifySync(chunk.fileName, code, {
        module: true,
        compress: {
          dropDebugger: true,
        },
        mangle: true,
        codegen: {
          removeWhitespace: true,
        },
      });

      if (result.errors && result.errors.length > 0) {
        return null;
      }

      return { code: result.code, map: null };
    },

    closeBundle: {
      order: 'pre',
      handler() {
        const assetsDir = path.join(outDir, 'assets');
        if (!fs.existsSync(assetsDir)) return;

        const assetHashes: Record<string, string> = {};
        for (const entry of fs.readdirSync(assetsDir)) {
          if (!entry.endsWith('.js') && !entry.endsWith('.css')) continue;
          const filePath = path.join(assetsDir, entry);
          const stat = fs.statSync(filePath);
          if (!stat.isFile()) continue;
          const content = fs.readFileSync(filePath);
          const digest = crypto.createHash('sha256').update(content).digest('hex');
          assetHashes[`/assets/${entry}`] = digest;
        }

        const sortedEntries = Object.entries(assetHashes).sort(([a], [b]) =>
          a.localeCompare(b)
        );
        const canonicalPayload = sortedEntries
          .map(([assetPath, digest]) => `${assetPath}:${digest}`)
          .join('|');
        const rootDigest = crypto
          .createHash('sha256')
          .update(canonicalPayload)
          .digest('hex');

        const integrityManifest = {
          version: buildVersion,
          builtAt: new Date().toISOString(),
          algorithm: 'SHA-256',
          assetCount: sortedEntries.length,
          assets: Object.fromEntries(sortedEntries),
          rootDigest,
        };

        fs.writeFileSync(
          path.join(outDir, 'integrity-manifest.json'),
          JSON.stringify(integrityManifest, null, 2),
          'utf8'
        );

        const indexHtmlPath = path.join(outDir, 'index.html');
        if (fs.existsSync(indexHtmlPath)) {
          let html = fs.readFileSync(indexHtmlPath, 'utf8');
          const sealMetaTag = `<meta name="mx-integrity-seal" content="${rootDigest}:${buildVersion}" />`;
          if (html.includes('name="mx-integrity-seal"')) {
            html = html.replace(/<meta name="mx-integrity-seal"[^>]*>/, sealMetaTag);
          } else {
            html = html.replace('</head>', `  ${sealMetaTag}\n  </head>`);
          }
          fs.writeFileSync(indexHtmlPath, html, 'utf8');
        }
      },
    },
  };
}

export default defineConfig((): UserConfig => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      moxiangCodeShieldPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        integration: {
          closeBundleOrder: 'post',
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: '墨香阁 · 典雅网文与创作平台',
          short_name: '墨香阁',
          description:
            '生产级跨平台古风网文与创作平台，内置字趣墨香体全局字体引擎、动态断页阅读器、离线加密与文人雅集。',
          theme_color: '#9B2C2C',
          background_color: '#F8F5EC',
          display: 'standalone',
          orientation: 'portrait',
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
          globPatterns: [
            '**/*.{js,css,html,ico,png,svg,woff,woff2,ttf}',
            'integrity-manifest.json',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cdn-assets-cache',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 90,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'images-cache',
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
      }),
    ],
    build: {
      minify: 'oxc',
      cssMinify: 'lightningcss',
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
    },
    resolve: {
      alias: {
        '@': path.resolve(process.cwd(), '.'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
