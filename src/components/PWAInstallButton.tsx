/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Suppress if already running inside installed standalone app (PWA / APK / EXE)
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        onClick={install}
        className={`flex items-center space-x-1.5 rounded-full bg-[#9B2C2C] hover:bg-[#822020] text-[#F8F5EC] font-serif shadow-xs cursor-pointer transition-colors ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'
        }`}
        title="将墨香阁安装至桌面或手机（支持离线本地启动）"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden md:inline font-bold' : 'font-bold'}>
          安装离线端
        </span>
      </motion.button>
    );
  }

  if (isIOS) {
    return (
      <>
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center space-x-1.5 rounded-full border border-[#9B2C2C]/40 bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif cursor-pointer transition-colors ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-xs'
          }`}
          title="在 iOS Safari 中安装离线主屏应用"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden md:inline font-bold' : 'font-bold'}>
            添加到主屏幕
          </span>
        </motion.button>

        <AnimatePresence>
          {showIOSGuide && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 font-serif">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-sm rounded-2xl bg-[#F8F5EC] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E2DDD0] dark:border-[#2E343B] pb-3">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    安装「墨香阁」至 iPhone / iPad
                  </h3>
                  <button
                    onClick={() => setShowIOSGuide(false)}
                    className="p-1 rounded-full hover:bg-black/5 text-[#6B655C] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3 text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                  <div className="flex items-start space-x-2.5">
                    <Share className="w-4 h-4 text-[#9B2C2C] shrink-0 mt-0.5" />
                    <p>
                      1. 轻点 Safari 底部或顶部的 <strong className="text-[#2C2C2C] dark:text-[#E2DFD8]">「分享」</strong> 按钮。
                    </p>
                  </div>
                  <div className="flex items-start space-x-2.5">
                    <PlusSquare className="w-4 h-4 text-[#9B2C2C] shrink-0 mt-0.5" />
                    <p>
                      2. 向下滑动并选择 <strong className="text-[#2C2C2C] dark:text-[#E2DFD8]">「添加到主屏幕」</strong>，即可实现全屏沉浸式离线启动。
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full py-2.5 rounded-xl bg-[#9B2C2C] text-white text-xs font-bold cursor-pointer"
                >
                  知晓了
                </button>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return null;
};
