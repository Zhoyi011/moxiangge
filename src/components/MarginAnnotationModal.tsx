/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Feather, Loader2, Sparkles, Check, Bookmark } from 'lucide-react';
import { saveReadingNote, ReadingNote } from '../services/db';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface MarginAnnotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookId: string;
  bookTitle: string;
  chapterId?: string;
  chapterIndex: number;
  chapterTitle?: string;
  paragraphIndex: number;
  snippet: string;
  onNoteSaved: (newNoteId: string) => void;
}

const STYLE_TAGS: Array<{
  tag: '朱砂眉批' | '古墨雅批' | '金箔签注' | '玄青偶得';
  desc: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
  stampBg: string;
}> = [
  {
    tag: '朱砂眉批',
    desc: '典雅朱砂批注，如朱笔御批',
    borderClass: 'border-[#9B2C2C]',
    bgClass: 'bg-[#9B2C2C]/5 dark:bg-[#9B2C2C]/15',
    textClass: 'text-[#9B2C2C] dark:text-[#E05D5D]',
    stampBg: '#9B2C2C',
  },
  {
    tag: '古墨雅批',
    desc: '松烟古墨品鉴，沉着凝炼',
    borderClass: 'border-[#2C3E50]',
    bgClass: 'bg-[#2C3E50]/5 dark:bg-[#2C3E50]/15',
    textClass: 'text-[#2C3E50] dark:text-[#95A5A6]',
    stampBg: '#2C3E50',
  },
  {
    tag: '金箔签注',
    desc: '灿金点睛佳句，传世之辞',
    borderClass: 'border-[#D4AF37]',
    bgClass: 'bg-[#D4AF37]/10 dark:bg-[#D4AF37]/20',
    textClass: 'text-[#B8860B] dark:text-[#F3E5AB]',
    stampBg: '#D4AF37',
  },
  {
    tag: '玄青偶得',
    desc: '随感偶发心得，神游篇外',
    borderClass: 'border-[#1E3A8A]',
    bgClass: 'bg-[#1E3A8A]/5 dark:bg-[#1E3A8A]/15',
    textClass: 'text-[#1E3A8A] dark:text-[#93C5FD]',
    stampBg: '#1E3A8A',
  },
];

const QUICK_STAMPS = [
  '言有尽而意无穷',
  '伏笔千里，叹为观止',
  '笔力千钧，暗藏机锋',
  '情景交融，读之潸然',
  '妙绝古今，拍案称快',
  '文骨遒劲，意韵深远',
];

