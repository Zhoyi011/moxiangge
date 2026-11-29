/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ImageModerationStatus =
  | 'checked'
  | 'flagged'
  | 'skipped_offline'
  | 'skipped_timeout'
  | 'skipped_error';

export interface ImageSafetyResult {
  isSafe: boolean;
  isNSFW: boolean;
  status: ImageModerationStatus;
  skipped: boolean;
  confidence: number;
  topCategory: 'Drawing' | 'Hentai' | 'Neutral' | 'Porn' | 'Sexy' | 'Unknown';
  details: { className: string; probability: number }[];
  reason?: string;
  notice?: string;
}

interface NSFWJSPrediction {
  className: string;
  probability: number;
}

interface NSFWJSModel {
  classify: (img: HTMLImageElement) => Promise<NSFWJSPrediction[]>;
}

interface NSFWJSGlobal {
  load: (modelOrUrl?: string) => Promise<NSFWJSModel>;
}

const NSFWJS_CDN_URL =
  'https://cdn.jsdelivr.net/npm/nsfwjs@4.4.0/dist/browser/nsfwjs.min.js';

let cdnScriptPromise: Promise<NSFWJSGlobal> | null = null;
let nsfwModelPromise: Promise<NSFWJSModel> | null = null;

/**
 * Dynamically loads the nsfwjs browser bundle from CDN at runtime
 * so large TensorFlow/ML model weights are never bundled into the production build.
 */
function loadNSFWJSFromCDN(): Promise<NSFWJSGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('NSFWJS requires a browser environment'));
  }

  const win = window as unknown as { nsfwjs?: NSFWJSGlobal };
  if (win.nsfwjs && typeof win.nsfwjs.load === 'function') {
    return Promise.resolve(win.nsfwjs);
  }

  if (!cdnScriptPromise) {
    cdnScriptPromise = new Promise<NSFWJSGlobal>((resolve, reject) => {
      const existing = document.querySelector(
        `script[src="${NSFWJS_CDN_URL}"]`
      ) as HTMLScriptElement | null;

      if (existing) {
        existing.addEventListener('load', () => {
          if (win.nsfwjs) resolve(win.nsfwjs);
          else reject(new Error('NSFWJS global unavailable after script load'));
        });
        existing.addEventListener('error', () =>
          reject(new Error('Failed to load NSFWJS from CDN'))
        );
        return;
      }

      const script = document.createElement('script');
      script.src = NSFWJS_CDN_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => {
        if (win.nsfwjs && typeof win.nsfwjs.load === 'function') {
          resolve(win.nsfwjs);
        } else {
          cdnScriptPromise = null;
          reject(new Error('NSFWJS global unavailable after load'));
        }
      };
      script.onerror = () => {
        cdnScriptPromise = null;
        reject(new Error('Failed to load NSFWJS runtime from CDN'));
      };
      document.head.appendChild(script);
    });
  }

  return cdnScriptPromise;
}

/**
 * Lazy loads the NSFWJS model with singleton caching
 */
export async function getNSFWModel(): Promise<NSFWJSModel> {
  if (!nsfwModelPromise) {
    nsfwModelPromise = (async () => {
      try {
        const nsfwjsLib = await loadNSFWJSFromCDN();
        return await nsfwjsLib.load();
      } catch (err) {
        // Allow retry on subsequent calls (e.g. after regaining connectivity)
        nsfwModelPromise = null;
        throw err;
      }
    })();
  }
  return nsfwModelPromise;
}

/**
 * Creates an HTMLImageElement from a File or Data URL
 */
function createImageElement(source: File | Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    if (typeof source === 'string') {
      img.src = source;
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('画卷载入失败，请确认图像格式有效'));
    } else {
      const url = URL.createObjectURL(source);
      img.src = url;
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('画卷载入失败，请确认图像格式有效'));
      };
    }
  });
}

/**
 * Inspects an image using nsfwjs (loaded via external CDN at runtime) and returns safety status.
 * Filters out Porn, Hentai, or excessive Sexy content.
 */
export async function inspectImageSafety(
  source: File | Blob | string | HTMLImageElement,
  timeoutMs: number = 12000
): Promise<ImageSafetyResult> {
  // Fast-fail cleanly with notice when offline and model isn't already loaded in memory
  if (typeof navigator !== 'undefined' && !navigator.onLine && !nsfwModelPromise) {
    return {
      isSafe: true,
      isNSFW: false,
      status: 'skipped_offline',
      skipped: true,
      confidence: 0,
      topCategory: 'Unknown',
      details: [],
      notice: '当前处于离线模式，鉴图模型暂未就绪，已跳过自动画卷审查（请确认上传图像清雅合规）。',
    };
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const checkPromise = (async (): Promise<ImageSafetyResult> => {
      let imgElement: HTMLImageElement;
      if (source instanceof HTMLImageElement) {
        imgElement = source;
      } else {
        imgElement = await createImageElement(source);
      }

      const model = await getNSFWModel();
      const predictions = await model.classify(imgElement);

      const sorted = [...predictions].sort((a, b) => b.probability - a.probability);
      const top = sorted[0];

      const pornProb = predictions.find((p) => p.className === 'Porn')?.probability || 0;
      const hentaiProb = predictions.find((p) => p.className === 'Hentai')?.probability || 0;
      const sexyProb = predictions.find((p) => p.className === 'Sexy')?.probability || 0;

      // Thresholds: strict filtering on Porn & Hentai (>0.35), high confidence on Sexy (>0.68)
      const isNSFW = pornProb > 0.35 || hentaiProb > 0.35 || sexyProb > 0.68;

      let reason: string | undefined;
      if (isNSFW) {
        if (pornProb > 0.35 || hentaiProb > 0.35) {
          reason = '经墨香鉴图司查验，此画卷含有不雅或违规景致，未予通过，请重选清雅之作。';
        } else {
          reason = '画卷含蓄度不足，存在过度露骨意象，请更换符合文阁清雅风格的画卷。';
        }
      }

      return {
        isSafe: !isNSFW,
        isNSFW,
        status: isNSFW ? 'flagged' : 'checked',
        skipped: false,
        confidence: top.probability,
        topCategory: (top.className as ImageSafetyResult['topCategory']) || 'Unknown',
        details: sorted,
        reason,
      };
    })();

    const timeoutPromise = new Promise<ImageSafetyResult>((resolve) => {
      timeoutId = setTimeout(() => {
        resolve({
          isSafe: true,
          isNSFW: false,
          status: 'skipped_timeout',
          skipped: true,
          confidence: 0,
          topCategory: 'Unknown',
          details: [],
          notice: '鉴图模型加载或识别超时，本次已跳过自动查验并暂予放行，请确认图像符合文阁清雅规范。',
        });
      }, timeoutMs);
    });

    return await Promise.race([checkPromise, timeoutPromise]);
  } catch (error: unknown) {
    console.warn('NSFWJS runtime check fallback:', error);
    const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    return {
      isSafe: true,
      isNSFW: false,
      status: offlineNow ? 'skipped_offline' : 'skipped_error',
      skipped: true,
      confidence: 0,
      topCategory: 'Unknown',
      details: [],
      notice: offlineNow
        ? '网络已断开，无法加载远程鉴图模型，本次已跳过自动查验，请确保图像清雅合规。'
        : '鉴图模型加载受限（网络或运行环境异常），本次已跳过自动查验，请确认图像符合清雅规范。',
    };
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}
