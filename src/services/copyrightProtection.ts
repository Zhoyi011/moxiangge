/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import disableDevtool from 'disable-devtool';
import { isPackagedNativeShell } from '../utils/cryptoVault';

export interface CopyrightProtectionConfig {
  enableDevtoolShield: boolean;
  enableCopyProtection: boolean;
  enableRightClickProtection: boolean;
  enablePrintProtection: boolean;
}

let isDevtoolShieldActive = false;

export function isDevtoolShieldSupportedInCurrentEnv(): {
  supported: boolean;
  reason?: 'ssr' | 'packaged-shell' | 'mobile-webview';
} {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'ssr' };
  }

  if (isPackagedNativeShell()) {
    return { supported: false, reason: 'packaged-shell' };
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isStandaloneTouch =
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true) &&
    window.matchMedia('(pointer: coarse)').matches;
  const isEmbeddedWebView = /\bwv\b|micromessenger|qq\//i.test(ua);

  if (isStandaloneTouch || isEmbeddedWebView) {
    return { supported: false, reason: 'mobile-webview' };
  }

  return { supported: true };
}

/**
 * Initializes disable-devtool with protective options in standard desktop browsers.
 * Skips heuristic probing inside packaged native shells (Capacitor / Electron / Tauri)
 * and mobile WebViews where window chrome/keyboard size deltas trigger false positives.
 */
export function activateDevtoolProtection(onDetected?: () => void): boolean {
  const envCheck = isDevtoolShieldSupportedInCurrentEnv();
  if (!envCheck.supported) {
    return false;
  }
  if (isDevtoolShieldActive) return true;

  try {
    disableDevtool({
      disableMenu: false, // Don't aggressively block all global context menus, we do targeted reader blocking
      clearLog: true,
      ondevtoolopen: (type) => {
        console.warn('墨香阁文苑版权监察：检测到开发者审查调试工具被开启。', type);
        if (onDetected) {
          onDetected();
        }
      },
    });
    isDevtoolShieldActive = true;
    return true;
  } catch (err) {
    console.warn('disable-devtool initialization notice:', err);
    return false;
  }
}

/**
 * Standard Classical Copyright Notification Message
 */
export const COPYRIGHT_NOTICE = {
  title: '墨香阁 · 绝版典藏版权警示',
  message: '此篇文墨为作者心血凝铸，墨香阁版权所有，严禁圈选抄袭、盗录或利用爬虫抓取！',
};

/**
 * React Event Handlers for DOM Protection in Reader
 */
export function createReaderCopyrightHandlers(onViolation?: (action: 'copy' | 'contextmenu' | 'cut') => void) {
  return {
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      if (onViolation) onViolation('contextmenu');
    },
    onCopy: (e: React.ClipboardEvent) => {
      e.preventDefault();
      // Write polite copyright notice to clipboard instead of text
      try {
        if (e.clipboardData) {
          e.clipboardData.setData(
            'text/plain',
            '【墨香阁正版文墨】著作权受《中华人民共和国著作权法》保护。作者与墨香阁保留一切法律追究权利。'
          );
        }
      } catch (err) {
        // ignore
      }
      if (onViolation) onViolation('copy');
    },
    onCut: (e: React.ClipboardEvent) => {
      e.preventDefault();
      if (onViolation) onViolation('cut');
    },
    style: {
      userSelect: 'none' as const,
      WebkitUserSelect: 'none' as const,
      MozUserSelect: 'none' as const,
      msUserSelect: 'none' as const,
    },
  };
}

/**
 * Intercepts common scraping & theft hotkeys (Ctrl+U, Ctrl+S, Ctrl+P, F12)
 */
export function attachKeyboardTheftPrevention(onBlocked?: (key: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    const isEditable =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    // Intercept F12 outside editable fields (keep native packaged shells safe too)
    if (e.key === 'F12' && !isEditable) {
      e.preventDefault();
      e.stopPropagation();
      if (onBlocked) onBlocked('F12');
      return false;
    }

    // Intercept Ctrl/Cmd + U (View Source), S (Save Page), P (Print)
    if ((e.ctrlKey || e.metaKey) && !isEditable) {
      const key = e.key.toLowerCase();
      if (key === 'u' || key === 's' || key === 'p') {
        e.preventDefault();
        e.stopPropagation();
        if (onBlocked) onBlocked(`Ctrl+${key.toUpperCase()}`);
        return false;
      }
    }
  };

  window.addEventListener('keydown', handleKeyDown, true);
  return () => {
    window.removeEventListener('keydown', handleKeyDown, true);
  };
}
