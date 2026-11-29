/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CommentItem, fetchParagraphComments, postParagraphComment, toggleCommentLike, DEFAULT_SCHOLAR_AVATAR } from '../services/db';
import { filterContent } from '../services/contentFilter';
import { useLanguage } from '../context/LanguageContext';
import { X, MessageSquare, ThumbsUp, Send, Shield, Sparkles, Loader2 } from 'lucide-react';

interface ParagraphCommentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  bookId: string;
  chapterId: string;
  chapterIndex: number;
  paragraphIndex: number;
  paragraphSnippet: string;
}

export const ParagraphCommentDrawer: React.FC<ParagraphCommentDrawerProps> = ({
  isOpen,
  onClose,
  bookId,
  chapterId,
  chapterIndex,
  paragraphIndex,
  paragraphSnippet,
}) => {
  const { user, userProfile, isCloudAuthenticated, setIsLoginModalOpen } = useAuth();
  const { showToast } = useToast();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [newContent, setNewContent] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState<boolean>(
    userProfile?.preferences?.anonymousComment || false
  );
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [isMobile, setIsMobile] = useState<boolean>(() => window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadComments = async () => {
    setLoading(true);
    try {
      const list = await fetchParagraphComments(bookId, chapterIndex, paragraphIndex);
      setComments(list);
    } catch (e) {
      console.error('Failed to load paragraph comments:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadComments();
    }
  }, [isOpen, bookId, chapterIndex, paragraphIndex]);

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('请先登录墨香阁后发表本章说', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (!isCloudAuthenticated) {
      showToast('本地体验模式暂不支持发表本章说，请使用 Google 官方账号登录后点评。', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (!newContent.trim()) return;

    // Apply mint-filter & bad-words content moderation
    const { isClean, cleanText, flaggedWords } = filterContent(newContent.trim());
    if (!isClean) {
      showToast(`检测到不当粗口或敏感词【${flaggedWords.join('、')}】，已自动净化脱敏！`, 'warning');
    }

    setSubmitting(true);
    try {
      await postParagraphComment({
        bookId,
        chapterId,
        chapterIndex,
        paragraphIndex,
        userId: user.uid,
        userName: isAnonymous ? '某不具名墨客' : (userProfile?.displayName || user.displayName || '文雅客'),
        userAvatar: isAnonymous ? DEFAULT_SCHOLAR_AVATAR : (userProfile?.avatarUrl || user.photoURL || DEFAULT_SCHOLAR_AVATAR),
        isAnonymous,
        content: cleanText,
      });
      setNewContent('');
      await loadComments();
      showToast(isClean ? '雅评已投递！' : '净化后雅评已投递！', 'success');
    } catch (err) {
      console.error('Failed to post paragraph comment:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (comment: CommentItem) => {
    if (!isCloudAuthenticated) {
      showToast('点赞本章说需先使用 Google 官方账号登录。', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    const isLiked = likedMap[comment.id];
    setLikedMap((prev) => ({ ...prev, [comment.id]: !isLiked }));
    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, likesCount: Math.max(0, c.likesCount + (isLiked ? -1 : 1)) }
          : c
      )
    );
    try {
      await toggleCommentLike(comment.id, isLiked ? -1 : 1);
    } catch (e) {
      console.error('Failed to like comment:', e);
    }
  };

  const springConfig = {
    type: 'spring' as const,
    stiffness: 300,
    damping: 30,
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end select-none">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Drawer: Bottom Sheet on Mobile with drag-to-dismiss, Right Drawer on Desktop */}
          <motion.div
            layout
            initial={isMobile ? { y: '100%' } : { x: '100%' }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={isMobile ? { y: '100%' } : { x: '100%' }}
            transition={springConfig}
            drag={isMobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100 || info.velocity.y > 350) {
                onClose();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full md:max-w-md max-h-[90vh] md:max-h-full md:h-full bg-[#F8F5EC] dark:bg-[#1D2126] border-t md:border-t-0 md:border-l border-[#E2DDD0] dark:border-[#2E343B] rounded-t-2xl md:rounded-none shadow-2xl flex flex-col justify-between overflow-hidden z-10 font-serif"
          >
            {/* Mobile Drag Indicator Handle */}
            {isMobile && (
              <div className="w-full flex justify-center pt-2 pb-1 bg-[#F2EFE5] dark:bg-[#141619] cursor-grab active:cursor-grabbing">
                <div className="w-12 h-1.5 rounded-full bg-[#D4CEBF] dark:bg-[#3E454F]" />
              </div>
            )}

            {/* Header */}
            <div className="p-4 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between bg-[#F2EFE5] dark:bg-[#141619]">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] flex items-center justify-center font-bold">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-1.5">
                    <span>本章说 · 句读雅评</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#9B2C2C]/15 text-[#9B2C2C] dark:text-[#E05D5D]">
                      第{paragraphIndex + 1}段
                    </span>
                  </h4>
                  <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                    共 {comments.length} 条墨客讨论
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white transition-colors cursor-pointer"
                title="关闭抽屉"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quoted paragraph snippet */}
            <div className="p-3 mx-4 my-2.5 rounded-lg bg-black/5 dark:bg-white/5 border-l-3 border-[#9B2C2C] text-xs text-[#6B655C] dark:text-[#9BA2AA] italic line-clamp-3 leading-relaxed">
              “{paragraphSnippet}”
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto px-4 space-y-3">
              {loading ? (
                <div className="py-12 text-center text-xs text-[#6B655C] dark:text-[#9BA2AA] animate-pulse">
                  <span>正在翻阅墨客批注...</span>
                </div>
              ) : comments.length === 0 ? (
                <div className="py-16 text-center">
                  <Sparkles className="w-8 h-8 mx-auto text-[#D4AF37]/50 mb-2" />
                  <p className="text-sm font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">暂无此句墨评</p>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                    此段文采斐然，墨客何不落笔留下首发绝妙点评？
                  </p>
                </div>
              ) : (
                comments.map((comment) => (
                  <motion.div
                    key={comment.id}
                    whileHover={{ scale: 1.01 }}
                    className="p-3 rounded-lg bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-2 transition-all hover:border-[#9B2C2C]/30"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <img
                          src={comment.userAvatar || DEFAULT_SCHOLAR_AVATAR}
                          alt="avatar"
                          className="w-6 h-6 rounded-full object-cover border border-[#9B2C2C]/30"
                        />
                        <span className="text-xs font-medium text-[#2C2C2C] dark:text-[#E2DFD8]">
                          {comment.userName}
                        </span>
                        {comment.isAnonymous && (
                          <span className="text-[9px] px-1 rounded bg-black/10 dark:bg-white/10 text-[#6B655C]">
                            隐名
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleLike(comment)}
                        className={`flex items-center space-x-1 text-xs cursor-pointer ${
                          likedMap[comment.id]
                            ? 'text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
                            : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#9B2C2C]'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{comment.likesCount}</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8] leading-relaxed">
                      {comment.content}
                    </p>
                  </motion.div>
                ))
              )}
            </div>

            {/* Input Form */}
            <div className="p-4 border-t border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#141619]">
              <form onSubmit={handlePostComment} className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                  <span>就此句发表高见</span>
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAnonymous}
                      onChange={(e) => setIsAnonymous(e.target.checked)}
                      className="rounded text-[#9B2C2C] focus:ring-0"
                    />
                    <span className="flex items-center space-x-0.5">
                      <Shield className="w-3 h-3 text-[#9B2C2C]" />
                      <span>匿名发表</span>
                    </span>
                  </label>
                </div>
                <div className="relative">
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder="留下您的雅鉴或吐槽..."
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    className="w-full px-3 py-2 pr-10 rounded-lg bg-[#F8F5EC] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !newContent.trim()}
                    className="absolute right-2 bottom-2 p-1.5 rounded-md bg-[#9B2C2C] text-white hover:bg-[#822020] transition-colors disabled:opacity-40 cursor-pointer flex items-center justify-center"
                    title="发送段评"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
