/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark, X, Trash2, Feather, ChevronRight } from 'lucide-react';
import { ReadingNote } from '../services/db';

interface MarginNoteStickyProps {
  notes: ReadingNote[];
  paragraphIndex: number;
  onOpenAddModal: () => void;
  onOpenNotesDrawer: () => void;
  onDeleteNote: (noteId: string) => void;
}

export const MarginNoteSticky: React.FC<MarginNoteStickyProps> = ({
  notes,
  paragraphIndex,
  onOpenAddModal,
  onOpenNotesDrawer,
  onDeleteNote,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (notes.length === 0) {
    return null;
  }

  const latestNote = notes[0];

  const getStyleTheme = (tag?: string) => {
    switch (tag) {
      case '朱砂眉批':
        return {
          border: 'border-[#9B2C2C]',
          bg: 'bg-[#FFF8F6] dark:bg-[#2C1818]',
          badgeBg: '#9B2C2C',
          text: 'text-[#9B2C2C] dark:text-[#FFA8A8]',
          sealText: '朱批',
        };
      case '古墨雅批':
        return {
          border: 'border-[#2C3E50]',
          bg: 'bg-[#F6F8FA] dark:bg-[#1A2228]',
          badgeBg: '#2C3E50',
          text: 'text-[#2C3E50] dark:text-[#CAD3DC]',
          sealText: '墨评',
        };
      case '金箔签注':
        return {
          border: 'border-[#D4AF37]',
          bg: 'bg-[#FCF9EE] dark:bg-[#2D2817]',
          badgeBg: '#D4AF37',
          text: 'text-[#967512] dark:text-[#FBE8A6]',
          sealText: '金签',
        };
      case '玄青偶得':
        return {
          border: 'border-[#1E3A8A]',
          bg: 'bg-[#F2F6FC] dark:bg-[#141F36]',
          badgeBg: '#1E3A8A',
          text: 'text-[#1E3A8A] dark:text-[#A5C9FF]',
          sealText: '玄得',
        };
      default:
        return {
          border: 'border-[#9B2C2C]',
          bg: 'bg-[#FFF8F6] dark:bg-[#2C1818]',
          badgeBg: '#9B2C2C',
          text: 'text-[#9B2C2C] dark:text-[#FFA8A8]',
          sealText: '眉批',
        };
    }
  };

  const theme = getStyleTheme(latestNote.styleTag);

  return (
    <div className="relative inline-block align-middle my-1 ml-2 select-none group/margin z-10">
      {/* Floating Sticky Tab (Collapsed State) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={(e) => {
          e.stopPropagation();
          setIsExpanded(!isExpanded);
        }}
        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md border shadow-xs transition-all cursor-pointer ${theme.border} ${theme.bg}`}
        title={`点击查看段落眉批 (${notes.length}则)`}
      >
        <span
          className="text-[9px] px-1 py-0.2 rounded-xs font-serif font-black text-white shrink-0"
          style={{ backgroundColor: theme.badgeBg }}
        >
          {theme.sealText}
        </span>
        <span className={`text-[11px] font-serif font-bold ${theme.text} truncate max-w-[100px] sm:max-w-[140px]`}>
          {latestNote.note}
        </span>
        {notes.length > 1 && (
          <span className="text-[10px] opacity-75 font-mono">+{notes.length - 1}</span>
        )}
      </motion.button>

      {/* Expanded Floating Popover Card */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 6 }}
            transition={{ type: 'spring', stiffness: 350, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className={`absolute right-0 top-full mt-1.5 w-64 sm:w-72 rounded-xl p-3 shadow-xl border-2 z-30 ${theme.border} ${theme.bg} text-[#1D2126] dark:text-[#E2E8F0]`}
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between pb-1.5 border-b border-black/10 dark:border-white/10 mb-2">
              <div className="flex items-center space-x-1.5">
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-xs font-serif font-bold text-white shadow-xs"
                  style={{ backgroundColor: theme.badgeBg }}
                >
                  {latestNote.styleTag || '古籍眉批'}
                </span>
                <span className="text-[10px] opacity-60 font-serif">
                  第 {paragraphIndex + 1} 段
                </span>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Note Snippets in Popover */}
            <div className="max-h-48 overflow-y-auto space-y-2.5 pr-1 no-scrollbar">
              {notes.map((item) => (
                <div
                  key={item.id}
                  className="p-2 rounded-lg bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 relative group/item"
                >
                  <div className="flex items-center justify-between text-[10px] opacity-60 mb-1 font-serif">
                    <span>{item.styleTag}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(item.id)}
                      className="text-stone-400 hover:text-red-500 p-0.5 cursor-pointer opacity-0 group-hover/item:opacity-100 transition-opacity"
                      title="删除眉批"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-xs font-serif leading-relaxed whitespace-pre-wrap">
                    {item.note}
                  </p>
                </div>
              ))}
            </div>

            {/* Popover Footer with Add & View All */}
            <div className="mt-2.5 pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between text-[11px] font-serif">
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  onOpenAddModal();
                }}
                className="flex items-center space-x-1 text-[#9B2C2C] dark:text-[#FFA8A8] hover:underline font-bold cursor-pointer"
              >
                <Feather className="w-3 h-3" />
                <span>续添眉批</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  onOpenNotesDrawer();
                }}
                className="flex items-center space-x-0.5 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <span>全书眉批集</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
