/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { X, User, ShieldAlert, Sparkles, Feather, Chrome, Loader2 } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose }) => {
  const { signInWithGoogle, signInGuest, signInAdminDemo } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState<boolean>(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const outcome = await signInWithGoogle();
      if (outcome === 'signed_in') {
        showToast('文墨相通，已成功登录墨香阁！', 'success');
        onClose();
      } else if (outcome === 'redirecting') {
        showToast('正在前往 Google 官方授权页，完成后将自动返回墨香阁。', 'info');
      } else {
        showToast('已取消本次 Google 登录。', 'info');
      }
    } catch (e: any) {
      showToast(e?.message || 'Google 登录未完成，您亦可选用下方「雅客快捷入阁」', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setLoading(true);
    try {
      await signInGuest();
      showToast('已进入本地雅客体验（赠 10 颗本地灵石）；登录 Google 账号可开启云端同步与社交。', 'success');
      onClose();
    } catch (e: any) {
      showToast('本地入阁失败：' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async () => {
    setLoading(true);
    try {
      await signInAdminDemo();
      showToast('已开启本地掌印司界面预览；真实管理写入操作仍需管理员 Google 官方鉴权。', 'info');
      onClose();
    } catch (e: any) {
      showToast('本地预览启动失败：' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop with Fade */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Modal Container with Spring Physics */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/50 rounded-2xl shadow-2xl p-6 overflow-hidden z-10 font-serif"
          >
            {/* Top classical ornament */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9B2C2C] to-[#D4AF37]" />

            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-5 h-5" />
            </motion.button>

            <div className="text-center mb-6 mt-1">
              <div className="w-12 h-12 rounded-xl bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mx-auto flex items-center justify-center mb-2 border border-[#9B2C2C]/30 shadow-xs">
                <Feather className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold font-serif tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                墨香阁 · 雅客登阁
              </h2>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 font-serif">
                Google 登录享全端云同步与社区互动，或先本地免鉴权试读
              </p>
            </div>

            <div className="space-y-3">
              {/* Option 1: Google Sign In */}
              <motion.button
                whileHover={loading ? {} : { scale: 1.02 }}
                whileTap={loading ? {} : { scale: 0.98 }}
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] bg-white dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] text-xs font-serif hover:border-[#9B2C2C] transition-all flex items-center justify-center space-x-2.5 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#9B2C2C]" />
                    <span className="font-bold">官方鉴权中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <Chrome className="w-4 h-4 text-[#9B2C2C]" />
                    <span className="font-bold">Google 账号登录 (云端鉴权)</span>
                  </>
                )}
              </motion.button>

              {/* Option 2: Local Guest Quick Entry */}
              <motion.button
                whileHover={loading ? {} : { scale: 1.02 }}
                whileTap={loading ? {} : { scale: 0.98 }}
                onClick={handleGuestLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white text-xs font-serif tracking-wider transition-all flex items-center justify-center space-x-2.5 shadow-md cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span className="font-bold">雅客入阁中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                    <span className="font-bold">雅客本地体验入阁 (离线存储)</span>
                  </>
                )}
              </motion.button>

              {/* Option 3: Local Admin UI Preview */}
              <motion.button
                whileHover={loading ? {} : { scale: 1.02 }}
                whileTap={loading ? {} : { scale: 0.98 }}
                onClick={handleAdminLogin}
                disabled={loading}
                className="w-full py-2 px-4 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#7C5A14] dark:text-[#F1C40F] text-xs font-serif hover:bg-[#D4AF37]/20 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    <span>加载界面预览中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>掌印司界面预览 (本地只读演示)</span>
                  </>
                )}
              </motion.button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E2DDD0] dark:border-[#2E343B] text-center text-[10px] text-[#6B655C] dark:text-[#9BA2AA] font-serif leading-relaxed">
              ✦ 提示：受保护的云端写入、打赏与多设备同步需经过 Google 官方鉴权校验；本地体验数据仅保存在当前设备。
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
