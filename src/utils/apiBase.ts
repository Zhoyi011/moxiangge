/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const DEFAULT_REMOTE_API_BASE = 'https://moxiangge.ai.studio';

const PACKAGED_PROTOCOLS = new Set(['file:', 'capacitor:', 'tauri:', 'app:']);

export type ApiBaseSource = 'configured' | 'same-origin' | 'default-fallback';

export interface ApiBaseStatus {
  source: ApiBaseSource;
  baseUrl: string;
  isPackaged: boolean;
  isFallbackDefault: boolean;
  warningMessage: string | null;
}

function normalizeBaseUrl(rawBase: string | undefined): string {
  const trimmed = (rawBase || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '/') return '';
  return trimmed;
}

export function isPackagedApiRuntime(): boolean {
  if (typeof window === 'undefined') return false;

  const win = window as unknown as {
    Capacitor?: unknown;
    cordova?: unknown;
    __TAURI__?: unknown;
    __TAURI_INTERNALS__?: unknown;
    process?: { versions?: { electron?: string } };
  };

  if (
    'Capacitor' in win ||
    'cordova' in win ||
    '__TAURI__' in win ||
    '__TAURI_INTERNALS__' in win ||
    Boolean(win.process?.versions?.electron)
  ) {
    return true;
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  if (ua.includes('electron')) {
    return true;
  }

  const { protocol, hostname } = window.location;
  if (PACKAGED_PROTOCOLS.has(protocol)) {
    return true;
  }

  if (hostname === 'tauri.localhost' || hostname.endsWith('.tauri.localhost')) {
    return true;
  }

  return false;
}

export function getConfiguredApiBase(): string {
  return normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);
}

/**
 * Inspects current backend base URL resolution and warns if packaged builds rely on preview fallback.
 */
export function getApiBaseStatus(): ApiBaseStatus {
  const configuredBase = getConfiguredApiBase();
  const isPackaged = isPackagedApiRuntime();

  if (configuredBase) {
    return {
      source: 'configured',
      baseUrl: configuredBase,
      isPackaged,
      isFallbackDefault: false,
      warningMessage: null,
    };
  }

  if (isPackaged) {
    return {
      source: 'default-fallback',
      baseUrl: DEFAULT_REMOTE_API_BASE,
      isPackaged: true,
      isFallbackDefault: true,
      warningMessage:
        '当前安装包未在构建时注入 VITE_API_BASE_URL，默认使用正式域名后端 (https://moxiangge.ai.studio)；若需切换自建后端请在构建环境配置 VITE_API_BASE_URL。',
    };
  }

  return {
    source: 'same-origin',
    baseUrl: '',
    isPackaged: false,
    isFallbackDefault: false,
    warningMessage: null,
  };
}

/**
 * Resolves backend API URLs cleanly across Web, PWA, Vercel,
 * Capacitor APK, and Electron/Tauri (Windows EXE & Linux) builds.
 */
export function resolveApiUrl(endpointPath: string): string {
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const status = getApiBaseStatus();

  if (status.baseUrl) {
    return `${status.baseUrl}${normalizedPath}`;
  }

  return normalizedPath;
}

/**
 * Extracts readable error text from API responses or network failures,
 * adding clear guidance when VITE_API_BASE_URL is missing on packaged clients.
 */
export async function parseApiErrorMessage(res: Response, fallbackText: string): Promise<string> {
  let serverMessage = '';
  try {
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await res.json()) as { error?: unknown; message?: unknown };
      if (typeof payload.error === 'string' && payload.error.trim()) {
        serverMessage = payload.error.trim();
      } else if (typeof payload.message === 'string' && payload.message.trim()) {
        serverMessage = payload.message.trim();
      }
    }
  } catch {
    // Ignore non-JSON error body
  }

  const baseMsg = serverMessage || `${fallbackText} (HTTP ${res.status})`;
  const apiStatus = getApiBaseStatus();
  if (apiStatus.isFallbackDefault && (res.status === 404 || res.status >= 500)) {
    return `${baseMsg}。当前客户端使用默认后端 (${DEFAULT_REMOTE_API_BASE})，请确认该服务已公开部署或检查 VITE_API_BASE_URL 配置。`;
  }
  return baseMsg;
}

export function formatApiNetworkError(err: unknown, fallbackText: string): string {
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const apiStatus = getApiBaseStatus();
  const isNetworkLike =
    rawMessage === 'Failed to fetch' ||
    rawMessage.includes('NetworkError') ||
    rawMessage.includes('Load failed') ||
    rawMessage.includes('fetch');

  if (isNetworkLike && apiStatus.isFallbackDefault) {
    return `无法连接默认后端服务 (${DEFAULT_REMOTE_API_BASE})：请检查网络连接、服务公开访问状态或确认 VITE_API_BASE_URL 配置。`;
  }
  if (isNetworkLike) {
    return `${fallbackText}：网络连接受限或后端暂未响应，请稍后重试。`;
  }
  return rawMessage || fallbackText;
}
