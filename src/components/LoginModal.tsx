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
      await signInWithGoogle();
      showToast('文墨相通，已成功登录墨香阁！', 'success');
      onClose();
    } catch (e: any) {
      showToast('Google 弹窗可能被浏览器或预览框架拦截，您亦可选用下方「雅客快捷入阁」', 'info');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setLoading(true);
    try {
      await signInGuest();
      showToast('欢迎入阁！已为您备好文人名籍与 10 颗灵石初始礼金。', 'success');
      onClose();
    } catch (e: any) {
      showToast('快捷登录失败：' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async () => {
    setLoading(true);
    try {
      await signInAdminDemo();
      showToast('最高掌印司巡查令已验明，全站作者审核与举报巡检权限已激活！', 'success');
      onClose();
    } catch (e: any) {
      showToast('掌印司登录失败：' + e.message, 'error');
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
                登录后即可点卯领钻、加入藏书阁、开启本章说互动与著书创作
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
                    <span className="font-bold">Google 账号登录 (官方鉴权)</span>
                  </>
                )}
              </motion.button>

              {/* Option 2: Guest Quick Entry */}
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
                    <span className="font-bold">雅客免弹窗快捷入阁 (赠10灵石)</span>
                  </>
                )}
              </motion.button>

              {/* Option 3: Admin Privilege Quick Entry */}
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
                    <span>掌印验明中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>掌印司特权巡查登录 (zhoyilee@gmail.com)</span>
                  </>
                )}
              </motion.button>
            </div>

            <div className="mt-4 pt-3 border-t border-[#E2DDD0] dark:border-[#2E343B] text-center text-[10px] text-[#6B655C] dark:text-[#9BA2AA] font-serif leading-relaxed">
              ✦ 提示：全功能均连接真实 Firestore 数据库与事务账本，数据实时持久化。
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
