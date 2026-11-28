/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Import mint-filter for Chinese text DFA Trie filtering
// and bad-words for English / Multilingual profanity filtering
import MintModule from 'mint-filter';
import * as BadWordsModule from 'bad-words';

// Extract class constructors gracefully across ESM & CJS bundler outputs
const MintClass: any = (MintModule as any)?.Mint || (MintModule as any)?.default || MintModule;
const BadWordsFilterClass: any = (BadWordsModule as any)?.Filter || BadWordsModule;

/**
 * Built-in lexicon for Chinese profanities, hate speech, vulgarity, and aggressive slurs
 */
export const CHINESE_SENSITIVE_LEXICON = [
  // 经典粗口与侮辱性词汇
  '操你妈', '草你妈', '去你妈', '妈了个逼', '傻逼', '煞笔', '二逼', '装逼',
  '脑残', '弱智', '白痴', '蠢猪', '贱人', '婊子', '狗崽子', '狗娘养',
  '死全家', '断子绝孙', '畜生', '下贱', '狗屁', '混账', '王八蛋', '杂种',
  '尼玛', '握草', '卧槽', '卧槽泥马', '肏', '屌丝', '吊丝', '逼样',
  // 政治反动与极端煽动
  '法轮功', '反党', '颠覆国家', '台独', '藏独', '港独',
  // 诈骗与违规广告
  '办假证', '代开发票', '裸聊', '招嫖', '上门援交', '冰毒', '海洛因',
  '大麻', '枪支弹药', '买凶杀人', '六合彩', '百家乐', '时时彩',
];

/**
 * Common Chinese pinyin words to whitelist in the English bad-words filter
 * to avoid false positives (e.g., 'shi', 'wen', 'shang', 'tang', etc.)
 */
const PINYIN_WHITELIST = [
  'shi', 'wen', 'shang', 'tang', 'ming', 'qing', 'song', 'han', 'tang',
  'xia', 'shang', 'zhou', 'qin', 'liang', 'chen', 'sui', 'song', 'yuan',
];

// Initialize Chinese Mint Filter instance
let mintFilterInstance: any = null;
try {
  mintFilterInstance = new MintClass(CHINESE_SENSITIVE_LEXICON);
} catch (e) {
  console.warn('Failed to initialize MintClass, fallback enabled:', e);
}

// Initialize English Bad-Words Filter instance
let badWordsFilterInstance: any = null;
try {
  badWordsFilterInstance = new BadWordsFilterClass();
  // Remove pinyin exclusions if supported
  if (badWordsFilterInstance && typeof badWordsFilterInstance.removeWords === 'function') {
    badWordsFilterInstance.removeWords(...PINYIN_WHITELIST);
  }
} catch (e) {
  console.warn('Failed to initialize BadWordsFilterClass, fallback enabled:', e);
}

export interface ModerationResult {
  isClean: boolean;
  cleanText: string;
  flaggedWords: string[];
  matchedRules: ('mint-chinese' | 'badwords-english')[];
}

/**
 * Harmonized Content Filter Pipeline:
 * Coordinates mint-filter (Chinese DFA) and bad-words (English) without collision.
 */
export function filterContent(text: string): ModerationResult {
  if (!text || typeof text !== 'string') {
    return {
      isClean: true,
      cleanText: text,
      flaggedWords: [],
      matchedRules: [],
    };
  }

  let processed = text;
  const flaggedWords: string[] = [];
  const matchedRules: ('mint-chinese' | 'badwords-english')[] = [];

  // 1. Pass through mint-filter for Chinese sensitive/vulgar vocabulary
  if (mintFilterInstance) {
    try {
      const mintRes = mintFilterInstance.filter(processed);
      if (mintRes && Array.isArray(mintRes.words) && mintRes.words.length > 0) {
        flaggedWords.push(...mintRes.words);
        matchedRules.push('mint-chinese');
        processed = mintRes.text; // Text replaced with asterisks
      }
    } catch (err) {
      console.warn('mint-filter execution error:', err);
    }
  }

  // 2. Pass through bad-words for English profanity
  if (badWordsFilterInstance) {
    try {
      if (badWordsFilterInstance.isProfane(processed)) {
        matchedRules.push('badwords-english');
        processed = badWordsFilterInstance.clean(processed);
      }
    } catch (err) {
      console.warn('bad-words execution error:', err);
    }
  }

  return {
    isClean: flaggedWords.length === 0 && matchedRules.length === 0,
    cleanText: processed,
    flaggedWords: Array.from(new Set(flaggedWords)),
    matchedRules: Array.from(new Set(matchedRules)),
  };
}

/**
 * Quick boolean checker: returns true if clean, false if contains profanity
 */
export function isContentClean(text: string): boolean {
  if (!text || typeof text !== 'string') return true;
  if (mintFilterInstance) {
    try {
      if (!mintFilterInstance.verify(text)) {
        return false;
      }
    } catch (e) {
      // ignore
    }
  }
  if (badWordsFilterInstance) {
    try {
      if (badWordsFilterInstance.isProfane(text)) {
        return false;
      }
    } catch (e) {
      // ignore
    }
  }
  return true;
}

/**
 * Cleans the input string, replacing profane words with classical ink asterisks
 */
export function censorText(text: string): string {
  const result = filterContent(text);
  return result.cleanText;
}

/**
 * Adds new custom sensitive words dynamically (e.g. from admin panel)
 */
export function registerCustomSensitiveWords(words: string[]): void {
  if (!words || words.length === 0) return;
  const updatedList = Array.from(new Set([...CHINESE_SENSITIVE_LEXICON, ...words]));
  try {
    mintFilterInstance = new MintClass(updatedList);
  } catch (e) {
    console.warn('Failed to update mintFilterInstance:', e);
  }
}
