/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IncomingMessage, ServerResponse } from 'http';

export interface CorsCapableRequest extends IncomingMessage {
  method?: string;
  headers: IncomingMessage['headers'];
}

export interface CorsCapableResponse extends ServerResponse {
  status?: (code: number) => CorsCapableResponse;
  json?: (data: unknown) => void;
  send?: (body: unknown) => void;
}

const STATIC_ALLOWED_ORIGINS = new Set<string>([
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'capacitor://localhost',
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
  'https://moxiangge.ai.studio',
  'https://ais-pre-4qncdg4joxv2nkyhz53pyi-1001959589862.asia-southeast1.run.app',
  'https://ais-dev-4qncdg4joxv2nkyhz53pyi-1001959589862.asia-southeast1.run.app',
]);

const VERCEL_ORIGIN_RE = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i;
const CLOUD_RUN_ORIGIN_RE = /^https:\/\/ais-(?:dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i;
const LOCALHOST_PORT_RE = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;
const TAURI_SUBDOMAIN_RE = /^https?:\/\/(?:[a-z0-9-]+\.)?tauri\.localhost(?::\d{1,5})?$/i;
const CUSTOM_APP_SCHEME_RE = /^(?:capacitor|tauri|app):\/\/[a-z0-9.-]+$/i;

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null') return null;

  // Handle custom non-HTTP schemes cleanly
  if (
    trimmed.startsWith('capacitor://') ||
    trimmed.startsWith('tauri://') ||
    trimmed.startsWith('app://')
  ) {
    return trimmed.replace(/\/+$/, '').toLowerCase();
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface EnvCorsRules {
  exactOrigins: Set<string>;
  wildcardPatterns: RegExp[];
}

function parseEnvOriginRules(): EnvCorsRules {
  const exactOrigins = new Set<string>();
  const wildcardPatterns: RegExp[] = [];

  const envCandidates = [
    process.env.ALLOWED_CORS_ORIGINS,
    process.env.CORS_ALLOWED_ORIGINS,
    process.env.APP_URL,
    process.env.VITE_API_BASE_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '',
  ];

  for (const rawEntry of envCandidates) {
    if (!rawEntry) continue;
    for (const rawPart of rawEntry.split(',')) {
      const part = rawPart.trim().replace(/\/+$/, '');
      if (!part || part === '*') continue;

      // Support wildcard domain entries like "*.example.com" or "https://*.example.com"
      const wildcardMatch = part.match(/^(https?:\/\/)?\*\.([a-z0-9.-]+(?::\d{1,5})?)$/i);
      if (wildcardMatch) {
        const schemePrefix = wildcardMatch[1]
          ? escapeRegexLiteral(wildcardMatch[1].toLowerCase())
          : 'https?:\\/\\/';
        const domainSuffix = escapeRegexLiteral(wildcardMatch[2].toLowerCase());
        wildcardPatterns.push(new RegExp(`^${schemePrefix}(?:[a-z0-9-]+\\.)+${domainSuffix}$`, 'i'));
        continue;
      }

      // Support full origin URL or custom scheme
      const normalized = normalizeOrigin(part);
      if (normalized) {
        exactOrigins.add(normalized);
        continue;
      }

      // Support bare hostnames in ALLOWED_CORS_ORIGINS (e.g. "read.example.com")
      if (/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(part)) {
        exactOrigins.add(`https://${part.toLowerCase()}`);
        exactOrigins.add(`http://${part.toLowerCase()}`);
      }
    }
  }

  return { exactOrigins, wildcardPatterns };
}

function matchesRequestHost(normalizedOrigin: string, req?: CorsCapableRequest): boolean {
  if (!req) return false;
  const hostHeader =
    (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
    (typeof req.headers.host === 'string' && req.headers.host) ||
    '';
  const cleanHost = hostHeader.split(',')[0]?.trim().toLowerCase();
  if (!cleanHost) return false;
  return (
    normalizedOrigin === `https://${cleanHost}` || normalizedOrigin === `http://${cleanHost}`
  );
}

export function isAllowedOrigin(
  originHeader: string | undefined,
  req?: CorsCapableRequest
): boolean {
  const normalized = normalizeOrigin(originHeader);
  if (!normalized) return false;

  if (STATIC_ALLOWED_ORIGINS.has(normalized)) return true;
  if (VERCEL_ORIGIN_RE.test(normalized)) return true;
  if (CLOUD_RUN_ORIGIN_RE.test(normalized)) return true;
  if (LOCALHOST_PORT_RE.test(normalized)) return true;
  if (TAURI_SUBDOMAIN_RE.test(normalized)) return true;
  if (CUSTOM_APP_SCHEME_RE.test(normalized) || normalized === 'app://.') return true;
  if (matchesRequestHost(normalized, req)) return true;

  const { exactOrigins, wildcardPatterns } = parseEnvOriginRules();
  if (exactOrigins.has(normalized)) return true;
  return wildcardPatterns.some((pattern) => pattern.test(normalized));
}

/**
 * Applies CORS headers and handles OPTIONS preflight requests.
 * Returns true if the request has already been terminated (e.g. OPTIONS preflight or rejected origin).
 */
export function handleCors(req: CorsCapableRequest, res: CorsCapableResponse): boolean {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const normalizedOrigin = normalizeOrigin(originHeader);
  const originAllowed = originHeader ? isAllowedOrigin(originHeader, req) : true;

  res.setHeader('Vary', 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers');

  if (originHeader && originAllowed && normalizedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', originHeader);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Requested-With, Accept'
    );
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  if (req.method === 'OPTIONS') {
    if (!originAllowed) {
      res.statusCode = 403;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: '跨域预检未获授权 (Origin not allowed)' }));
      return true;
    }

    res.statusCode = 204;
    res.end();
    return true;
  }

  if (originHeader && !originAllowed) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: '请求来源域名不在 CORS 允许白名单内' }));
    return true;
  }

  return false;
}
