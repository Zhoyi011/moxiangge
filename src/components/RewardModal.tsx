/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { Book, executeRewardTransaction } from '../services/db';
import confetti from 'canvas-confetti';
import { X, Gem, Heart, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

interface RewardModalProps {
  book: Book;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const RewardModal: React.FC<RewardModalProps> = ({ book, isOpen, onClose, onSuccess }) => {
  const { user, userProfile, isCloudAuthenticated, refreshProfile } = useAuth();
  const [selectedAmount, setSelectedAmount] = useState<number>(2);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isSelfAuthor = Boolean(user && user.uid === book.authorId);
  const currentDiamonds = userProfile?.diamonds || 0;
  const activeAmount = customAmount ? parseInt(customAmount, 10) || 0 : selectedAmount;

  const handleReward = async () => {
    if (!user) {
      setErrorMsg('请先登录墨香阁');
      return;
    }
    if (!isCloudAuthenticated) {
      setErrorMsg('本地体验模式不可发起云端灵石打赏，请先使用 Google 官方账号登录后操作。');
      return;
    }
    if (isSelfAuthor) {
      setErrorMsg('墨香清誉之规：作者不可向自身著述雅赏灵石，请留赠文友互勉。');
      return;
    }
    if (activeAmount < 2) {
      setErrorMsg('打赏最低需 2 颗灵石钻石');
      return;
    }
    if (currentDiamonds < activeAmount) {
      setErrorMsg(`灵石不足，当前余额为 ${currentDiamonds} 颗，请通过每日点卯签到获取`);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await executeRewardTransaction(
        user.uid,
        book.id,
        book.authorId,
        activeAmount,
        book.title
      );
      await refreshProfile();
      setSuccessMsg(`倾心雅赏成功！${activeAmount} 颗灵石已 0 抽成全额注入作者「${book.authorName}」文囊`);
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#9B2C2C', '#F1C40F'],
      });
      if (onSuccess) onSuccess();
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || '打赏失败，请稍后重试');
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
            className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl p-6 overflow-hidden z-10 font-serif"
          >
            {/* Top classical border accent */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9B2C2C] to-[#D4AF37]" />

            {/* Close Button */}
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-5 h-5" />
            </motion.button>

            {/* Title & Target Book */}
            <div className="text-center mb-5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mb-2 border border-[#9B2C2C]/30 shadow-xs">
                <Heart className="w-6 h-6 fill-current" />
              </div>
              <h3 className="text-xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                墨客倾囊 · 投玉赠石
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                雅赏作品《{book.title}》· 著作者：{book.authorName}
              </p>
            </div>

            {/* 0% Commission Promise Badge */}
            <div className="p-3 mb-4 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-between text-xs text-[#7C5A14] dark:text-[#F1C40F]">
              <div className="flex items-center space-x-1.5">
                <span className="font-bold">墨香誓约：</span>
                <span>平台 0 抽成 · 100% 倾囊归作者</span>
              </div>
              <div className="flex items-center space-x-1 font-bold">
                <Gem className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>余钻: {currentDiamonds}</span>
              </div>
            </div>

            {/* Preset Amount Grid */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[2, 6, 18, 66].map((amt) => (
                <motion.button
                  key={amt}
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    setSelectedAmount(amt);
                    setCustomAmount('');
                  }}
                  className={`py-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    activeAmount === amt && !customAmount
                      ? 'bg-[#9B2C2C] text-white border-[#7A2222] shadow-sm font-bold'
                      : 'bg-[#F2EFE5] dark:bg-[#141619] border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8] hover:border-[#9B2C2C]/50'
                  }`}
                >
                  <div className="flex items-center justify-center space-x-1">
                    <span className="text-sm font-bold">{amt}</span>
                    <Gem className="w-3 h-3 text-[#D4AF37]" />
                  </div>
                  <span className="text-[10px] opacity-75 font-serif block mt-0.5">
                    {amt === 2 ? '一盏清茗' : amt === 6 ? '半卷素笺' : amt === 18 ? '一柄折扇' : '连城壁玉'}
                  </span>
                </motion.button>
              ))}
            </div>

            {/* Custom Amount Input */}
            <div className="mb-5">
              <label className="block text-[11px] text-[#6B655C] dark:text-[#9BA2AA] mb-1.5 font-serif">
                亦可自定打赏灵石数额 (最低 2 钻起)：
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="2"
                  placeholder="自定义灵石数额..."
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
                <Gem className="w-4 h-4 text-[#D4AF37] absolute right-3.5 top-3" />
              </div>
            </div>

            {/* Error or Success feedback */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mb-4 p-2.5 rounded-lg bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center space-x-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </motion.div>
              )}
              {successMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mb-4 p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center space-x-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {isSelfAuthor && (
              <div className="mb-4 p-2.5 rounded-lg bg-amber-100 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>墨香清誉之规：您是本书作者，不可向自身作品打赏，请留赠灵石予文友。</span>
              </div>
            )}

            {/* Action Button */}
            <motion.button
              whileHover={loading || activeAmount < 2 || isSelfAuthor ? {} : { scale: 1.02 }}
              whileTap={loading || activeAmount < 2 || isSelfAuthor ? {} : { scale: 0.98 }}
              onClick={handleReward}
              disabled={loading || activeAmount < 2 || isSelfAuthor}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white font-medium text-sm flex items-center justify-center space-x-2 tracking-widest shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                  <span>墨香灵石倾注中，请稍候...</span>
                </>
              ) : isSelfAuthor ? (
                <span>作者不可雅赏自身作品</span>
              ) : (
                <>
                  <Gem className="w-4 h-4 text-[#D4AF37]" />
                  <span>倾囊奉送 {activeAmount} 灵石</span>
                </>
              )}
            </motion.button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
