/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as OpenCC from 'opencc-js';

export type ChineseScriptMode = 's' | 't' | 'hk';

// Cached converter instances for instant 0ms conversions
let s2tConverter: ((text: string) => string) | null = null;
let s2hkConverter: ((text: string) => string) | null = null;
let t2sConverter: ((text: string) => string) | null = null;

function getConverters() {
  if (!s2tConverter) {
    try {
      // 'cn' -> 'twp': Simplified to Traditional with Taiwanese phrase mapping (e.g. 软件 -> 軟體)
      s2tConverter = OpenCC.Converter({ from: 'cn', to: 'twp' });
      // 'cn' -> 'hk': Simplified to Hong Kong Traditional
      s2hkConverter = OpenCC.Converter({ from: 'cn', to: 'hk' });
      // 'tw' -> 'cn': Traditional to Simplified
      t2sConverter = OpenCC.Converter({ from: 'tw', to: 'cn' });
    } catch (err) {
      console.warn('Failed to initialize OpenCC converters:', err);
    }
  }
  return { s2tConverter, s2hkConverter, t2sConverter };
}

/**
 * Converts Chinese text between Simplified and Traditional
 * @param text The source string
 * @param targetMode 's' for Simplified, 't' for Traditional (Taiwan), 'hk' for Hong Kong
 */
export function convertChineseText(text: string, targetMode: ChineseScriptMode): string {
  if (!text || typeof text !== 'string') return text;
  if (targetMode === 's') {
    // If text already has traditional characters, convert to simplified
    const { t2sConverter } = getConverters();
    return t2sConverter ? t2sConverter(text) : text;
  }
  if (targetMode === 't') {
    const { s2tConverter } = getConverters();
    return s2tConverter ? s2tConverter(text) : text;
  }
  if (targetMode === 'hk') {
    const { s2hkConverter } = getConverters();
    return s2hkConverter ? s2hkConverter(text) : text;
  }
  return text;
}
