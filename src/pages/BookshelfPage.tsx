/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useReader } from '../context/ReaderContext';
import { useToast } from '../context/ToastContext';
import { BookshelfItem, getUserBookshelf, fetchBookById, fetchChapters, saveReadingBookmark, DEFAULT_BOOK_COVER } from '../services/db';
import { getAllLocalProgress } from '../services/offlineStorage';
import { getLocalBookshelf, upsertLocalBookshelfItem } from '../utils/localSessionStore';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isChapterDownloaded } from '../utils/cryptoVault';
import {
  Library,
  BookOpen,
  Download,
  Upload,
  CheckCircle2,
  Trash2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileJson,
  User,
  Search,
  X,
} from 'lucide-react';
import Fuse from 'fuse.js';
import { useLanguage } from '../context/LanguageContext';

export const BookshelfPage: React.FC<{ onExplore: () => void }> = ({ onExplore }) => {
  const { user, isCloudAuthenticated, setIsLoginModalOpen } = useAuth();
  const { openReader } = useReader();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [shelfItems, setShelfItems] = useState<BookshelfItem[]>([]);
  const [shelfSearchQuery, setShelfSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [offlineStatusMap, setOfflineStatusMap] = useState<Record<string, boolean>>({});

  const filteredShelfItems = React.useMemo(() => {
    if (!shelfSearchQuery.trim()) return shelfItems;
    const fuse = new Fuse(shelfItems, {
      keys: ['bookTitle', 'authorName'],
      threshold: 0.38,
    });
    return fuse.search(shelfSearchQuery.trim()).map((r) => r.item);
  }, [shelfItems, shelfSearchQuery]);

  const loadShelf = async () => {
    if (!user) return;
    setLoading(true);
    try {
      let items: BookshelfItem[];
      if (isCloudAuthenticated) {
        items = await getUserBookshelf(user.uid);
      } else {
        const localShelf = getLocalBookshelf(user.uid);
        const progressList = await getAllLocalProgress();
        const byBook = new Map<string, BookshelfItem>();
        localShelf.forEach((it) => byBook.set(it.bookId, it));
        progressList.forEach((p) => {
          if (!byBook.has(p.bookId)) {
            byBook.set(p.bookId, {
              id: `${user.uid}_${p.bookId}`,
              userId: user.uid,
              bookId: p.bookId,
              bookTitle: p.bookTitle,
              coverUrl: '',
              authorName: '墨香佳作',
              lastReadChapterIndex: p.chapterIndex || 1,
              charOffset: p.charOffset || 0,
              readPercentage: p.progressPercent || 0,
              updatedAt: p.updatedAt,
            });
          }
        });
        items = Array.from(byBook.values());
      }
      setShelfItems(items);

      // Check offline cached status for each book
      const statusMap: Record<string, boolean> = {};
      for (const it of items) {
        const isOffline = await isChapterDownloaded(it.bookId, `chap_${it.lastReadChapterIndex}`);
        statusMap[it.bookId] = isOffline;
      }
      setOfflineStatusMap(statusMap);
    } catch (e) {
      console.error('Failed to load bookshelf:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShelf();
  }, [user, isCloudAuthenticated]);

  const handleContinueReading = async (item: BookshelfItem) => {
    const book = await fetchBookById(item.bookId);
    if (!book) return;

    const chapters = await fetchChapters(item.bookId);
    const targetChap = chapters.find(c => c.chapterIndex === item.lastReadChapterIndex) || chapters[0];

    openReader(book, targetChap, item.charOffset || 0);
  };

  // Export Bookshelf and History as JSON (cross-platform: Capacitor Native / Desktop Save As / Web Blob)
  const handleExportJSON = async () => {
    if (shelfItems.length === 0) {
      showToast('书架空空如也，尚无可导出的典籍', 'info');
      return;
    }

    const jsonText = JSON.stringify(shelfItems, null, 2);
    const filename = `moxiang_bookshelf_backup_${Date.now()}.json`;

    // 1. Capacitor Native (Android / iOS): Write UTF-8 .json into native cache and invoke system Share/Save sheet
    if (Capacitor.isNativePlatform()) {
      try {
        const writeRes = await Filesystem.writeFile({
          path: filename,
          data: jsonText,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        });

        try {
          await Filesystem.writeFile({
            path: `moxiangge_exports/${filename}`,
            data: jsonText,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
            recursive: true,
          });
        } catch {
          // App sandbox mirror backup is optional
        }

        try {
          await Share.share({
            title: filename,
            files: [writeRes.uri],
            dialogTitle: '导出或保存书架备份 (.json)',
          });
          showToast(`已备好《${filename}》，请在系统面板中选择保存位置或分享应用`, 'success');
        } catch (shareErr: unknown) {
          const shareMsg = String((shareErr as { message?: string })?.message || '').toLowerCase();
          if (shareMsg.includes('cancel') || shareMsg.includes('dismiss')) {
            showToast(`已取消分享，书架备份副本已暂存应用目录：${filename}`, 'info');
          } else {
            showToast(`书架备份已写入设备缓存：${filename}`, 'success');
          }
        }
      } catch (nativeErr: unknown) {
        console.error('Native json export error:', nativeErr);
        showToast(
          `移动端导出失败：${(nativeErr as { message?: string })?.message || '文件系统权限异常'}`,
          'error'
        );
      }
      return;
    }

    // 2. Desktop / Chromium browsers supporting File System Access API (Save As dialog)
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const winWithPicker = window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName: string;
        types: { description: string; accept: Record<string, string[]> }[];
      }) => Promise<{
        createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
      }>;
    };

    if (typeof winWithPicker.showSaveFilePicker === 'function') {
      try {
        const handle = await winWithPicker.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: '墨香阁书架备份 (.json)', accept: { 'application/json': ['.json'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        showToast('书架卷宗已成功导出至本地 JSON 备份文件！', 'success');
        return;
      } catch (pickerErr: unknown) {
        if ((pickerErr as { name?: string })?.name === 'AbortError') {
          showToast('已取消保存', 'info');
          return;
        }
        // Fall through to Blob anchor download on unsupported/blocked picker contexts
      }
    }

    // 3. Universal Web / PWA / Desktop WebView Blob download fallback (delayed revoke prevents WebKit abort)
    try {
      const url = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = url;
      downloadAnchor.download = filename;
      downloadAnchor.style.display = 'none';
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('书架卷宗已成功导出至本地 JSON 备份文件！', 'success');
    } catch (dlErr: unknown) {
      showToast(`导出失败：${(dlErr as { message?: string })?.message || '请稍后重试'}`, 'error');
    }
  };

  // Import Bookshelf from JSON
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const imported = JSON.parse(evt.target?.result as string);
        if (Array.isArray(imported)) {
          for (const item of imported) {
            if (item.bookId && item.bookTitle) {
              const entry = {
                userId: user.uid,
                bookId: item.bookId,
                bookTitle: item.bookTitle,
                coverUrl: item.coverUrl || '',
                authorName: item.authorName || '青莲散人',
                lastReadChapterIndex: item.lastReadChapterIndex || 1,
                charOffset: item.charOffset || 0,
                readPercentage: item.readPercentage || 0,
              };
              if (isCloudAuthenticated) {
                await saveReadingBookmark(entry);
              } else {
                upsertLocalBookshelfItem(user.uid, entry);
              }
            }
          }
          await loadShelf();
          showToast(
            isCloudAuthenticated
              ? '书架数据已成功导入并对齐云端！'
              : '书架数据已成功导入当前设备的本地书架！',
            'success'
          );
        }
      } catch (err) {
        showToast('导入失败，文件格式有误', 'error');
      }
    };
    reader.readAsText(file);
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4 font-serif">
        <Library className="w-16 h-16 mx-auto text-[#6B655C]/40 mb-2" />
        <h2 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
          客官尚未录名入阁
        </h2>
        <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] max-w-md mx-auto leading-relaxed">
          登录墨香阁后，即可开启个人专属藏书架，支持阅读断页记忆与原生 AES-GCM 离线加密存储。
        </p>
        <button
          onClick={() => setIsLoginModalOpen(true)}
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-md transition-all cursor-pointer"
        >
          <User className="w-4 h-4" />
          <span>立即登录墨香阁</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Bookshelf Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div>
          <div className="flex items-center space-x-2">
            <Library className="w-6 h-6 text-[#9B2C2C] dark:text-[#E05D5D]" />
            <h1 className="text-2xl font-bold tracking-wider font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
              我的藏书阁
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif">
              共 {shelfItems.length} 部典籍
            </span>
          </div>
          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 font-serif">
            绝对字符偏移锚点 · 永不丢失阅读进度 · AES-GCM 原生版权密文存储
          </p>
        </div>

        {/* Data Portability: Export / Import JSON & Search */}
        <div className="flex items-center flex-wrap gap-2">
          {/* Fuse.js Shelf Search Bar */}
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[#9B2C2C] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={shelfSearchQuery}
              onChange={(e) => setShelfSearchQuery(e.target.value)}
              placeholder="搜藏书阁典籍或作者..."
              className="pl-8 pr-7 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] bg-white/40 dark:bg-black/20 text-xs text-[#2C2C2C] dark:text-[#E2DFD8] placeholder-[#9BA2AA] focus:outline-none focus:border-[#9B2C2C] w-40 sm:w-48"
            />
            {shelfSearchQuery && (
              <button
                onClick={() => setShelfSearchQuery('')}
                className="absolute right-2 text-gray-400 hover:text-black dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <label className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>导入书架</span>
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>

          <button
            onClick={handleExportJSON}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            title="一键导出书架与进度 JSON 备份"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出备份</span>
          </button>
        </div>
      </div>

      {/* Shelf Content */}
      {loading ? (
        <div className="py-24 text-center text-sm text-[#6B655C] dark:text-[#9BA2AA] animate-pulse font-serif">
          正在自青案木架取阅书卷...
        </div>
      ) : filteredShelfItems.length === 0 ? (
        <div className="py-24 text-center space-y-4 bg-[#F2EFE5]/40 dark:bg-[#1D2126]/40 border border-dashed border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-8 max-w-xl mx-auto font-serif">
          <div className="w-16 h-16 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mx-auto flex items-center justify-center font-bold text-2xl border border-[#9B2C2C]/20 shadow-xs">
            藏
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8] tracking-widest">
              {shelfSearchQuery ? '未找到匹配典籍' : '暂无作品，静候佳作'}
            </h3>
            <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] max-w-sm mx-auto leading-relaxed">
              {shelfSearchQuery
                ? '在藏书架中未能匹配到相关书名或作者，可尝试精简关键字。'
                : '书案空空，尚未藏书。藏书楼内若有新卷登楼，客官可随时移步开卷入阁。'}
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={shelfSearchQuery ? () => setShelfSearchQuery('') : onExplore}
              className="px-6 py-2.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer inline-flex items-center space-x-1.5"
            >
              <BookOpen className="w-4 h-4" />
              <span>{shelfSearchQuery ? '清空搜索词' : '前往藏书楼挑选'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredShelfItems.map((item) => (
            <motion.div
              key={item.id}
              layout
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl overflow-hidden hover:shadow-lg hover:border-[#9B2C2C]/50 transition-colors flex flex-col justify-between"
            >
              <div className="p-4 flex space-x-4">
                <img
                  src={item.coverUrl || DEFAULT_BOOK_COVER}
                  alt={item.bookTitle}
                  className="w-20 h-28 object-cover rounded-md shadow-xs shrink-0"
                />

                <div className="flex-1 space-y-1.5 overflow-hidden">
                  <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] truncate">
                    {t(item.bookTitle)}
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    著作者：{t(item.authorName)}
                  </p>
                  <p className="text-xs text-[#9B2C2C] dark:text-[#E05D5D] font-medium">
                    读至：第 {item.lastReadChapterIndex} 章
                  </p>
                  <div className="flex items-center space-x-2 text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                    <span>进度 {item.readPercentage}%</span>
                    <span>(字符 {item.charOffset})</span>
                  </div>

                  {/* Offline Encryption Status Tag */}
                  {offlineStatusMap[item.bookId] && (
                    <span className="inline-flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      <ShieldCheck className="w-3 h-3" />
                      <span>AES-GCM 已加密离线</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Progress Bar & Continue Reading Action */}
              <div className="px-4 py-3 bg-black/5 dark:bg-white/5 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-between">
                <div className="w-1/2 bg-black/10 dark:bg-white/10 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#9B2C2C] h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(4, item.readPercentage)}%` }}
                  />
                </div>

                <button
                  onClick={() => handleContinueReading(item)}
                  className="text-xs px-3 py-1.5 rounded bg-[#9B2C2C] hover:bg-[#822020] text-white flex items-center space-x-1 font-serif tracking-wider shadow-xs cursor-pointer"
                >
                  <span>继续研读</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
