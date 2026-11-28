/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, Eye, EyeOff, Sparkles } from 'lucide-react';

interface DataSecurityWrapperProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  className?: string;
  /** Whether privacy shield is enabled for this wrapper */
  enabled?: boolean;
}

export const DataSecurityWrapper: React.FC<DataSecurityWrapperProps> = ({
  children,
  title = '墨香阁 · 隐匿金印已锁定',
  subtitle = '检测到视窗失去焦点或应用切入后台，数据隐私屏障已即时激活，杜绝多任务预览泄露。',
  className = '',
  enabled = true,
}) => {
  const [isLocked, setIsLocked] = useState(false);
  const [manualShield, setManualShield] = useState(false);

  // Handle visibility and window blur events
  const handleVisibilityChange = useCallback(() => {
    if (!enabled) return;
    if (document.visibilityState === 'hidden') {
      setIsLocked(true);
    }
  }, [enabled]);

  const handleWindowBlur = useCallback(() => {
    if (!enabled) return;
    // When window loses focus (e.g. app switcher, alt-tab, mobile multitasking)
    setIsLocked(true);
  }, [enabled]);

  const handleWindowFocus = useCallback(() => {
    // When window regains focus, we can either automatically unlock
    // or keep locked until user interaction. Keeping locked until slight delay or user click
    // provides the best anti-shoulder surfing guarantee.
    // Here we auto-resume smoothly after focus returns:
    setIsLocked(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsLocked(false);
      return;
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [enabled, handleVisibilityChange, handleWindowBlur, handleWindowFocus]);

  const isShieldActive = (isLocked || manualShield) && enabled;

  return (
    <div className={`relative ${className}`}>
      {/* Target Content: Blurs when privacy shield is triggered */}
      <div
        className={`transition-all duration-300 ${
          isShieldActive
            ? 'filter blur-xl select-none pointer-events-none opacity-40 scale-[0.99]'
            : 'filter-none opacity-100 scale-100'
        }`}
        aria-hidden={isShieldActive}
      >
        {children}
      </div>

      {/* Privacy Mask Overlay with Spring Physics */}
      <AnimatePresence>
        {isShieldActive && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(24px)' }}
            exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="absolute inset-0 z-40 flex items-center justify-center p-6 bg-[#F8F5EC]/85 dark:bg-[#141619]/90 backdrop-blur-[24px] rounded-2xl overflow-hidden"
          >
            <motion.div
              initial={{ scale: 0.9, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 15, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="max-w-md w-full text-center space-y-4 p-8 rounded-2xl bg-gradient-to-b from-[#F2EFE5] to-[#F8F5EC] dark:from-[#1D2126] dark:to-[#141619] border-2 border-[#D4AF37]/50 shadow-2xl relative font-serif"
            >
              {/* Classical Golden Seal Crest */}
              <div className="relative inline-block mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-[#9B2C2C] text-[#F8F5EC] border-2 border-[#D4AF37] shadow-lg flex items-center justify-center font-bold text-2xl mx-auto transform -rotate-2">
                  <span>密</span>
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#D4AF37] text-[#141619] flex items-center justify-center shadow-xs">
                  <Lock className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Explanatory Typography */}
              <div className="space-y-1.5">
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] text-[11px] font-bold border border-[#9B2C2C]/20">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>后台防窥 · 隐私隔离屏障生效中</span>
                </div>
                <h3 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8] tracking-wider pt-1">
                  {title}
                </h3>
                <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed max-w-sm mx-auto">
                  {subtitle}
                </p>
              </div>

              {/* Unlock Action Button */}
              <div className="pt-2">
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setIsLocked(false);
                    setManualShield(false);
                  }}
                  className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white text-xs font-serif tracking-widest shadow-md flex items-center justify-center space-x-2 cursor-pointer transition-all"
                >
                  <Eye className="w-4 h-4 text-[#D4AF37]" />
                  <span>轻触解锁显示私密数据</span>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
