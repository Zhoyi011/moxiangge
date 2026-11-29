/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Web Crypto API (AES-GCM 256-bit) and Obfuscated IndexedDB Vault

const DB_NAME = '_mx_vault_0x9f7a';
const STORE_NAME = '_mx_sec_store_e4';
const KEY_STORAGE_NAME = '_mx_sec_seed_k7';

let cachedCryptoKey: CryptoKey | null = null;

async function getOrCreateVaultKey(): Promise<CryptoKey> {
  if (cachedCryptoKey) return cachedCryptoKey;

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error(
      isInsecureHttpContext()
        ? '当前处于非安全 HTTP 上下文（非 HTTPS / localhost），浏览器已禁用 Web Crypto AES-GCM 加密库；请改用 HTTPS 或打包客户端。'
        : '当前运行环境不支持 Web Crypto AES-GCM 加密引擎。'
    );
  }

  let rawKey = localStorage.getItem(KEY_STORAGE_NAME);
  if (!rawKey) {
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    rawKey = Array.from(randomBytes).map(b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY_STORAGE_NAME, rawKey);
  }

  const keyBuffer = new Uint8Array(rawKey.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  cachedCryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBuffer,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );

  return cachedCryptoKey;
}

export async function encryptText(plaintext: string): Promise<{ iv: string; cipher: string }> {
  const key = await getOrCreateVaultKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encodedText = new TextEncoder().encode(plaintext);

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encodedText
  );

  return {
    iv: Array.from(iv).map(b => b.toString(16).padStart(2, '0')).join(''),
    cipher: Array.from(new Uint8Array(cipherBuffer)).map(b => b.toString(16).padStart(2, '0')).join('')
  };
}

