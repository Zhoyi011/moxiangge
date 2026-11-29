/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';

export interface ClassicalFont {
  id: string;
  name: string;
  cssFamily: string;
  category: string;
  description: string;
}

export const CLASSICAL_FONTS: ClassicalFont[] = [
  {
    id: 'ziqu-moxiang',
    name: '字趣墨香体',
    cssFamily: "'ZiQu MoXiang', 'LXGW WenKai Screen', 'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', '楷体', 'AR PL UKai CN', 'AR PL KaitiM GB', 'FandolKai', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif SC', 'FangSong', 'Songti SC', 'SimSun', 'WenQuanYi Zen Hei', 'Noto Sans CJK SC', 'MoXiang Local Classical', serif",
    category: '核心古风·手书墨韵',
    description: '笔触苍劲沉稳，如浓墨落宣，墨韵饱满，为墨香阁主打专属字体。'
  },
  {
    id: 'fangsong-yakai',
    name: '仿宋雅楷',
    cssFamily: "'STFangsong', 'FangSong', '仿宋', 'FangSong_GB2312', 'FandolFang', 'Kaiti SC', 'STKaiti', 'KaiTi', '楷体', 'AR PL UKai CN', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', 'Noto Serif SC', 'WenQuanYi Zen Hei', 'MoXiang Local Classical', serif",
    category: '明清古籍·温雅清正',
    description: '字形秀丽挺拔，结构严谨，适合长篇文史、权谋与修真研读。'
  },
  {
    id: 'cangjie-lishu',
    name: '仓颉古隶',
    cssFamily: "'SimLi', 'LiSu', '隶书', 'Long Cang', 'FandolSong', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', 'AR PL UMing CN', 'Noto Serif SC', 'WenQuanYi Zen Hei', 'MoXiang Local Classical', serif",
    category: '汉魏古朴·蚕头燕尾',
    description: '古韵浑厚，舒展大度，如镌刻于汉代石碑之上。'
  },
  {
    id: 'hanyi-caotang',
    name: '草堂行书',
    cssFamily: "'Xingkai SC', 'STXingkai', '华文行楷', '行楷', 'Zhi Mang Xing', 'Ma Shan Zheng', 'AR PL UKai CN', 'AR PL KaitiM GB', 'FandolKai', 'Noto Serif CJK SC', 'Source Han Serif SC', 'MoXiang Local Classical', cursive, serif",
    category: '随性洒脱·墨舞龙蛇',
    description: '快意恩仇，如江湖侠客仗剑长啸，飘逸出尘。'
  },
  {
    id: 'chuanshi-songti',
    name: '传世宋体',
    cssFamily: "'Songti SC', 'STSong', 'SimSun', '宋体', 'Noto Serif CJK SC', 'Source Han Serif SC', 'Source Han Serif CN', 'AR PL UMing CN', 'AR PL SungtiL GB', 'FandolSong', 'WenQuanYi Zen Hei', 'WenQuanYi Micro Hei', 'Noto Sans CJK SC', 'Noto Serif SC', 'MoXiang Local Classical', serif",
    category: '宋版雕版·刀削斧劈',
    description: '横轻竖重，棱角分明，再现大宋刻书官坊的典雅气象。'
  }
];

interface FontContextType {
  currentFont: ClassicalFont;
  setFont: (fontId: string) => void;
  availableFonts: ClassicalFont[];
}

const FontContext = createContext<FontContextType | undefined>(undefined);

export const FontProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentFont, setCurrentFontState] = useState<ClassicalFont>(() => {
    const saved = localStorage.getItem('moxiang_font_family_id');
    const matched = CLASSICAL_FONTS.find(f => f.id === saved);
    return matched || CLASSICAL_FONTS[0];
  });

  const setFont = (fontId: string) => {
    const found = CLASSICAL_FONTS.find(f => f.id === fontId);
    if (found) {
      setCurrentFontState(found);
      localStorage.setItem('moxiang_font_family_id', found.id);
      localStorage.setItem('moxiang_font_family', found.cssFamily);
      document.documentElement.style.setProperty('--moxiang-font-family', found.cssFamily);
    }
  };

  useEffect(() => {
    // Sync updated fallback stack (including Linux CJK names)
    document.documentElement.style.setProperty('--moxiang-font-family', currentFont.cssFamily);
    localStorage.setItem('moxiang_font_family', currentFont.cssFamily);

    // Gracefully activate local font fallback flag if offline or remote webfont stalls
    const checkFontAvailability = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        document.documentElement.dataset.fontFallback = 'local';
        return;
      }
      if (typeof document !== 'undefined' && 'fonts' in document) {
        const timer = window.setTimeout(() => {
          const loadedFonts = Array.from(document.fonts).filter((f) => f.status === 'loaded');
          if (loadedFonts.length === 0) {
            document.documentElement.dataset.fontFallback = 'local';
          } else {
            delete document.documentElement.dataset.fontFallback;
          }
        }, 3000);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    };

    const cleanupTimer = checkFontAvailability();
    const handleOnline = () => {
      delete document.documentElement.dataset.fontFallback;
    };
    const handleOffline = () => {
      document.documentElement.dataset.fontFallback = 'local';
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      if (cleanupTimer) cleanupTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [currentFont]);

  return (
    <FontContext.Provider value={{ currentFont, setFont, availableFonts: CLASSICAL_FONTS }}>
      {children}
    </FontContext.Provider>
  );
};

export function useFont() {
  const context = useContext(FontContext);
  if (!context) {
    throw new Error('useFont must be used within a FontProvider');
  }
  return context;
}
