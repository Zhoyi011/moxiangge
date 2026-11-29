/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { handleCors } from './api/_lib/cors';
import {
  handleAiAnnouncement,
  handleAiConcierge,
  handleAiPolish,
} from './api/_lib/aiService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use('/api', (req, res, next) => {
  if (handleCors(req, res)) return;
  next();
});

app.use(express.json({ limit: '10mb' }));

// ---------------- API ROUTES ----------------

/**
 * 1. AI Author Polish & Assistant
 */
app.post('/api/ai/polish', async (req, res) => {
  const result = await handleAiPolish(req.body);
  return res.status(result.status).json(result.body);
});

/**
 * 2. AI Announcement Generator
 */
app.post('/api/ai/announcement', async (req, res) => {
  const result = await handleAiAnnouncement(req.body);
  return res.status(result.status).json(result.body);
});

/**
 * 3. AI Concierge / Assistant Chat
 */
app.post('/api/ai/concierge', async (req, res) => {
  const result = await handleAiConcierge(req.body);
  return res.status(result.status).json(result.body);
});

// ---------------- VITE SERVER & STATIC SERVE ----------------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    // Dev: Mount Vite middlewares and share httpServer on port 3000 when HMR is enabled
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: hmrDisabled
        ? [
            {
              name: 'disable-vite-client-ws',
              enforce: 'post',
              transform(code, id) {
                const cleanId = id.split('?')[0].replace(/\\/g, '/');
                if (
                  cleanId.endsWith('/vite/dist/client/client.mjs') &&
                  code.includes('transport.connect(createHMRHandler(handleMessage))')
                ) {
                  return code
                    .replace('const hmrPort = 24678;', 'const hmrPort = null;')
                    .replace(
                      'transport.connect(createHMRHandler(handleMessage));',
                      '/* HMR WebSocket disabled via DISABLE_HMR=true */'
                    )
                    .replace(
                      'throw new SendBeforeConnectError("send was called before connect");',
                      'return;'
                    );
                }
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Prod: Serve built assets with anti-cache-skew headers matching vercel.json
    const distDir = path.resolve(__dirname, 'dist');
    const noCachePattern = /^\/(index\.html|integrity-manifest\.json|sw\.js|workbox-.*\.js|manifest\.webmanifest)$/;
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const relPath = '/' + path.relative(distDir, filePath).replace(/\\/g, '/');
          if (noCachePattern.test(relPath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
          } else if (relPath.startsWith('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[墨香阁] Full-Stack Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
