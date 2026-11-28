/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, BookOpen, X, Feather, Tag, CornerDownLeft, Sparkles } from 'lucide-react';
import { Book, fetchBooks, DEFAULT_BOOK_COVER } from '../services/db';
import { searchBooksDetailed } from '../services/searchEngine';
import { useReader } from '../context/ReaderContext';
import { useLanguage } from '../context/LanguageContext';

interface SpotlightSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SpotlightSearchModal: React.FC<SpotlightSearchModalProps> = ({ isOpen, onClose }) => {
  const { openReader } = useReader();
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [allBooks, setAllBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      fetchBooks()
        .then((books) => setAllBooks(books))
        .catch((err) => console.error('Failed to load books for spotlight:', err))
        .finally(() => setLoading(false));
      setTimeout(() => inputRef.current?.focus(), 80);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  // Global hotkey Ctrl+K / Cmd+K listener handled by parent or hook
  const searchResults = React.useMemo(() => {
    if (!query.trim()) {
      return allBooks.slice(0, 6).map((b) => ({ item: b, score: 0 }));
    }
    return searchBooksDetailed(allBooks, query).slice(0, 10);
  }, [allBooks, query]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/60 backdrop-blur-md">
        {/* Backdrop click to close */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0"
        />

        {/* Modal Box */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -20 }}
          transition={{ type: 'spring', stiffness: 350, damping: 28 }}
          className="relative w-full max-w-2xl bg-[#F8F5EC] dark:bg-[#1A1E24] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl overflow-hidden font-serif select-none z-10"
        >
          {/* Search Input Bar */}
          <div className="flex items-center px-4 py-3.5 border-b border-[#E2DDD0] dark:border-[#2E343B] bg-white/40 dark:bg-black/20">
            <Search className="w-5 h-5 text-[#9B2C2C] shrink-0 mr-3" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("输入书名、作者、门派功法或关键字模糊查找...")}
              className="w-full bg-transparent border-none text-[#2C2C2C] dark:text-[#E2DFD8] placeholder-[#9BA2AA] text-base focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="p-1 text-gray-400 hover:text-black dark:hover:text-white cursor-pointer mr-2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono text-gray-400 bg-black/5 dark:bg-white/10 rounded border border-gray-300 dark:border-gray-700">
              ESC
            </kbd>
          </div>

          {/* Quick Engine Indicator */}
          <div className="px-4 py-1.5 bg-[#9B2C2C]/5 dark:bg-[#9B2C2C]/10 border-b border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-between text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#9B2C2C]" />
              {t("Fuse.js 前端轻量全文索引 · 错别字容错 · 零延迟毫秒级响应")}
            </span>
            <span>{searchResults.length} {t("本典籍匹配")}</span>
          </div>

          {/* Results List */}
          <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1.5 no-scrollbar">
            {loading ? (
              <div className="py-12 text-center text-sm text-[#6B655C] dark:text-[#9BA2AA]">
                <div className="w-6 h-6 mx-auto mb-2 border-2 border-[#9B2C2C] border-t-transparent rounded-full animate-spin" />
                {t("正在从墨香书库构建 Fuse.js 索引...")}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#6B655C] dark:text-[#9BA2AA]">
                {t("暂无匹配古籍，请换个关键词尝试")}
              </div>
            ) : (
              searchResults.map(({ item: book }) => (
                <motion.div
                  key={book.id}
                  whileHover={{ scale: 1.01, x: 3 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => {
                    onClose();
                    openReader(book);
                  }}
                  className="flex items-center p-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer transition-colors border border-transparent hover:border-[#9B2C2C]/30"
                >
                  <img
                    src={book.coverUrl || DEFAULT_BOOK_COVER}
                    alt=""
                    className="w-12 h-16 rounded-md object-cover border border-[#E2DDD0] dark:border-[#2E343B] shrink-0 mr-3.5 shadow-xs"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8] truncate">
                        {t(book.title)}
                      </h4>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] shrink-0">
                        {t(book.category)}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] truncate mb-1">
                      <Feather className="w-3 h-3 inline mr-1 text-[#9B2C2C]" />
                      {t(book.authorName)} · {t(book.synopsis || '暂无简介')}
                    </p>
                    <div className="flex items-center gap-1 flex-wrap">
                      {(book.tags || []).slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-1.5 py-0.2 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA]"
                        >
                          {t(tag)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-xs text-[#9B2C2C] dark:text-[#E05D5D] flex items-center gap-1 shrink-0 ml-2">
                    <BookOpen className="w-4 h-4" />
                    <span className="hidden sm:inline">{t("开卷品阅")}</span>
                    <CornerDownLeft className="w-3 h-3 hidden sm:inline" />
                  </div>
                </motion.div>
              ))
            )}
          </div>

          {/* Bottom Footer */}
          <div className="px-4 py-2 border-t border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#6B655C] dark:text-[#9BA2AA] flex items-center justify-between bg-black/5 dark:bg-white/5">
            <span>{t("快捷键: Ctrl + K 随处唤醒 · ESC 关闭")}</span>
            <span className="text-[#9B2C2C]">{t("墨香阁 · 纯前端离线检索")}</span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
