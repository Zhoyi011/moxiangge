/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createOrUpdateUserProfile } from '../services/db';
import { inspectImageSafety } from '../services/imageModeration';
import { filterContent } from '../services/contentFilter';
import { X, Camera, Sparkles, Check, Heart, Feather, Loader2 } from 'lucide-react';

interface ProfileCompleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted: () => void;
}

const DEFAULT_SCHOLAR_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%239B2C2C'/%3E%3Ccircle cx='50' cy='38' r='18' fill='%23F8F5EC'/%3E%3Cpath d='M22 84c0-16 12-28 28-28s28 12 28 28' fill='%23F8F5EC'/%3E%3C/svg%3E";

export const ProfileCompleteModal: React.FC<ProfileCompleteModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
}) => {
  const { user, userProfile, isCloudAuthenticated, refreshProfile, updateLocalProfile } = useAuth();
  const { showToast } = useToast();
  const [displayName, setDisplayName] = useState<string>(
    userProfile?.displayName || user?.displayName || '青衫墨客'
  );
  const [birthday, setBirthday] = useState<string>(userProfile?.birthday || '1998-08-15');
  const [bio, setBio] = useState<string>(userProfile?.bio || '墨香幽远，浮生如梦。');
  const [avatarUrl, setAvatarUrl] = useState<string>(
    userProfile?.avatarUrl || user?.photoURL || DEFAULT_SCHOLAR_AVATAR
  );
  const [selectedGenres, setSelectedGenres] = useState<string[]>(['仙侠修真', '宫廷权谋']);
  const [saving, setSaving] = useState(false);

  const genres = ['仙侠修真', '宫廷权谋', '武侠江湖', '志怪玄奇', '诗意田园', '悬疑断狱'];

  const toggleGenre = (genre: string) => {
    setSelectedGenres(prev =>
      prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre]
    );
  };

  // Canvas-based local image compression to WebP & NSFW inspection
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('头像画卷文件过大，请挑选 5MB 以内画卷', 'warning');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 240;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const webpData = canvas.toDataURL('image/webp', 0.82);

          // NSFW inspection
          try {
            const safety = await inspectImageSafety(webpData);
            if (!safety.isSafe) {
              showToast(safety.reason || '画卷涉嫌不雅违规，未予通过，请重选清雅之作！', 'error');
              return;
            }
            setAvatarUrl(webpData);
            if (safety.skipped && safety.notice) {
              showToast(safety.notice, 'warning');
            } else {
              showToast('画卷已通过墨香鉴图司清雅安全查验！', 'success');
            }
          } catch (err) {
            console.warn('NSFW filter notice:', err);
            setAvatarUrl(webpData);
            showToast('鉴图服务暂不可用，已暂先保存头像，请确保画卷清雅合规。', 'warning');
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Filter profanities
    const nameFilter = filterContent(displayName.trim() || '青衫墨客');
    const bioFilter = filterContent(bio.trim());
    if (!nameFilter.isClean || !bioFilter.isClean) {
      showToast('昵称或墨客小传含敏感粗口词汇，已自动脱敏净化！', 'warning');
    }

    setSaving(true);
    try {
      const payload = {
        displayName: nameFilter.cleanText,
        birthday,
        bio: bioFilter.cleanText,
        avatarUrl,
        preferences: {
          ...userProfile?.preferences,
          favoriteGenres: selectedGenres,
        },
      };
      if (isCloudAuthenticated) {
        await createOrUpdateUserProfile(user.uid, payload);
        await refreshProfile();
      } else {
        updateLocalProfile(payload);
      }
      onClose();
      onCompleted();
    } catch (e) {
      console.error('Failed to complete profile:', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/50 rounded-2xl shadow-2xl p-5 sm:p-6 z-10 font-serif"
          >
            {/* Top Banner */}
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

            <div className="text-center mb-5 mt-1">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mb-2 border border-[#9B2C2C]/30 shadow-xs">
                <Feather className="w-6 h-6" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                初登墨阁 · 录名立籍
              </h2>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                完善文人雅客名籍，启程墨香雅集之旅
              </p>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {/* Avatar Upload with Canvas WebP compression */}
              <div className="flex flex-col items-center justify-center">
                <div className="relative group cursor-pointer">
                  <img
                    src={avatarUrl}
                    alt="文人雅相"
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#9B2C2C] shadow-md group-hover:brightness-90 transition-all"
                  />
                  <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                    <Camera className="w-5 h-5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                  </label>
                </div>
                <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] mt-1.5 font-serif">
                  点击上传雅相 (自动压缩为轻量 WebP)
                </span>
              </div>

              {/* Display Name */}
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  文墨雅号 / 读者名：
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              {/* Birthday */}
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  生辰吉日：
                </label>
                <input
                  type="date"
                  required
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  雅客自述 / 题词：
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              {/* Genre Preferences */}
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1.5">
                  喜好书门门类：
                </label>
                <div className="flex flex-wrap gap-2">
                  {genres.map((g) => {
                    const selected = selectedGenres.includes(g);
                    return (
                      <motion.button
                        type="button"
                        key={g}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => toggleGenre(g)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-serif border transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#9B2C2C] text-white border-[#7A2222] shadow-xs'
                            : 'bg-[#F2EFE5] dark:bg-[#141619] border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA]'
                        }`}
                      >
                        {g}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Submit */}
              <motion.button
                type="submit"
                whileHover={saving ? {} : { scale: 1.02 }}
                whileTap={saving ? {} : { scale: 0.98 }}
                disabled={saving}
                className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white font-medium text-sm flex items-center justify-center space-x-2 tracking-widest shadow-md transition-all cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span>玉册入籍中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                    <span>完成立籍 · 开启墨香向导</span>
                  </>
                )}
              </motion.button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
