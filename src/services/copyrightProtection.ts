/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import disableDevtool from 'disable-devtool';

export interface CopyrightProtectionConfig {
  enableDevtoolShield: boolean;
  enableCopyProtection: boolean;
  enableRightClickProtection: boolean;
  enablePrintProtection: boolean;
}

let isDevtoolShieldActive = false;

/**
 * Initializes disable-devtool with protective options
 */
export function activateDevtoolProtection(onDetected?: () => void): void {
  if (typeof window === 'undefined') return;
  if (isDevtoolShieldActive) return;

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
  } catch (err) {
    console.warn('disable-devtool initialization notice:', err);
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
 * Intercepts common scraping & theft hotkeys (Ctrl+C, Ctrl+U, Ctrl+S, Ctrl+P, F12)
 */
export function attachKeyboardTheftPrevention(onBlocked?: (key: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleKeyDown = (e: KeyboardEvent) => {
    // Intercept F12
    if (e.key === 'F12') {
      e.preventDefault();
      e.stopPropagation();
      if (onBlocked) onBlocked('F12');
      return false;
    }

    // Intercept Ctrl/Cmd + U (View Source), S (Save Page), P (Print)
    if (e.ctrlKey || e.metaKey) {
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
