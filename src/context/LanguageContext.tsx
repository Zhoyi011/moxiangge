/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { ChineseScriptMode, convertChineseText } from '../services/openccConverter';

interface LanguageContextType {
  scriptMode: ChineseScriptMode;
  setScriptMode: (mode: ChineseScriptMode) => void;
  toggleScriptMode: () => void;
  t: (text: string) => string;
  isTraditional: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [scriptMode, setScriptModeState] = useState<ChineseScriptMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('moxiang_chinese_script') as ChineseScriptMode;
      if (saved === 's' || saved === 't' || saved === 'hk') return saved;
    }
    return 's';
  });

  const setScriptMode = (mode: ChineseScriptMode) => {
    setScriptModeState(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('moxiang_chinese_script', mode);
    }
  };

  const toggleScriptMode = () => {
    setScriptMode(scriptMode === 's' ? 't' : 's');
  };

  const t = useCallback(
    (text: string) => {
      if (scriptMode === 's') return text;
      return convertChineseText(text, scriptMode);
    },
    [scriptMode]
  );

  return (
    <LanguageContext.Provider
      value={{
        scriptMode,
        setScriptMode,
        toggleScriptMode,
        t,
        isTraditional: scriptMode === 't' || scriptMode === 'hk',
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