export const MarginAnnotationModal: React.FC<MarginAnnotationModalProps> = ({
  isOpen,
  onClose,
  bookId,
  bookTitle,
  chapterId,
  chapterIndex,
  chapterTitle,
  paragraphIndex,
  snippet,
  onNoteSaved,
}) => {
  const { user, isCloudAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [noteContent, setNoteContent] = useState('');
  const [selectedTag, setSelectedTag] = useState<'朱砂眉批' | '古墨雅批' | '金箔签注' | '玄青偶得'>('朱砂眉批');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const currentTagConfig = STYLE_TAGS.find((s) => s.tag === selectedTag) || STYLE_TAGS[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('请先登录文籍名位，方可留墨批注', 'warning');
      return;
    }
    if (!isCloudAuthenticated) {
      showToast('古籍眉批云端同步需使用 Google 官方账号登录后使用', 'info');
      return;
    }

    if (!noteContent.trim()) {
      showToast('请题写眉批内容', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const noteId = await saveReadingNote({
        userId: user.uid,
        bookId,
        bookTitle,
        chapterId,
        chapterIndex,
        chapterTitle: chapterTitle || `第 ${chapterIndex} 章`,
        paragraphIndex,
        snippet: snippet.slice(0, 180),
        note: noteContent.trim(),
        styleTag: selectedTag,
      });

      showToast(`已于文字边缘题刻【${selectedTag}】，并收录至书斋笔记集！`, 'success');
      setNoteContent('');
      onNoteSaved(noteId);
      onClose();
    } catch (err: any) {
      console.error('Save reading note error:', err);
      showToast('眉批录入失败：' + (err.message || '系统错误'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg rounded-2xl shadow-2xl border-2 border-[#D4AF37]/60 overflow-hidden bg-[#F8F5EC] dark:bg-[#1a1c1e] text-[#1D2126] dark:text-[#E2E8F0]"
          style={{
            backgroundImage: `radial-gradient(circle at 10% 20%, rgba(212, 175, 55, 0.04) 0%, transparent 40%)`,
          }}
        >
          {/* Top Classical Header with Seal */}
          <div className="px-5 py-3.5 border-b border-[#D4AF37]/30 flex items-center justify-between bg-[#F2EDE2] dark:bg-[#202428]">
            <div className="flex items-center space-x-2">
              <span
                className="w-6 h-6 rounded-xs text-[#F8F5EC] text-xs font-serif font-black flex items-center justify-center shadow-xs"
                style={{ backgroundColor: currentTagConfig.stampBg }}
              >
                批
              </span>
              <div>
                <h3 className="text-sm font-bold font-serif tracking-wider text-[#9B2C2C] dark:text-[#E05D5D] flex items-center gap-1.5">
                  古籍眉批 · 边缘浮动便签
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-normal bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]">
                    第 {paragraphIndex + 1} 段
                  </span>
                </h3>
                <p className="text-[11px] opacity-70 font-serif">
                  临卷品藻，朱砂点勘，见微知著
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="p-5 space-y-4">
            {/* Snippet Quote Block (Ancient Woodblock Inscription Style) */}
            <div className="rounded-xl p-3 border border-dashed border-[#D4AF37]/50 bg-[#EFE9DC]/60 dark:bg-[#272B30]/60 relative">
              <div className="flex items-center justify-between text-[11px] text-[#9B2C2C] dark:text-[#E05D5D] font-serif font-bold mb-1">
                <span className="flex items-center gap-1">
                  <Bookmark className="w-3 h-3" />
                  批注原句摘录
                </span>
                <span className="text-[10px] opacity-70 font-normal">
                  {chapterTitle || `第 ${chapterIndex} 章`}
                </span>
              </div>
              <p className="text-xs font-serif italic text-justify leading-relaxed opacity-85 line-clamp-3">
                『 {snippet || '文意深远，余味悠长'} 』
              </p>
            </div>

            {/* Classical Style Tag Selector */}
            <div>
              <label className="block text-xs font-serif font-bold mb-1.5 text-stone-700 dark:text-stone-300">
                笺注体例风格
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STYLE_TAGS.map((item) => {
                  const isSelected = selectedTag === item.tag;
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => setSelectedTag(item.tag)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-serif transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                        isSelected
                          ? `${item.borderClass} ${item.bgClass} shadow-xs font-bold scale-[1.02]`
                          : 'border-stone-300 dark:border-stone-700 opacity-75 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: item.stampBg }}
                        />
                        <span className={item.textClass}>{item.tag}</span>
                      </div>
                      <span className="text-[9px] opacity-60 font-sans">{item.desc.slice(0, 6)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Stamps Insert */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-serif opacity-75 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                  文墨捷录快批：
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_STAMPS.map((stamp) => (
                  <button
                    key={stamp}
                    type="button"
                    onClick={() => {
                      setNoteContent((prev) =>
                        prev ? `${prev}，${stamp}` : stamp
                      );
                    }}
                    className="text-[11px] px-2 py-0.5 rounded-full border border-[#D4AF37]/40 bg-[#F2EDE2]/70 dark:bg-stone-800 hover:border-[#9B2C2C] hover:text-[#9B2C2C] transition-colors cursor-pointer font-serif"
                  >
                    + {stamp}
                  </button>
                ))}
              </div>
            </div>

            {/* Note Textarea */}
            <div>
              <label className="block text-xs font-serif font-bold mb-1 text-stone-700 dark:text-stone-300">
                眉批正文
              </label>
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="于此处挥毫题注此段妙处、伏笔猜测或心境感悟..."
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#FAF7F0] dark:bg-[#141618] text-xs leading-relaxed focus:outline-hidden focus:border-[#9B2C2C] transition-colors font-serif resize-none"
              />
              <div className="flex justify-between items-center text-[10px] opacity-60 mt-1 font-serif">
                <span>将以古风悬浮便签固定于文字右侧边缘</span>
                <span>{noteContent.length} 字</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#D4AF37]/30">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-serif hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                收卷暂留
              </button>

              <button
                type="submit"
                disabled={isSubmitting || !noteContent.trim()}
                className="flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#802323] text-white text-xs font-serif font-bold shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正录入书斋...</span>
                  </>
                ) : (
                  <>
                    <Feather className="w-3.5 h-3.5" />
                    <span>题印眉批</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
