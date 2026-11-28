/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Bookmark,
  Trash2,
  Search,
  Tag,
  Calendar,
  Layers,
  Loader2,
  BookOpen,
  Share2,
} from 'lucide-react';
import { ReadingNote, deleteReadingNote } from '../services/db';
import { useToast } from '../context/ToastContext';

interface ReadingNotesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notes: ReadingNote[];
  bookTitle: string;
  onDeleteNote: (noteId: string) => void;
  onSelectNote?: (note: ReadingNote) => void;
}

export const ReadingNotesDrawer: React.FC<ReadingNotesDrawerProps> = ({
  isOpen,
  onClose,
  notes,
  bookTitle,
  onDeleteNote,
  onSelectNote,
}) => {
  const { showToast, showConfirm } = useToast();
  const [filterTag, setFilterTag] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredNotes = notes.filter((n) => {
    if (filterTag !== 'all' && n.styleTag !== filterTag) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchNote = n.note.toLowerCase().includes(q);
      const matchSnippet = n.snippet.toLowerCase().includes(q);
      const matchChap = (n.chapterTitle || '').toLowerCase().includes(q);
      if (!matchNote && !matchSnippet && !matchChap) return false;
    }
    return true;
  });

  const handleDelete = (noteId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId) return;

    showConfirm({
      title: '裁撤古籍眉批',
      message: '确定要从文墨书斋中裁撤此则眉批吗？',
      confirmText: '确认裁撤',
      onConfirm: async () => {
        setDeletingId(noteId);
        try {
          await deleteReadingNote(noteId);
          onDeleteNote(noteId);
          showToast('眉批已自书斋裁撤除名', 'success');
        } catch (err: any) {
          console.error('Delete note error:', err);
          showToast('裁撤失败：' + (err.message || '系统错误'), 'error');
        } finally {
          setDeletingId(null);
        }
      },
    });
  };

  const getTagBadgeStyle = (tag?: string) => {
    switch (tag) {
      case '朱砂眉批':
        return 'border-[#9B2C2C] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]';
      case '古墨雅批':
        return 'border-[#2C3E50] bg-[#2C3E50]/10 text-[#2C3E50] dark:text-[#95A5A6]';
      case '金箔签注':
        return 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#B8860B] dark:text-[#F3E5AB]';
      case '玄青偶得':
        return 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A] dark:text-[#93C5FD]';
      default:
        return 'border-stone-400 bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300';
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs select-none"
        onClick={onClose}
      >
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md h-full bg-[#F8F5EC] dark:bg-[#1a1c1e] text-[#1D2126] dark:text-[#E2E8F0] shadow-2xl flex flex-col border-l border-[#D4AF37]/40"
        >
          {/* Header */}
          <div className="p-4 border-b border-[#D4AF37]/30 bg-[#F2EDE2] dark:bg-[#202428] flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="w-7 h-7 rounded bg-[#9B2C2C] text-[#F8F5EC] text-xs font-serif font-black flex items-center justify-center shadow-xs">
                斋
              </span>
              <div>
                <h3 className="text-sm font-bold font-serif text-[#9B2C2C] dark:text-[#E05D5D]">
                  墨香阁 · 书斋眉批集
                </h3>
                <p className="text-[11px] opacity-70 font-serif truncate max-w-[220px]">
                  {bookTitle} · 共 {notes.length} 则眉批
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

          {/* Filters & Search */}
          <div className="p-3 border-b border-[#D4AF37]/20 space-y-2 bg-[#FAF7F0] dark:bg-[#16181a]">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="检索批注内容或原句..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-white dark:bg-stone-900 text-xs font-serif focus:outline-hidden focus:border-[#9B2C2C]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs opacity-50 hover:opacity-100"
                >
                  ×
                </button>
              )}
            </div>

            {/* Filter Style Tag Tabs */}
            <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-0.5 text-[11px] font-serif">
              {[
                { key: 'all', label: '全部' },
                { key: '朱砂眉批', label: '朱砂' },
                { key: '古墨雅批', label: '古墨' },
                { key: '金箔签注', label: '金箔' },
                { key: '玄青偶得', label: '玄青' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setFilterTag(t.key)}
                  className={`px-2.5 py-0.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                    filterTag === t.key
                      ? 'border-[#9B2C2C] bg-[#9B2C2C] text-white shadow-xs font-bold'
                      : 'border-stone-300 dark:border-stone-700 opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {filteredNotes.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 opacity-60">
                <Bookmark className="w-10 h-10 text-[#D4AF37]/60" />
                <p className="text-xs font-serif font-bold">暂无眉批笔记</p>
                <p className="text-[11px] font-serif">
                  品读正文时，轻触段落旁的「眉批」小印，即可在文字边缘悬挂专属便签。
                </p>
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isDeleting = deletingId === note.id;
                const formattedDate = note.createdAt?.toDate
                  ? note.createdAt.toDate().toLocaleDateString('zh-CN', {
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '方才';

                return (
                  <motion.div
                    key={note.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    onClick={() => onSelectNote && onSelectNote(note)}
                    className="group relative p-3.5 rounded-xl border border-[#D4AF37]/40 bg-[#FAF7F0] dark:bg-stone-900 shadow-xs hover:shadow-md transition-all cursor-pointer"
                  >
                    {/* Header: Tag + Chapter + Date */}
                    <div className="flex items-center justify-between text-[11px] mb-2">
                      <div className="flex items-center space-x-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-serif font-bold border ${getTagBadgeStyle(
                            note.styleTag
                          )}`}
                        >
                          {note.styleTag || '朱砂眉批'}
                        </span>
                        <span className="font-serif font-bold opacity-80 truncate max-w-[140px]">
                          {note.chapterTitle || `第 ${note.chapterIndex} 章`}
                        </span>
                        <span className="text-[10px] opacity-60 font-mono">
                          P.{note.paragraphIndex + 1}
                        </span>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] opacity-50 font-serif">
                          {formattedDate}
                        </span>

                        <button
                          onClick={(e) => handleDelete(note.id, e)}
                          disabled={isDeleting}
                          className="p-1 text-stone-400 hover:text-red-600 transition-colors cursor-pointer rounded"
                          title="裁撤此则眉批"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Original Quote snippet */}
                    {note.snippet && (
                      <div className="mb-2 pl-2 border-l-2 border-[#D4AF37]/50 text-[11px] font-serif italic opacity-75 line-clamp-2">
                        『 {note.snippet} 』
                      </div>
                    )}

                    {/* Note Body */}
                    <p className="text-xs font-serif leading-relaxed text-[#1D2126] dark:text-stone-100 whitespace-pre-wrap">
                      {note.note}
                    </p>
                  </motion.div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