export async function decryptText(ivHex: string, cipherHex: string): Promise<string> {
  const key = await getOrCreateVaultKey();
  const iv = new Uint8Array(ivHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  const cipherBuffer = new Uint8Array(cipherHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    cipherBuffer
  );

  return new TextDecoder().decode(decrypted);
}

// IndexedDB Helper
function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = (e: IDBVersionChangeEvent) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'storageKey' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface OfflineEncryptedChapter {
  storageKey: string; // obfuscated hash of bookId + chapterId
  bookId: string;
  chapterId: string;
  chapterIndex: number;
  title: string;
  ivHex: string;
  cipherHex: string;
  wordCount: number;
  downloadedAt: number;
}

function hashKey(bookId: string, chapterId: string): string {
  let hash = 0;
  const str = `${bookId}_::_${chapterId}`;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return `mx_sec_${Math.abs(hash).toString(16)}`;
}

export async function saveChapterOffline(
  bookId: string,
  chapterId: string,
  chapterIndex: number,
  title: string,
  content: string
): Promise<void> {
  const { iv, cipher } = await encryptText(content);
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);

  const record: OfflineEncryptedChapter = {
    storageKey: hashKey(bookId, chapterId),
    bookId,
    chapterId,
    chapterIndex,
    title,
    ivHex: iv,
    cipherHex: cipher,
    wordCount: content.length,
    downloadedAt: Date.now()
  };

  return new Promise((resolve, reject) => {
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getOfflineChapterContent(bookId: string, chapterId: string): Promise<string | null> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const key = hashKey(bookId, chapterId);

  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = async () => {
      const record = req.result as OfflineEncryptedChapter | undefined;
      if (!record) {
        resolve(null);
        return;
      }
      try {
        const plain = await decryptText(record.ivHex, record.cipherHex);
        resolve(plain);
      } catch (err) {
        reject(err);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function isChapterDownloaded(bookId: string, chapterId: string): Promise<boolean> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const key = hashKey(bookId, chapterId);

  return new Promise((resolve) => {
    const req = store.count(key);
    req.onsuccess = () => resolve((req.result || 0) > 0);
    req.onerror = () => resolve(false);
  });
}

export async function getDownloadedChaptersForBook(bookId: string): Promise<OfflineEncryptedChapter[]> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);

  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => {
      const all = (req.result as OfflineEncryptedChapter[]) || [];
      resolve(all.filter(c => c.bookId === bookId));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function removeDownloadedChapter(bookId: string, chapterId: string): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  const key = hashKey(bookId, chapterId);

  return new Promise((resolve, reject) => {
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function clearOfflineVault(): Promise<void> {
  const db = await openVaultDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  const store = tx.objectStore(STORE_NAME);
  return new Promise((resolve, reject) => {
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getVaultStorageUsage(): Promise<{ usedBytes: number; usedFormatted: string; count: number }> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);

    return new Promise((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as OfflineEncryptedChapter[]) || [];
        let totalBytes = 0;
        records.forEach(r => {
          totalBytes += (r.cipherHex?.length || 0) / 2 + 128;
        });
        const formatted = totalBytes > 1024 * 1024
          ? `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`
          : `${(totalBytes / 1024).toFixed(1)} KB`;
        resolve({ usedBytes: totalBytes, usedFormatted: formatted, count: records.length });
      };
      req.onerror = () => resolve({ usedBytes: 0, usedFormatted: '0 KB', count: 0 });
    });
  } catch {
    return { usedBytes: 0, usedFormatted: '0 KB', count: 0 };
  }
}

// ============================================================
// 1. Novel Text Anti-Theft Watermarking & Obfuscation
// ============================================================

const WATERMARK_ZERO_WIDTH_1 = '\u200B'; // Zero-width space
const WATERMARK_ZERO_WIDTH_2 = '\u200C'; // Zero-width non-joiner
const WATERMARK_ZERO_WIDTH_3 = '\u200D'; // Zero-width joiner
const WATERMARK_ZERO_WIDTH_4 = '\uFEFF'; // Zero-width no-break space

/**
 * Injects invisible zero-width cryptographic watermarks into novel text to
 * identify unauthorized scrapers and trace leaked content back to the session.
 */
export function injectStealthWatermark(text: string, traceId: string = 'moxiangge_sec'): string {
  if (!text || text.length < 10) return text;
  
  // Encode traceId into binary zero-width sequence
  let binary = '';
  for (let i = 0; i < traceId.length; i++) {
    binary += traceId.charCodeAt(i).toString(2).padStart(8, '0');
  }

  const markSeq = binary
    .split('')
    .map(b => (b === '1' ? WATERMARK_ZERO_WIDTH_1 : WATERMARK_ZERO_WIDTH_2))
    .join('');

  // Insert stealth watermark at natural punctuation marks
  const chunks = text.split(/(，|。|！|？|……|\n)/);
  if (chunks.length > 2) {
    chunks[1] = chunks[1] + markSeq + WATERMARK_ZERO_WIDTH_3;
    return chunks.join('');
  }
  return text + markSeq;
}

/**
 * Strips stealth watermarks if clean rendering is required for TTS / analysis
 */
export function sanitizeStealthWatermark(text: string): string {
  if (!text) return '';
  return text.replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
}

/**
 * Obfuscates chapter content before local storage to prevent plain string dump
 */
export function obfuscateNovelText(raw: string): string {
  if (!raw) return '';
  const watermarked = injectStealthWatermark(raw);
  const salt = 0x5a;
  const chars = [];
  for (let i = 0; i < watermarked.length; i++) {
    const code = watermarked.charCodeAt(i) ^ (salt + (i % 7));
    chars.push(String.fromCharCode(code));
  }
  return btoa(unescape(encodeURIComponent(chars.join(''))));
}

/**
 * Restores novel text from obfuscated buffer
 */
export function deobfuscateNovelText(scrambled: string): string {
  if (!scrambled) return '';
  try {
    const rawChars = decodeURIComponent(escape(atob(scrambled)));
    const salt = 0x5a;
    const restored = [];
    for (let i = 0; i < rawChars.length; i++) {
      const code = rawChars.charCodeAt(i) ^ (salt + (i % 7));
      restored.push(String.fromCharCode(code));
    }
    return restored.join('');
  } catch {
    return scrambled;
  }
}

// ============================================================
// 2. Dual-Mode Runtime Detection (Online URL vs PWA / APK / EXE)
// ============================================================

export interface AppRuntimeEnvironment {
  isOnline: boolean;
  isPWA: boolean;
  isPackagedNative: boolean; // APK or EXE
  containerType: 'web' | 'pwa' | 'apk' | 'exe';
  serverUrl: string;
  isEncryptedVaultReady: boolean;
}

export function isPackagedNativeShell(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    Capacitor?: unknown;
    cordova?: unknown;
    __TAURI__?: unknown;
    __TAURI_INTERNALS__?: unknown;
    process?: { versions?: { electron?: string } };
  };
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const { protocol, hostname } = window.location;
  return (
    'Capacitor' in win ||
    'cordova' in win ||
    '__TAURI__' in win ||
    '__TAURI_INTERNALS__' in win ||
    Boolean(win.process?.versions?.electron) ||
    ua.includes('electron') ||
    protocol === 'capacitor:' ||
    protocol === 'tauri:' ||
    protocol === 'app:' ||
    protocol === 'file:' ||
    hostname === 'tauri.localhost' ||
    hostname.endsWith('.tauri.localhost')
  );
}

export function isInsecureHttpContext(): boolean {
  if (typeof window === 'undefined') return false;
  if (isPackagedNativeShell()) return false;
  if (window.isSecureContext === false) return true;
  const { protocol, hostname } = window.location;
  const isLocalhost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.localhost');
  return protocol === 'http:' && !isLocalhost;
}

function resolveAppAssetUrl(assetPath: string): string {
  if (typeof window === 'undefined') return assetPath;
  if (window.location.protocol === 'file:' && assetPath.startsWith('/')) {
    return new URL(assetPath.replace(/^\//, './'), window.location.href).toString();
  }
  return assetPath;
}

export function detectAppRuntimeEnvironment(): AppRuntimeEnvironment {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  // PWA standalone check
  const isStandalone = typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );

  // Native container check (Capacitor / Cordova / Electron / Tauri)
  const win = typeof window !== 'undefined'
    ? (window as unknown as { Capacitor?: unknown; cordova?: unknown })
    : {};
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const protocol = typeof window !== 'undefined' ? window.location.protocol : '';
  const isCapacitor = 'Capacitor' in win || protocol === 'capacitor:';
  const isCordova = 'cordova' in win;
  const isPackagedNative = isPackagedNativeShell();

  let containerType: 'web' | 'pwa' | 'apk' | 'exe' = 'web';
  if (isPackagedNative) {
    if (ua.includes('android') || isCapacitor || isCordova) {
      containerType = 'apk';
    } else {
      containerType = 'exe';
    }
  } else if (isStandalone) {
    containerType = 'pwa';
  }

  return {
    isOnline,
    isPWA: isStandalone,
    isPackagedNative,
    containerType,
    serverUrl: 'https://moxiangge.ai.studio/',
    isEncryptedVaultReady: typeof crypto !== 'undefined' && !!crypto.subtle && !isInsecureHttpContext(),
  };
}

// ============================================================
// 3. Offline Cache Bundling for Zero-Network Startup (PWA / APK / EXE)
// ============================================================

const CACHE_NAME_OFFLINE_BUNDLE = 'moxiangge-offline-app-v1';

export async function cacheEntireAppForOffline(): Promise<{
  success: boolean;
  cachedCount: number;
  message: string;
}> {
  if (isInsecureHttpContext()) {
    return {
      success: false,
      cachedCount: 0,
      message: '当前处于非安全 HTTP 上下文（非 HTTPS / localhost），浏览器已禁用 CacheStorage；请改用 HTTPS 或打包客户端。',
    };
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return {
      success: isPackagedNativeShell(),
      cachedCount: 0,
      message: isPackagedNativeShell()
        ? '当前运行于本地打包客户端（APK / 桌面壳），整站核心资源已内置于安装包中，可直接脱机运行。'
        : '当前载具环境不支持 CacheStorage',
    };
  }

  try {
    const cache = await caches.open(CACHE_NAME_OFFLINE_BUNDLE);
    
    // Core critical assets for standalone offline boot
    const criticalUrls = [
      '/',
      '/index.html',
      '/icon.svg',
      '/manifest.webmanifest',
      '/integrity-manifest.json',
      '/apple-touch-icon.png',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/pwa-maskable-512x512.png',
      'https://cdn.jsdelivr.net/npm/lxgw-wenkai-screen-webfont@1.1.0/style.css',
      'https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@300;400;500;600;700;900&family=Zhi+Mang+Xing&family=Long+Cang&display=swap'
    ];

    let cachedCount = 0;
    for (const url of criticalUrls) {
      try {
        await cache.add(url);
        cachedCount++;
      } catch {
        // Continue for optional external assets
      }
    }

    // Also cache scripts and links currently on the page
    const resources = Array.from(document.querySelectorAll('script[src], link[rel="stylesheet"]'))
      .map(el => el.getAttribute('src') || el.getAttribute('href'))
      .filter((u): u is string => !!u && !u.startsWith('data:'));

    for (const resUrl of resources) {
      try {
        await cache.add(resUrl);
        cachedCount++;
      } catch {}
    }

    localStorage.setItem('moxiang_offline_bundle_cached', 'true');
    localStorage.setItem('moxiang_offline_bundle_time', String(Date.now()));

    return {
      success: true,
      cachedCount,
      message: `整站核心资源已成功固化到本地 (${cachedCount} 项静态资源就绪，可完全脱机离线启动)`
    };
  } catch (err) {
    return {
      success: false,
      cachedCount: 0,
      message: `离线资源固化失败: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

// ============================================================
// 4. UI Resolution & Viewport Scaling Engine
// ============================================================

export type UiResolutionScale = 85 | 90 | 95 | 100 | 105 | 110 | 120;

export function applyUiScale(scalePercent: number): void {
  if (typeof document === 'undefined') return;
  const factor = scalePercent / 100;
  
  // Set CSS custom property for responsive scaling
  document.documentElement.style.setProperty('--app-ui-scale', String(factor));
  
  // Apply proportional base font size
  const basePx = 16 * factor;
  document.documentElement.style.fontSize = `${basePx}px`;
  localStorage.setItem('moxiang_ui_scale', String(scalePercent));
}

export function getSavedUiScale(): number {
  if (typeof localStorage === 'undefined') return 100;
  const saved = localStorage.getItem('moxiang_ui_scale');
  if (saved) {
    const val = parseInt(saved, 10);
    if (!isNaN(val) && val >= 80 && val <= 130) {
      return val;
    }
  }
  return 100;
}

// ============================================================
// 5. Lightweight Code & Runtime Integrity Guard
// ============================================================

const CORE_RUNTIME_BASELINE = {
  hasOwnProperty: Object.prototype.hasOwnProperty,
  toString: Object.prototype.toString,
  valueOf: Object.prototype.valueOf,
  isPrototypeOf: Object.prototype.isPrototypeOf,
  propertyIsEnumerable: Object.prototype.propertyIsEnumerable,
  subtleDigest:
    typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle.digest : null,
};

let runtimeGuardInitialized = false;

export function isCoreRuntimeIntact(): boolean {
  try {
    if (Object.getPrototypeOf({}) !== Object.prototype) return false;
    if (
      Object.prototype.hasOwnProperty !== CORE_RUNTIME_BASELINE.hasOwnProperty ||
      Object.prototype.toString !== CORE_RUNTIME_BASELINE.toString ||
      Object.prototype.valueOf !== CORE_RUNTIME_BASELINE.valueOf ||
      Object.prototype.isPrototypeOf !== CORE_RUNTIME_BASELINE.isPrototypeOf ||
      Object.prototype.propertyIsEnumerable !== CORE_RUNTIME_BASELINE.propertyIsEnumerable
    ) {
      return false;
    }
    if (
      CORE_RUNTIME_BASELINE.subtleDigest &&
      typeof crypto !== 'undefined' &&
      crypto.subtle &&
      crypto.subtle.digest !== CORE_RUNTIME_BASELINE.subtleDigest
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function protectAppRuntime(): void {
  if (typeof window === 'undefined' || runtimeGuardInitialized) return;
  runtimeGuardInitialized = true;

  // Prevent drag-drop of code/novel assets
  window.addEventListener('dragover', (e) => e.preventDefault(), false);
  window.addEventListener('drop', (e) => e.preventDefault(), false);

  // NOTE: Intentionally avoid Object.freeze(Object.prototype) because freezing Object.prototype
  // makes built-in methods non-writable in strict mode and breaks browser extensions / WebView scripts.
  // Core prototype & WebCrypto integrity is instead verified non-destructively via isCoreRuntimeIntact().
}

// ============================================================
// 6. Runtime Offline Cache Integrity Verification (SHA-256)
// ============================================================

interface BuildIntegrityManifest {
  version: string;
  builtAt: string;
  algorithm: string;
  assetCount: number;
  assets: Record<string, string>;
  rootDigest: string;
}

export interface OfflineIntegrityReport {
  status: 'verified' | 'partial' | 'incomplete' | 'tampered' | 'dev-bypass';
  verified: boolean;
  isOffline: boolean;
  mode: 'production' | 'development';
  expectedRootDigest: string | null;
  computedRootDigest: string | null;
  buildVersion: string | null;
  totalAssets: number;
  verifiedAssets: number;
  cachedAssets: number;
  mismatchedAssets: string[];
  missingOfflineAssets: string[];
  untrustedScripts: string[];
  prototypeIntact: boolean;
  checkedAt: number;
  message: string;
}

const TRUSTED_SCRIPT_ORIGINS = [
  'https://cdn.jsdelivr.net',
  'https://fonts.googleapis.com',
  'https://apis.google.com',
  'https://www.gstatic.com',
];

async function sha256HexFromBuffer(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256HexFromText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function repairOfflineCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('workbox-') || k.startsWith('moxiangge-offline-app'))
        .map((k) => caches.delete(k))
    );
    localStorage.removeItem('moxiang_offline_bundle_cached');
    localStorage.removeItem('moxiang_offline_bundle_time');
  } catch {}
}

export async function verifyOfflineCacheIntegrity(options?: {
  repairOnMismatch?: boolean;
  silent?: boolean;
}): Promise<OfflineIntegrityReport> {
  const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
  const checkedAt = Date.now();
  const prototypeIntact = isCoreRuntimeIntact();

  // Scan loaded DOM <script src> for unexpected external injections
  const untrustedScripts: string[] = [];
  if (typeof document !== 'undefined') {
    const pageOrigin = window.location.origin;
    const scripts = Array.from(document.querySelectorAll('script[src]'));
    for (const s of scripts) {
      const src = s.getAttribute('src');
      if (!src || src.startsWith('/') || src.startsWith('./') || src.startsWith('blob:')) continue;
      const isTrusted =
        (pageOrigin && pageOrigin !== 'null' && src.startsWith(pageOrigin)) ||
        src.startsWith('capacitor://') ||
        src.startsWith('tauri://') ||
        src.startsWith('app://') ||
        src.startsWith('https://tauri.localhost') ||
        src.startsWith('http://tauri.localhost') ||
        TRUSTED_SCRIPT_ORIGINS.some((origin) => src.startsWith(origin));
      if (!isTrusted) {
        untrustedScripts.push(src);
      }
    }
  }

  // Check if running inside secure context with Web Crypto subtle available
  const insecureHttp = isInsecureHttpContext();
  if (typeof crypto === 'undefined' || !crypto.subtle || insecureHttp) {
    return {
      status: 'incomplete',
      verified: false,
      isOffline,
      mode: import.meta.env.DEV ? 'development' : 'production',
      expectedRootDigest: null,
      computedRootDigest: null,
      buildVersion: null,
      totalAssets: 0,
      verifiedAssets: 0,
      cachedAssets: 0,
      mismatchedAssets: [],
      missingOfflineAssets: [],
      untrustedScripts,
      prototypeIntact,
      checkedAt,
      message: insecureHttp
        ? '当前处于非安全 HTTP 上下文（非 HTTPS / localhost），浏览器已禁用 Web Crypto 与离线完整性校验；请改用 HTTPS、localhost 或打包客户端访问。'
        : '当前环境不支持 Web Crypto SHA-256 摘要校验引擎',
    };
  }

  const sealMeta =
    typeof document !== 'undefined'
      ? document.querySelector('meta[name="mx-integrity-seal"]')?.getAttribute('content')
      : null;

  // Development preview mode does not bundle dist/integrity-manifest.json
  if (import.meta.env.DEV && !sealMeta) {
    const report: OfflineIntegrityReport = {
      status: untrustedScripts.length > 0 || !prototypeIntact ? 'tampered' : 'dev-bypass',
      verified: untrustedScripts.length === 0 && prototypeIntact,
      isOffline,
      mode: 'development',
      expectedRootDigest: null,
      computedRootDigest: null,
      buildVersion: 'dev-preview',
      totalAssets: 0,
      verifiedAssets: 0,
      cachedAssets: 0,
      mismatchedAssets: [],
      missingOfflineAssets: [],
      untrustedScripts,
      prototypeIntact,
      checkedAt,
      message:
        untrustedScripts.length > 0 || !prototypeIntact
          ? '检测到未授权脚本或运行时原型异常，建议刷新核验！'
          : '开发实时编译环境运行时完整性正常（生产离线包自动启用 SHA-256 全量封签校验）',
    };
    return report;
  }

  if (!sealMeta) {
    const report: OfflineIntegrityReport = {
      status: 'tampered',
      verified: false,
      isOffline,
      mode: 'production',
      expectedRootDigest: null,
      computedRootDigest: null,
      buildVersion: null,
      totalAssets: 0,
      verifiedAssets: 0,
      cachedAssets: 0,
      mismatchedAssets: ['index.html'],
      missingOfflineAssets: [],
      untrustedScripts,
      prototypeIntact,
      checkedAt,
      message: '离线应用入口页面缺失构建完整性密封签章，可能已遭修改',
    };
    if (!options?.silent && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moxiang_integrity_alert', { detail: report }));
    }
    return report;
  }

  const [expectedSealDigest, sealVersion] = sealMeta.split(':');
  const isBundledShell = isPackagedNativeShell();
  const hasCachesApi = typeof window !== 'undefined' && 'caches' in window && !isBundledShell;

  // Load integrity-manifest.json:
  // - Bundled native shells (Capacitor / Tauri / Electron) always read local package assets
  // - Online Web/PWA fetches fresh manifest (no-store) first to match fresh index.html and avoid stale SW cache skew
  // - Offline Web/PWA falls back to CacheStorage
  let manifest: BuildIntegrityManifest | null = null;
  try {
    let manifestResp: Response | undefined;
    const manifestUrl = resolveAppAssetUrl('/integrity-manifest.json');
    if (isBundledShell || !isOffline) {
      try {
        manifestResp = await fetch(manifestUrl, { cache: 'no-store' });
      } catch {
        manifestResp = undefined;
      }
    }
    if ((!manifestResp || !manifestResp.ok) && hasCachesApi) {
      try {
        manifestResp = await caches.match('/integrity-manifest.json', { ignoreSearch: true });
      } catch {
        manifestResp = undefined;
      }
    }
    if (manifestResp && manifestResp.ok) {
      manifest = (await manifestResp.json()) as BuildIntegrityManifest;
    }
  } catch {
    manifest = null;
  }

  if (!manifest || !manifest.assets || !manifest.rootDigest) {
    const report: OfflineIntegrityReport = {
      status: 'incomplete',
      verified: false,
      isOffline,
      mode: 'production',
      expectedRootDigest: expectedSealDigest || null,
      computedRootDigest: null,
      buildVersion: sealVersion || null,
      totalAssets: 0,
      verifiedAssets: 0,
      cachedAssets: 0,
      mismatchedAssets: [],
      missingOfflineAssets: ['/integrity-manifest.json'],
      untrustedScripts,
      prototypeIntact,
      checkedAt,
      message: isOffline
        ? '离线缓存缺少完整性校验清单 (/integrity-manifest.json)，请在联网后重新固化离线资源'
        : '暂未读取到静态资源校验清单，请刷新后重试',
    };
    return report;
  }

  // Recompute root digest of manifest entries
  const sortedEntries = Object.entries(manifest.assets).sort(([a], [b]) => a.localeCompare(b));
  const canonicalPayload = sortedEntries
    .map(([assetPath, digest]) => `${assetPath}:${digest}`)
    .join('|');
  const computedRootDigest = await sha256HexFromText(canonicalPayload);

  // Distinguish deployment version skew (self-consistent newer/older manifest vs current tab index.html)
  // from real tampering so rolling deployments do not trigger false alarms or wipe caches.
  if (
    computedRootDigest === manifest.rootDigest &&
    sealVersion &&
    manifest.version &&
    manifest.version !== sealVersion
  ) {
    const skewReport: OfflineIntegrityReport = {
      status: 'incomplete',
      verified: false,
      isOffline,
      mode: 'production',
      expectedRootDigest: expectedSealDigest || manifest.rootDigest,
      computedRootDigest,
      buildVersion: manifest.version,
      totalAssets: sortedEntries.length,
      verifiedAssets: 0,
      cachedAssets: 0,
      mismatchedAssets: [],
      missingOfflineAssets: [],
      untrustedScripts,
      prototypeIntact,
      checkedAt,
      message: `检测到新版本资源清单 (${manifest.version}) 与当前页签 (${sealVersion}) 版本不同，请刷新页面同步最新版本。`,
    };
    try {
      sessionStorage.setItem('mx_last_integrity_report', JSON.stringify(skewReport));
    } catch {}
    return skewReport;
  }

  const mismatchedAssets: string[] = [];
  const missingOfflineAssets: string[] = [];
  let verifiedAssets = 0;
  let cachedAssets = 0;

  if (computedRootDigest !== manifest.rootDigest || computedRootDigest !== expectedSealDigest) {
    mismatchedAssets.push('/integrity-manifest.json');
  }

  // Verify each JS/CSS chunk against CacheStorage first (Web/PWA), then local/network asset
  for (const [assetPath, expectedHash] of sortedEntries) {
    try {
      let cachedResp: Response | undefined;
      if (hasCachesApi) {
        try {
          cachedResp = await caches.match(assetPath, { ignoreSearch: true });
        } catch {
          cachedResp = undefined;
        }
      }

      if (cachedResp && cachedResp.ok) {
        cachedAssets++;
        const buf = await cachedResp.arrayBuffer();
        const actualHash = await sha256HexFromBuffer(buf);
        if (actualHash === expectedHash) {
          verifiedAssets++;
        } else {
          mismatchedAssets.push(assetPath);
        }
      } else if (!isOffline || isBundledShell) {
        const netResp = await fetch(resolveAppAssetUrl(assetPath), { cache: 'force-cache' });
        if (netResp.ok) {
          if (isBundledShell) cachedAssets++;
          const buf = await netResp.arrayBuffer();
          const actualHash = await sha256HexFromBuffer(buf);
          if (actualHash === expectedHash) {
            verifiedAssets++;
          } else {
            mismatchedAssets.push(assetPath);
          }
        }
      } else {
        missingOfflineAssets.push(assetPath);
      }
    } catch {
      if (isOffline && !isBundledShell) {
        missingOfflineAssets.push(assetPath);
      }
    }
  }

  const totalAssets = sortedEntries.length;
  const isTampered =
    mismatchedAssets.length > 0 || untrustedScripts.length > 0 || !prototypeIntact;

  let status: OfflineIntegrityReport['status'] = 'verified';
  let message = `已通过全量 SHA-256 完整性校验 (${verifiedAssets}/${totalAssets} 项核心包无篡改 · 缓存固化 ${cachedAssets}/${totalAssets})`;

  if (isTampered) {
    status = 'tampered';
    message = `安全警报：检测到离线缓存或运行时存在异常改动 (${mismatchedAssets.concat(untrustedScripts).join(', ') || '原型链异常'})！`;
    if (options?.repairOnMismatch) {
      await repairOfflineCache();
      message += ' 已自动清除受损缓存，请在联网后重新刷新固化。';
    }
  } else if (isOffline && missingOfflineAssets.length > 0) {
    status = 'incomplete';
    message = `当前处于离线模式，尚有 ${missingOfflineAssets.length} 项核心文件未完成本地缓存，建议联网后点击「一键固化整站离线资源」。`;
  } else if (!isOffline && !isBundledShell && cachedAssets < totalAssets) {
    status = 'partial';
    message = `在线资源 SHA-256 校验通过 (${verifiedAssets}/${totalAssets})，本地离线 CacheStorage 缓存 ${cachedAssets}/${totalAssets} 项。`;
  }

  const report: OfflineIntegrityReport = {
    status,
    verified: status === 'verified' || status === 'partial',
    isOffline,
    mode: 'production',
    expectedRootDigest: expectedSealDigest || manifest.rootDigest,
    computedRootDigest,
    buildVersion: manifest.version || sealVersion || null,
    totalAssets,
    verifiedAssets,
    cachedAssets,
    mismatchedAssets,
    missingOfflineAssets,
    untrustedScripts,
    prototypeIntact,
    checkedAt,
    message,
  };

  try {
    sessionStorage.setItem('mx_last_integrity_report', JSON.stringify(report));
  } catch {}

  if (!options?.silent && isTampered && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('moxiang_integrity_alert', { detail: report }));
  }

  return report;
}
