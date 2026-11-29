/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Book,
  fetchBooks,
  saveReadingBookmark,
  followAuthor,
  checkIsFollowing,
  submitCooperationRequest,
  DEFAULT_BOOK_COVER,
  Announcement,
  fetchAnnouncements,
} from '../services/db';
import { useReader } from '../context/ReaderContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { searchBooksWithFuse } from '../services/searchEngine';
import { upsertLocalBookshelfItem } from '../utils/localSessionStore';
import {
  Search,
  BookOpen,
  Bookmark,
  Gem,
  Eye,
  Feather,
  Sparkles,
  Heart,
  MessageSquare,
  CheckCircle2,
  X,
  Send,
  AlertCircle,
  ScrollText,
  Pin,
  Volume2,
  ChevronRight,
  Tag,
  Loader2,
} from 'lucide-react';

export const ExplorePage: React.FC = () => {
  const { openReader } = useReader();
  const { user, userProfile, isCloudAuthenticated, setIsLoginModalOpen } = useAuth();
  const { showToast } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('全部');
  const [selectedTag, setSelectedTag] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [addedShelfMap, setAddedShelfMap] = useState<Record<string, boolean>>({});
  const [addingShelfMap, setAddingShelfMap] = useState<Record<string, boolean>>({});

  // Announcements state
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [showAnnouncementCenter, setShowAnnouncementCenter] = useState<boolean>(false);
  const [annoCategoryFilter, setAnnoCategoryFilter] = useState<string>('全部');

  // Author cooperation modal state
  const [selectedAuthor, setSelectedAuthor] = useState<{ id: string; name: string } | null>(null);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [coopMessage, setCoopMessage] = useState<string>('');
  const [coopSubmitting, setCoopSubmitting] = useState<boolean>(false);
  const [coopFeedback, setCoopFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const categories = ['全部', '仙侠修真', '宫廷权谋', '武侠江湖', '志怪玄奇', '诗意田园', '悬疑断狱'];

  const loadAllBooks = async () => {
    setLoading(true);
    try {
      const data = await fetchBooks();
      setBooks(data);
    } catch (e) {
      console.error('Failed to load books:', e);
      setBooks([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAnnouncements = async () => {
    try {
      const data = await fetchAnnouncements();
      setAnnouncements(data);
    } catch (e) {
      console.error('Failed to load announcements:', e);
    }
  };

  useEffect(() => {
    loadAllBooks();
    loadAnnouncements();
  }, []);

  const popularTags = ['全部', '凡人流', '无敌流', '杀伐果断', '剑修', '宗门种田', '穿越', '气运流', '幕后黑手', '苟道长生', '轻松幽默', '系统'];
  const allTags = Array.from(new Set(['全部', ...popularTags.filter(t => t !== '全部'), ...(books.flatMap(b => b.tags || []))]));
  const { t } = useLanguage();

  const filteredBooks = React.useMemo(() => {
    // 1. Filter by category & tag
    const base = books.filter((b) => {
      const matchesCategory = selectedCategory === '全部' || b.category === selectedCategory;
      const matchesTag = selectedTag === '全部' || (b.tags && b.tags.includes(selectedTag));
      return matchesCategory && matchesTag;
    });

    // 2. Apply Fuse.js fuzzy full-text search with typo tolerance
    if (!searchQuery.trim()) {
      return base;
    }
    return searchBooksWithFuse(base, searchQuery);
  }, [books, selectedCategory, selectedTag, searchQuery]);

  const handleAddToShelf = async (book: Book, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      showToast('请先登录墨香阁后添加至藏书架', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (addingShelfMap[book.id]) return;

    setAddingShelfMap(prev => ({ ...prev, [book.id]: true }));
    try {
      const shelfEntry = {
        userId: user.uid,
        bookId: book.id,
        bookTitle: book.title,
        coverUrl: book.coverUrl,
        authorName: book.authorName,
        lastReadChapterIndex: 1,
        charOffset: 0,
        readPercentage: 0,
      };
      if (isCloudAuthenticated) {
        await saveReadingBookmark(shelfEntry);
        showToast(`已将《${book.title}》收入您的私人藏书阁！`, 'success');
      } else {
        upsertLocalBookshelfItem(user.uid, shelfEntry);
        showToast(`已将《${book.title}》收入当前设备的本地藏书架（登录 Google 账号可跨端同步）`, 'success');
      }
      setAddedShelfMap(prev => ({ ...prev, [book.id]: true }));
      setTimeout(() => {
        setAddedShelfMap(prev => ({ ...prev, [book.id]: false }));
      }, 2500);
    } catch (e) {
      console.error('Add to shelf failed:', e);
      showToast('加入藏书架失败，请重试', 'error');
    } finally {
      setAddingShelfMap(prev => ({ ...prev, [book.id]: false }));
    }
  };

  // Open Author Profile / Cooperation Modal
  const handleOpenAuthorModal = async (authorId: string, authorName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedAuthor({ id: authorId, name: authorName });
    setCoopFeedback(null);
    setCoopMessage('');
    if (user && isCloudAuthenticated) {
      const following = await checkIsFollowing(user.uid, authorId);
      setIsFollowing(following);
    } else {
      setIsFollowing(false);
    }
  };

  const handleFollowAuthor = async () => {
    if (!user || !selectedAuthor) return;
    if (!isCloudAuthenticated) {
      setCoopFeedback({
        type: 'error',
        msg: '本地体验模式暂不支持关注作者，请使用 Google 官方账号登录后使用云端社交功能。',
      });
      return;
    }
    try {
      await followAuthor(user.uid, selectedAuthor.id);
      setIsFollowing(true);
      setCoopFeedback({ type: 'success', msg: `已成功关注作者「${selectedAuthor.name}」！现可向其递交合作信笺。` });
    } catch (err: any) {
      setCoopFeedback({ type: 'error', msg: err.message || '关注失败' });
    }
  };

  const handleSendCooperation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedAuthor) return;
    if (!isCloudAuthenticated) {
      setCoopFeedback({
        type: 'error',
        msg: '本地体验模式暂不支持飞鸽传书，请使用 Google 官方账号登录后递交合作信笺。',
      });
      return;
    }
    if (!coopMessage.trim()) return;

    setCoopSubmitting(true);
    setCoopFeedback(null);
    try {
      await submitCooperationRequest({
        authorId: selectedAuthor.id,
        readerId: user.uid,
        readerName: userProfile?.displayName || user.displayName || '文雅客',
        message: coopMessage.trim(),
      });
      setCoopFeedback({ type: 'success', msg: '合作信笺已通过飞鸽传书安全递交作者，请静候回复！' });
      setCoopMessage('');
    } catch (err: any) {
      setCoopFeedback({ type: 'error', msg: err.message || '递交失败' });
    } finally {
      setCoopSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Classical Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD0] dark:border-[#2E343B] bg-gradient-to-r from-[#F2EFE5] via-[#F8F5EC] to-[#F2EFE5] dark:from-[#1A1E24] dark:via-[#141619] dark:to-[#1A1E24] shadow-sm p-6 sm:p-10">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#9B2C2C]/10 border border-[#9B2C2C]/30 text-xs text-[#9B2C2C] dark:text-[#E05D5D] font-serif">
            <Sparkles className="w-3.5 h-3.5" />
            <span>字趣墨香 · 全局古风网文与文人创作空间</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8] leading-tight font-serif">
            一砚清墨染云海，半卷丹青写长生
          </h1>
          <p className="text-xs sm:text-sm text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
            生产级跨平台架构，内置虚拟断页计算器、AES-GCM 离线版权保护、连续签到灵石钻石与 0 抽成创作者打赏生态。
          </p>
        </div>

        {/* Search Bar */}
        <div className="mt-6 max-w-lg relative">
          <input
            type="text"
            placeholder="搜索书名、作者或关键词/标签..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-xs sm:text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] shadow-xs"
          />
          <Search className="w-4 h-4 text-[#6B655C] dark:text-[#9BA2AA] absolute left-3.5 top-3" />
        </div>
      </div>

      {/* Platform Announcements Bulletin Bar */}
      {announcements.length > 0 && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/15 via-[#F8F5EC] to-[#D4AF37]/10 dark:from-[#D4AF37]/10 dark:via-[#1D2126] dark:to-[#D4AF37]/5 border border-[#D4AF37]/40 shadow-xs">
          <div className="flex items-center space-x-2.5 overflow-hidden flex-1 mr-3">
            <div className="flex items-center justify-center w-7 h-7 rounded-full bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] shrink-0 border border-[#D4AF37]/40">
              <Volume2 className="w-3.5 h-3.5" />
            </div>
            <span className="text-[11px] font-bold font-serif px-2 py-0.5 rounded bg-[#9B2C2C] text-white shrink-0">
              阁内通告
            </span>
            {announcements[0]?.isPinned && (
              <span className="text-[10px] font-serif px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] border border-[#D4AF37]/40 shrink-0 flex items-center space-x-0.5">
                <Pin className="w-2.5 h-2.5" />
                <span>置顶</span>
              </span>
            )}
            <button
              onClick={() => {
                setSelectedAnnouncement(announcements[0]);
                setShowAnnouncementCenter(true);
              }}
              className="text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] hover:text-[#9B2C2C] dark:hover:text-[#E05D5D] truncate text-left transition-colors cursor-pointer"
            >
              {announcements[0]?.title}
            </button>
          </div>

          <button
            onClick={() => setShowAnnouncementCenter(true)}
            className="text-[11px] font-serif text-[#9B2C2C] dark:text-[#E05D5D] hover:underline shrink-0 flex items-center space-x-0.5 cursor-pointer font-bold"
          >
            <span>全部布告 ({announcements.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Category Pills Filter */}
      <div className="space-y-3">
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-serif tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#9B2C2C] text-white shadow-sm font-bold'
                  : 'bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Tags Filter Bar */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
          <div className="flex items-center space-x-1 text-xs font-serif text-[#6B655C] dark:text-[#9BA2AA] shrink-0 pr-1">
            <Tag className="w-3 h-3 text-[#9B2C2C] dark:text-[#E05D5D]" />
            <span>流派标签：</span>
          </div>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1 rounded-full text-[11px] font-serif tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                selectedTag === tag
                  ? 'bg-[#2C2C2C] text-white dark:bg-[#E2DFD8] dark:text-[#141619] shadow-xs font-bold'
                  : 'bg-white/80 dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
              }`}
            >
              {tag === '全部' ? '全部流派' : `#${tag}`}
            </button>
          ))}
        </div>
      </div>

      {/* Books Grid */}
      {loading ? (
        <div className="py-24 text-center text-sm text-[#6B655C] dark:text-[#9BA2AA] animate-pulse font-serif">
          墨香盈袖，正在自藏书楼翻阅古卷...
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="py-24 text-center space-y-4 bg-[#F2EFE5]/40 dark:bg-[#1D2126]/40 border border-dashed border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-8 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mx-auto flex items-center justify-center font-bold text-2xl font-serif border border-[#9B2C2C]/20 shadow-xs">
            待
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] tracking-widest">
              暂无作品，静候佳作
            </h3>
            <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed max-w-sm mx-auto">
              天地虚旷，长卷初展。墨客名士尚未登楼著书，静候四方才子挥毫泼墨。
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center space-x-3">
            {selectedCategory !== '全部' || searchQuery ? (
              <button
                onClick={() => {
                  setSelectedCategory('全部');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif text-[#6B655C] hover:bg-black/5 cursor-pointer"
              >
                重置分类筛选
              </button>
            ) : null}
            <button
              onClick={() => {
                window.location.hash = '#/author-studio';
              }}
              className="px-5 py-2.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer inline-flex items-center space-x-1.5"
            >
              <Feather className="w-3.5 h-3.5" />
              <span>登阁著书 (成为创作者)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredBooks.map((book) => (
            <motion.div
              key={book.id}
              layout
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 350, damping: 25 }}
              onClick={() => openReader(book)}
              className="group bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl overflow-hidden hover:shadow-lg hover:border-[#9B2C2C]/50 transition-colors duration-300 flex flex-col justify-between cursor-pointer"
            >
              <div>
                {/* Book Cover Banner with Category Badge */}
                <div className="relative h-48 w-full overflow-hidden bg-black/5">
                  <img
                    src={book.coverUrl || DEFAULT_BOOK_COVER}
                    alt={book.title}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = DEFAULT_BOOK_COVER;
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex items-center space-x-1.5">
                    <span className="text-[10px] px-2 py-0.5 rounded bg-black/60 text-white backdrop-blur-xs font-serif">
                      {book.category}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#9B2C2C]/80 text-white backdrop-blur-xs font-serif">
                      {book.status === 'ongoing' ? '连载中' : '全本完结'}
                    </span>
                  </div>
                  <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] flex items-center space-x-1 backdrop-blur-xs">
                    <Gem className="w-3 h-3 text-[#D4AF37]" />
                    <span>获赏 {book.rewardDiamonds} 灵石</span>
                  </div>
                </div>

                {/* Book Content Summary */}
                <div className="p-4 space-y-2">
                  <h3 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8] group-hover:text-[#9B2C2C] dark:group-hover:text-[#E05D5D] transition-colors truncate font-serif">
                    {book.title}
                  </h3>

                  <div className="flex items-center justify-between text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    <button
                      onClick={(e) => handleOpenAuthorModal(book.authorId, book.authorName, e)}
                      className="hover:text-[#9B2C2C] dark:hover:text-[#E05D5D] flex items-center space-x-1 cursor-pointer font-serif"
                    >
                      <Feather className="w-3.5 h-3.5 text-[#9B2C2C]" />
                      <span>{book.authorName}</span>
                    </button>
                    <div className="flex items-center space-x-3 text-[11px]">
                      <span className="flex items-center space-x-0.5">
                        <Eye className="w-3 h-3" />
                        <span>{book.viewsCount}</span>
                      </span>
                      <span>{book.totalWords} 字</span>
                    </div>
                  </div>

                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] line-clamp-3 leading-relaxed">
                    {book.synopsis}
                  </p>

                  {book.tags && book.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1.5">
                      {book.tags.slice(0, 4).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTag(tag);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-[#9B2C2C]/5 dark:bg-[#9B2C2C]/20 border border-[#9B2C2C]/20 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C] hover:text-white transition-colors cursor-pointer"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="p-4 pt-0 border-t border-[#E2DDD0]/50 dark:border-[#2E343B]/50 mt-2 flex items-center justify-between">
                <button
                  onClick={(e) => handleAddToShelf(book, e)}
                  disabled={addingShelfMap[book.id] || addedShelfMap[book.id]}
                  className={`text-xs px-3 py-1.5 rounded border transition-colors flex items-center space-x-1 cursor-pointer disabled:opacity-60 ${
                    addedShelfMap[book.id]
                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/40'
                      : 'border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {addingShelfMap[book.id] ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9B2C2C]" />
                      <span>入架中...</span>
                    </>
                  ) : addedShelfMap[book.id] ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>已入书架</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>入书架</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => openReader(book)}
                  className="text-xs px-4 py-1.5 rounded bg-[#9B2C2C] text-white hover:bg-[#822020] transition-colors flex items-center space-x-1 cursor-pointer font-serif tracking-wider shadow-xs"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>开卷品阅</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Author Cooperation & Follow Modal */}
      <AnimatePresence>
        {selectedAuthor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-xl shadow-2xl p-6 overflow-hidden"
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#9B2C2C]" />

              <button
                onClick={() => setSelectedAuthor(null)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

            <div className="text-center mb-5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mb-2 border border-[#9B2C2C]/30">
                <Feather className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                作者 · {selectedAuthor.name}
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 font-serif">
                墨香阁入驻翰林学士 · 接受墨客关注与合作信笺
              </p>
            </div>

            {/* Action Buttons: Follow & Visit Full Profile */}
            <div className="flex items-center justify-center space-x-3 mb-5">
              <button
                onClick={handleFollowAuthor}
                disabled={isFollowing}
                className={`px-4 py-2 rounded-full text-xs font-serif tracking-wider flex items-center space-x-1.5 transition-all shadow-xs cursor-pointer ${
                  isFollowing
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 cursor-default'
                    : 'bg-[#9B2C2C] text-white hover:bg-[#822020]'
                }`}
              >
                {isFollowing ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>已关注作者</span>
                  </>
                ) : (
                  <>
                    <Heart className="w-4 h-4" />
                    <span>关注作者</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  window.location.hash = `#/author/${selectedAuthor.id}`;
                  setSelectedAuthor(null);
                }}
                className="px-4 py-2 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer flex items-center space-x-1"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>进入作者个人主页</span>
              </button>
            </div>

            {/* Cooperation Form */}
            <form onSubmit={handleSendCooperation} className="space-y-3">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  递交合作申请书札 / 留言：
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  required
                  placeholder={
                    isFollowing
                      ? '请陈述您的合作构想（如联名连载、插画题跋、文墨研讨等）...'
                      : '墨香礼制：需先点击上方「关注作者」，方可开启私信合作'
                  }
                  disabled={!isFollowing}
                  value={coopMessage}
                  onChange={(e) => setCoopMessage(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] resize-none disabled:opacity-50"
                />
              </div>

              {coopFeedback && (
                <div
                  className={`p-2.5 rounded text-xs flex items-center space-x-2 ${
                    coopFeedback.type === 'success'
                      ? 'bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300'
                  }`}
                >
                  {coopFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{coopFeedback.msg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!isFollowing || coopSubmitting || !coopMessage.trim()}
                className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white font-serif text-xs flex items-center justify-center space-x-2 tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-40"
              >
                {coopSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    <span>信笺飞鸽呈递中，请稍候...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>正式递交合作请柬</span>
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Announcement Board Modal */}
    <AnimatePresence>
      {showAnnouncementCenter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
            onClick={() => {
              setShowAnnouncementCenter(false);
              setSelectedAnnouncement(null);
            }}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 15 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="relative w-full max-w-2xl bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#D4AF37]/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Classical Header */}
              <div className="p-4 sm:p-5 border-b border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#141619] flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] border border-[#D4AF37]/40">
                    <ScrollText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] tracking-wider">
                      墨香阁 · 掌印司通告台
                    </h3>
                    <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif">
                      阁内大事记、版本变动及翰林雅集活动宣示
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setShowAnnouncementCenter(false);
                    setSelectedAnnouncement(null);
                  }}
                  className="p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Category Filter Pills */}
              <div className="px-4 py-2 bg-black/[0.02] dark:bg-white/[0.02] border-b border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center space-x-1.5 overflow-x-auto scrollbar-none">
                {['全部', 'notice:要闻', 'activity:活动', 'update:更新', 'maintenance:维护'].map((item) => {
                  const [catKey, catLabel] = item.includes(':') ? item.split(':') : [item, item];
                  const isSelected = annoCategoryFilter === catKey;
                  return (
                    <button
                      key={catKey}
                      onClick={() => setAnnoCategoryFilter(catKey)}
                      className={`px-3 py-1 rounded-full text-[11px] font-serif tracking-wider transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#9B2C2C] text-white shadow-xs font-bold'
                          : 'text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      {catLabel}
                    </button>
                  );
                })}
              </div>

              {/* Body Content */}
              <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                {selectedAnnouncement ? (
                  /* Detail View of an announcement */
                  <div className="space-y-4">
                    <button
                      onClick={() => setSelectedAnnouncement(null)}
                      className="text-xs font-serif text-[#9B2C2C] dark:text-[#E05D5D] hover:underline flex items-center space-x-1 cursor-pointer"
                    >
                      <span>← 返回通告列表</span>
                    </button>

                    <div className="space-y-2 pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedAnnouncement.isPinned && (
                          <span className="text-[10px] font-serif px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] border border-[#D4AF37]/40 flex items-center space-x-0.5">
                            <Pin className="w-3 h-3" />
                            <span>置顶布告</span>
                          </span>
                        )}
                        <span className="text-[10px] font-serif px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]">
                          {selectedAnnouncement.category === 'activity'
                            ? '阁内活动'
                            : selectedAnnouncement.category === 'update'
                            ? '大版更新'
                            : selectedAnnouncement.category === 'maintenance'
                            ? '停服维护'
                            : '阁务要闻'}
                        </span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif">
                          {selectedAnnouncement.author || '墨香阁掌印司'} ·{' '}
                          {new Date(selectedAnnouncement.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h4 className="text-lg font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] tracking-wide">
                        {selectedAnnouncement.title}
                      </h4>
                    </div>

                    <div className="text-xs sm:text-sm font-serif text-[#2C2C2C] dark:text-[#E2DFD8] leading-relaxed whitespace-pre-wrap bg-[#F2EFE5]/50 dark:bg-[#141619]/50 p-4 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B]">
                      {selectedAnnouncement.content}
                    </div>
                  </div>
                ) : (
                  /* List View of announcements */
                  <div className="space-y-2.5">
                    {announcements
                      .filter((a) => annoCategoryFilter === '全部' || a.category === annoCategoryFilter)
                      .map((ann) => (
                        <div
                          key={ann.id}
                          onClick={() => setSelectedAnnouncement(ann)}
                          className="p-3.5 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] hover:border-[#9B2C2C]/50 transition-colors cursor-pointer space-y-1.5 group"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              {ann.isPinned && (
                                <span className="text-[10px] font-serif px-1.5 py-0.2 rounded bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] border border-[#D4AF37]/40 flex items-center space-x-0.5">
                                  <Pin className="w-2.5 h-2.5" />
                                  <span>置顶</span>
                                </span>
                              )}
                              <span className="text-[10px] font-serif px-1.5 py-0.2 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]">
                                {ann.category === 'activity'
                                  ? '活动'
                                  : ann.category === 'update'
                                  ? '更新'
                                  : ann.category === 'maintenance'
                                  ? '维护'
                                  : '要闻'}
                              </span>
                              <h4 className="text-xs sm:text-sm font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] group-hover:text-[#9B2C2C] transition-colors truncate">
                                {ann.title}
                              </h4>
                            </div>
                            <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] font-serif shrink-0 ml-2">
                              {new Date(ann.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] line-clamp-2 leading-relaxed">
                            {ann.content}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
