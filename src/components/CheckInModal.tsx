/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { getTodayDateString } from '../services/db';
import confetti from 'canvas-confetti';
import { X, Gem, Sparkles, CheckCircle, Calendar, AlertCircle, Loader2 } from 'lucide-react';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({ isOpen, onClose }) => {
  const { userProfile, checkIn } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const today = getTodayDateString();
  const alreadyCheckedInToday = userProfile?.lastCheckInDate === today;
  const currentStreak = userProfile?.continuousCheckInDays || 0;

  // Streak days configuration
  const streakSchedule = [
    { day: 1, diamonds: 1, title: '初叩墨门' },
    { day: 2, diamonds: 1, title: '渐入墨池' },
    { day: 3, diamonds: 2, title: '研墨闻香' },
    { day: 4, diamonds: 2, title: '下笔有神' },
    { day: 5, diamonds: 3, title: '意通山海' },
    { day: 6, diamonds: 3, title: '笔落惊雷' },
    { day: 7, diamonds: 4, title: '墨客大成' },
  ];

  const handlePerformCheckIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await checkIn();
      setSuccessMsg(`点卯成功！连续签到第 ${res.streak} 天，获赠 ${res.earned} 颗灵石钻石`);
      confetti({
        particleCount: 90,
        spread: 65,
        origin: { y: 0.6 },
        colors: ['#D4AF37', '#B8860B', '#9B2C2C', '#F3EAD3'],
      });
    } catch (err: any) {
      setErrorMsg(err.message || '签到失败，请稍后重试');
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
            className="relative w-full max-w-lg bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#D4AF37]/50 rounded-2xl shadow-2xl p-5 sm:p-6 overflow-hidden z-10 font-serif"
          >
            {/* Ancient cloud ornament header gradient */}
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#9B2C2C] to-[#D4AF37]" />

            {/* Close Button */}
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-5 h-5" />
            </motion.button>

            {/* Title & Seal */}
            <div className="text-center mb-5 mt-1">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br from-[#9B2C2C] to-[#7A2222] text-[#F8F5EC] mb-2 shadow-md border border-[#D4AF37]/60">
                <span className="text-xl font-bold">卯</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                墨香文苑 · 每日点卯
              </h2>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                笔耕不辍，金石为开 · 连续签到灵石钻石递增
              </p>
            </div>

            {/* Current status stats */}
            <div className="flex items-center justify-between p-3 mb-4 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-[#9B2C2C] shrink-0" />
                <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">已连续签到：</span>
                <span className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                  {currentStreak} 天
                </span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">灵石总存量：</span>
                <span className="text-sm font-bold text-[#D4AF37]">
                  {userProfile?.diamonds ?? 0}
                </span>
                <Gem className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
              </div>
            </div>

            {/* 7-Day Continuous Schedule Grid (Jade Slips / 玉简签道) */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-5">
              {streakSchedule.map((item) => {
                const isCompleted = currentStreak >= item.day;
                const isCurrentTarget = currentStreak + 1 === item.day && !alreadyCheckedInToday;

                return (
                  <motion.div
                    key={item.day}
                    whileHover={{ scale: 1.05, y: -2 }}
                    whileTap={{ scale: 0.95 }}
                    className={`flex flex-col items-center justify-between py-2 px-1 rounded-lg border text-center transition-all ${
                      isCompleted
                        ? 'bg-[#9B2C2C]/10 border-[#9B2C2C]/40 text-[#9B2C2C] dark:text-[#E05D5D] shadow-xs'
                        : isCurrentTarget
                        ? 'bg-[#D4AF37]/20 border-[#D4AF37] ring-2 ring-[#D4AF37]/50 text-[#7C5A14] dark:text-[#F1C40F] shadow-sm font-bold'
                        : 'bg-[#F2EFE5] dark:bg-[#141619] border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] opacity-75'
                    }`}
                  >
                    <span className="text-[10px] mb-0.5 whitespace-nowrap">第{item.day}天</span>
                    <div className="flex items-center justify-center space-x-0.5 my-1">
                      <span className="text-xs font-bold leading-none">+{item.diamonds}</span>
                      <Gem className="w-2.5 h-2.5 text-[#D4AF37] shrink-0" />
                    </div>
                    <span className="text-[9px] truncate w-full tracking-tighter">
                      {isCompleted ? '已签' : item.title}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            {/* Algorithm Rules Note */}
            <div className="p-3 mb-4 rounded-xl bg-black/5 dark:bg-white/5 text-[11px] text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed space-y-1">
              <p>✦ 规则：第 1-2 天每天 1 钻；第 3-4 天每天 2 钻；第 5-6 天每天 3 钻；第 7 天及以上每天 4 钻。</p>
              <p>✦ 机制：若中途断签一天，签到天数清零需重新累计。通过 Firestore 事务保障账本原子性。</p>
            </div>

            {/* Feedback messages */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="mb-3 p-2.5 rounded-lg bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center space-x-2"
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
                  className="mb-3 p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center space-x-2"
                >
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action Button */}
            <motion.button
              whileHover={alreadyCheckedInToday || loading ? {} : { scale: 1.02 }}
              whileTap={alreadyCheckedInToday || loading ? {} : { scale: 0.98 }}
              onClick={handlePerformCheckIn}
              disabled={alreadyCheckedInToday || loading}
              className={`w-full py-3 rounded-xl font-medium text-sm flex items-center justify-center space-x-2 tracking-widest transition-all shadow-md cursor-pointer ${
                alreadyCheckedInToday
                  ? 'bg-[#E2DDD0] dark:bg-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white disabled:opacity-70'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                  <span>灵石凝练中，请稍候...</span>
                </>
              ) : alreadyCheckedInToday ? (
                <>
                  <CheckCircle className="w-4 h-4 text-[#6B655C] dark:text-[#9BA2AA]" />
                  <span>今日已点卯 (明日请早)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  <span>立即点卯 · 奉领灵石</span>
                </>
              )}
            </motion.button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
