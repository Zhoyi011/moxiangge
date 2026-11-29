/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Cross-platform clipboard copy with async Clipboard API and textarea execCommand fallback.
 * Returns true only when copying genuinely succeeds.
 */
export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to legacy execCommand copy below (e.g. insecure contexts / certain WebViews)
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.left = '-9999px';
      helper.style.top = '0';
      document.body.appendChild(helper);
      helper.focus();
      helper.select();
      helper.setSelectionRange(0, text.length);
      const copied = document.execCommand('copy');
      helper.remove();
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}
