/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';

export type ReaderPalette = 'rice_paper' | 'parchment' | 'slate_night' | 'jade_moss' | 'obsidian';

export interface PaletteStyle {
  id: ReaderPalette;
  name: string;
  bg: string;
  text: string;
  border: string;
  cardBg: string;
}

export const READER_PALETTES: Record<ReaderPalette, PaletteStyle> = {
  rice_paper: {
    id: 'rice_paper',
    name: '宣纸白',
    bg: '#F8F5EC',
    text: '#2C2C2C',
    border: '#E2DDD0',
    cardBg: '#F2EFE5',
  },
  parchment: {
    id: 'parchment',
    name: '羊皮黄',
    bg: '#F3EAD3',
    text: '#382D20',
    border: '#DECDB0',
    cardBg: '#EBDFC5',
  },
  slate_night: {
    id: 'slate_night',
    name: '远山黛',
    bg: '#141619',
    text: '#D5D0C6',
    border: '#2E343B',
    cardBg: '#1D2126',
  },
  jade_moss: {
    id: 'jade_moss',
    name: '碧玉青',
    bg: '#EAF0EA',
    text: '#1F3325',
    border: '#D0DDD0',
    cardBg: '#DEE8DE',
  },
  obsidian: {
    id: 'obsidian',
    name: '漆墨黑',
    bg: '#0A0B0D',
    text: '#B0B5BC',
    border: '#1F242B',
    cardBg: '#121418',
  },
};

interface ThemeContextType {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  readerPalette: ReaderPalette;
  setReaderPalette: (palette: ReaderPalette) => void;
  brightness: number; // 30 to 100
  setBrightness: (val: number) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('moxiang_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [readerPalette, setReaderPaletteState] = useState<ReaderPalette>(() => {
    return (localStorage.getItem('moxiang_reader_palette') as ReaderPalette) || 'rice_paper';
  });

  const [brightness, setBrightnessState] = useState<number>(() => {
    const saved = localStorage.getItem('moxiang_brightness');
    return saved ? parseInt(saved, 10) : 100;
  });

  const toggleDarkMode = () => {
    setIsDarkMode(prev => {
      const next = !prev;
      localStorage.setItem('moxiang_theme', next ? 'dark' : 'light');
      if (next) {
        document.documentElement.classList.add('dark');
        setReaderPaletteState('slate_night');
      } else {
        document.documentElement.classList.remove('dark');
        setReaderPaletteState('rice_paper');
      }
      return next;
    });
  };

  const setReaderPalette = (p: ReaderPalette) => {
    setReaderPaletteState(p);
    localStorage.setItem('moxiang_reader_palette', p);
    if (p === 'slate_night' || p === 'obsidian') {
      setIsDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDarkMode(false);
      document.documentElement.classList.remove('dark');
    }
  };

  const setBrightness = (b: number) => {
    setBrightnessState(b);
    localStorage.setItem('moxiang_brightness', String(b));
  };

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  return (
    <ThemeContext.Provider
      value={{
        isDarkMode,
        toggleDarkMode,
        readerPalette,
        setReaderPalette,
        brightness,
        setBrightness,
      }}
    >
      {children}
      {/* Dimming overlay for reader brightness */}
      {brightness < 100 && (
        <div
          className="fixed inset-0 pointer-events-none z-[9999] transition-opacity duration-200"
          style={{
            backgroundColor: '#000000',
            opacity: ((100 - brightness) / 100) * 0.75,
          }}
        />
      )}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
