/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  UserProfile,
  Book,
  getUserProfile,
  fetchBooks,
  fetchAuthorStats,
  checkIsFollowing,
  followAuthor,
  unfollowAuthor,
  submitCooperationRequest,
  fetchChapters,
  DEFAULT_SCHOLAR_AVATAR,
  DEFAULT_BOOK_COVER,
} from '../services/db';
import { useAuth } from '../context/AuthContext';
import { useReader } from '../context/ReaderContext';
import { useToast } from '../context/ToastContext';
import { copyTextWithFallback } from '../utils/clipboard';
import {
  Feather,
  Heart,
  MessageSquare,
  BookOpen,
  Award,
  Sparkles,
  Calendar,
  CheckCircle2,
  Send,
  Eye,
  Gem,
  Share2,
  ArrowLeft,
  ScrollText,
  UserCheck,
  UserPlus,
  AlertCircle,
  X,
} from 'lucide-react';

interface AuthorProfilePageProps {
  authorId: string;
  onBack?: () => void;
}

export const AuthorProfilePage: React.FC<AuthorProfilePageProps> = ({ authorId, onBack }) => {
  const { user, userProfile, isCloudAuthenticated, setIsLoginModalOpen } = useAuth();
  const { openReader } = useReader();
  const { showToast } = useToast();

  const [authorProfile, setAuthorProfile] = useState<UserProfile | null>(null);
  const [authorWorks, setAuthorWorks] = useState<Book[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'works' | 'collections'>('works');

  // Stats
  const [stats, setStats] = useState<{
    worksCount: number;
    draftsCount: number;
    totalTips: number;
    followersCount: number;
    followingCount: number;
  }>({
    worksCount: 0,
    draftsCount: 0,
    totalTips: 0,
    followersCount: 0,
    followingCount: 0,
  });

  // Follow state
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [followProcessing, setFollowProcessing] = useState<boolean>(false);

  // Cooperation message modal
  const [showCoopModal, setShowCoopModal] = useState<boolean>(false);
  const [coopMessage, setCoopMessage] = useState<string>('');
  const [coopSubmitting, setCoopSubmitting] = useState<boolean>(false);
  const [coopFeedback, setCoopFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const loadAuthorData = async () => {
    setLoading(true);
    try {
      // 1. Fetch user profile
      const prof = await getUserProfile(authorId);
      setAuthorProfile(prof);

      // 2. Fetch all books by this author
      const allBooks = await fetchBooks();
      const works = allBooks.filter((b) => b.authorId === authorId);
      setAuthorWorks(works);

      // 3. Fetch author stats
      const st = await fetchAuthorStats(authorId);
      setStats({
        ...st,
        worksCount: works.length,
      });

      // 4. Check following
      if (user) {
        const following = await checkIsFollowing(user.uid, authorId);
        setIsFollowing(following);
      }
    } catch (err) {
      console.error('Failed to load author profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuthorData();
  }, [authorId, user]);

  const handleToggleFollow = async () => {
    if (!user) {
      showToast('请先登录墨香阁后关注作者', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (!isCloudAuthenticated) {
      showToast('本地体验模式暂不支持关注作者，请使用 Google 官方账号登录后使用云端社交。', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (user.uid === authorId) {
      showToast('无法关注自己哦', 'info');
      return;
    }

    setFollowProcessing(true);
    try {
      if (isFollowing) {
        await unfollowAuthor(user.uid, authorId);
        setIsFollowing(false);
        setStats((prev) => ({ ...prev, followersCount: Math.max(0, prev.followersCount - 1) }));
        showToast(`已取消关注作者「${authorProfile?.displayName || '文人'}」`, 'info');
      } else {
        await followAuthor(user.uid, authorId);
        setIsFollowing(true);
        setStats((prev) => ({ ...prev, followersCount: prev.followersCount + 1 }));
        showToast(`已关注作者「${authorProfile?.displayName || '文人'}」！现可向其递交合作信笺。`, 'success');
      }
    } catch (err: any) {
      showToast('操作失败：' + (err.message || '系统错误'), 'error');
    } finally {
      setFollowProcessing(false);
    }
  };

  const handleSendCooperation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    if (!isCloudAuthenticated) {
      showToast('本地体验模式暂不支持递交合作书札，请使用 Google 官方账号登录后操作。', 'info');
      setIsLoginModalOpen(true);
      return;
    }
    if (!coopMessage.trim()) return;

    setCoopSubmitting(true);
    setCoopFeedback(null);
    try {
      await submitCooperationRequest({
        authorId,
        readerId: user.uid,
        readerName: userProfile?.displayName || user.displayName || '文雅客',
        message: coopMessage.trim(),
      });
      setCoopFeedback({
        type: 'success',
        msg: '合作书札已通过飞鸽传书妥善呈递作者，请留意系统通知！',
      });
      setCoopMessage('');
      setTimeout(() => {
        setShowCoopModal(false);
        setCoopFeedback(null);
      }, 2500);
    } catch (err: any) {
      setCoopFeedback({ type: 'error', msg: err.message || '递交失败' });
    } finally {
      setCoopSubmitting(false);
    }
  };

  const handleOpenBook = async (book: Book) => {
    const chapters = await fetchChapters(book.id);
    const firstChapter = chapters[0];
    openReader(book, firstChapter, 0);
  };

  const handleShare = async () => {
    const copied = await copyTextWithFallback(window.location.href);
    if (copied) {
      showToast('作者主页链接已复制至剪贴板！', 'success');
    } else {
      showToast('当前环境剪贴板写入受限，请手动复制当前页面链接', 'warning');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-24 text-center space-y-4 font-serif">
        <div className="w-12 h-12 rounded-full border-2 border-[#9B2C2C] border-t-transparent animate-spin mx-auto" />
        <p className="text-sm text-[#6B655C] dark:text-[#9BA2AA] tracking-widest">
          正在查阅翰林文籍卷宗...
        </p>
      </div>
    );
  }

  const penName = authorProfile?.displayName || '翰林文人';
  const bio = authorProfile?.bio || '墨香幽远，浮生如梦。以笔为剑，绘尽人间风华。';
  const isMe = user?.uid === authorId;

  // Categories/Collections grouped
  const categoriesMap = authorWorks.reduce((acc, b) => {
    acc[b.category] = (acc[b.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 font-serif">
      {/* Top Back and Navigation Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack ? onBack : () => (window.location.hash = '#/explore')}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>返回藏书楼</span>
        </button>

        <button
          onClick={handleShare}
          className="flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          title="分享作者主页"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>分享名帖</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 1. Header Banner & Identity Card                         */}
      {/* ======================================================== */}
      <div className="relative rounded-2xl overflow-hidden border border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#1A1E24] shadow-md">
        {/* Classical Pattern Top Banner */}
        <div className="h-32 sm:h-44 bg-gradient-to-r from-[#9B2C2C] via-[#7A2222] to-[#5C1A1A] relative overflow-hidden flex items-end p-6">
          <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
          <div className="absolute top-4 right-6 text-white/20 text-6xl font-serif font-black select-none">
            墨香翰林
          </div>
        </div>

        {/* Profile Card Body */}
        <div className="px-6 sm:px-8 pb-8 pt-0 relative">
          <div className="flex flex-col md:flex-row md:items-end justify-between -mt-16 sm:-mt-20 gap-6">
            {/* Avatar & Badges */}
            <div className="flex flex-col sm:flex-row items-center sm:items-end space-y-4 sm:space-y-0 sm:space-x-6 text-center sm:text-left">
              <div className="relative group shrink-0">
                <img
                  src={authorProfile?.avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                  alt={penName}
                  className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl object-cover border-4 border-[#F8F5EC] dark:border-[#1A1E24] shadow-xl bg-white"
                />
                <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#9B2C2C] text-white flex items-center justify-center font-bold text-xs shadow-md border-2 border-white dark:border-[#1A1E24]">
                  印
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                    {penName}
                  </h1>

                  {/* Badges */}
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] border border-[#9B2C2C]/30 font-medium">
                    <Award className="w-3.5 h-3.5" />
                    <span>平台创作者</span>
                  </span>

                  {(authorProfile?.role === 'admin' || authorProfile?.isAuthor) && (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-medium">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>特邀作者</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] max-w-xl leading-relaxed">
                  {bio}
                </p>

                <div className="flex items-center justify-center sm:justify-start space-x-4 text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>入驻墨香：2024年</span>
                  </span>
                  <span>•</span>
                  <span>认证身份：翰林院撰修学士</span>
                </div>
              </div>
            </div>

            {/* Interactive Actions */}
            <div className="flex items-center justify-center sm:justify-end space-x-3 shrink-0">
              {!isMe && (
                <>
                  <button
                    onClick={handleToggleFollow}
                    disabled={followProcessing}
                    className={`px-5 py-2.5 rounded-xl text-xs font-serif tracking-wider flex items-center space-x-2 shadow-sm transition-all cursor-pointer ${
                      isFollowing
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/25'
                        : 'bg-[#9B2C2C] hover:bg-[#822020] text-white shadow-md'
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="w-4 h-4" />
                        <span>已关注作者</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" />
                        <span>关注作者</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      if (!user) {
                        setIsLoginModalOpen(true);
                        return;
                      }
                      if (!isFollowing) {
                        showToast('墨香阁礼制：需先「关注」作者，方可递交合作信笺。', 'info');
                        return;
                      }
                      setShowCoopModal(true);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#9B2C2C]/50 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10 text-xs font-serif tracking-wider flex items-center space-x-1.5 transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>发私信 / 申请合作</span>
                  </button>
                </>
              )}

              {isMe && (
                <button
                  onClick={() => (window.location.hash = '#/author-studio')}
                  className="px-5 py-2.5 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer flex items-center space-x-2"
                >
                  <Feather className="w-4 h-4" />
                  <span>进入作者工作台</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. Stats Dashboard Cards (数据看板卡片)                  */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Published Works */}
        <div className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl p-4 sm:p-5 flex items-center space-x-4 shadow-2xs">
          <div className="w-12 h-12 rounded-xl bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">已发作品数</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-[#2C2C2C] dark:text-[#E2DFD8]">
              {authorWorks.length}
            </span>
          </div>
        </div>

        {/* Drafts count or total words */}
        <div className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl p-4 sm:p-5 flex items-center space-x-4 shadow-2xs">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <ScrollText className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">
              {isMe ? '保存草稿数' : '总著文字数'}
            </span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-[#2C2C2C] dark:text-[#E2DFD8]">
              {isMe
                ? stats.draftsCount
                : `${Math.round(
                    authorWorks.reduce((acc, b) => acc + (b.totalWords || 0), 0) / 1000
                  )}k`}
            </span>
          </div>
        </div>

        {/* Total Tips Received */}
        <div className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl p-4 sm:p-5 flex items-center space-x-4 shadow-2xs">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <Gem className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">获赞与打赏总计</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-[#9B2C2C] dark:text-[#E05D5D]">
              {stats.totalTips} 灵石
            </span>
          </div>
        </div>

        {/* Followers & Following */}
        <div className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl p-4 sm:p-5 flex items-center space-x-4 shadow-2xs">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">粉丝 / 关注</span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-[#2C2C2C] dark:text-[#E2DFD8]">
              {stats.followersCount}{' '}
              <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] font-normal font-serif">
                / {stats.followingCount}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. Works Navigation Tabs                                 */}
      {/* ======================================================== */}
      <div className="border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center space-x-6">
        <button
          onClick={() => setActiveTab('works')}
          className={`pb-3 text-sm font-bold tracking-wider transition-colors relative cursor-pointer ${
            activeTab === 'works'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D]'
              : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
          }`}
        >
          <span>所有作品 ({authorWorks.length})</span>
          {activeTab === 'works' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#9B2C2C] dark:bg-[#E05D5D]" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('collections')}
          className={`pb-3 text-sm font-bold tracking-wider transition-colors relative cursor-pointer ${
            activeTab === 'collections'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D]'
              : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
          }`}
        >
          <span>连载专栏 / 合集 ({Object.keys(categoriesMap).length})</span>
          {activeTab === 'collections' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#9B2C2C] dark:bg-[#E05D5D]" />
          )}
        </button>
      </div>

      {/* ======================================================== */}
      {/* Tab 1: Works List                                        */}
      {/* ======================================================== */}
      {activeTab === 'works' && (
        <div>
          {authorWorks.length === 0 ? (
            /* Classical Empty State */
            <div className="py-20 text-center space-y-4 bg-[#F2EFE5]/50 dark:bg-[#1A1E24]/50 border border-dashed border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-8">
              <div className="w-16 h-16 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mx-auto flex items-center justify-center font-bold text-2xl font-serif">
                待
              </div>
              <h3 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8] tracking-widest">
                暂无作品，静候佳作
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] max-w-sm mx-auto leading-relaxed">
                文案初设，墨砚未干。作者正在构思妙笔华章，静候佳篇问世。
              </p>
              {isMe && (
                <button
                  onClick={() => (window.location.hash = '#/author-studio')}
                  className="px-6 py-2.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs tracking-wider shadow-md transition-all cursor-pointer inline-flex items-center space-x-2"
                >
                  <Feather className="w-3.5 h-3.5" />
                  <span>立即开卷著书</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {authorWorks.map((book) => (
                <div
                  key={book.id}
                  className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl overflow-hidden hover:shadow-xl hover:border-[#9B2C2C]/50 transition-all flex flex-col justify-between group"
                >
                  <div className="p-5 flex space-x-4">
                    <img
                      src={book.coverUrl || DEFAULT_BOOK_COVER}
                      alt={book.title}
                      className="w-24 h-32 object-cover rounded-md shadow-xs shrink-0 group-hover:scale-102 transition-transform duration-300"
                    />

                    <div className="flex-1 space-y-2 overflow-hidden">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] border border-[#9B2C2C]/20 shrink-0">
                          {book.category}
                        </span>
                        <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                          {book.status === 'completed' ? '已完结' : '连载中'}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] truncate group-hover:text-[#9B2C2C] dark:group-hover:text-[#E05D5D] transition-colors">
                        {book.title}
                      </h3>

                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] line-clamp-2 leading-relaxed">
                        {book.synopsis || '大衍之数，玄黄未判。一纸素笺，万象森罗。'}
                      </p>

                      <div className="flex items-center space-x-3 text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                        <span>{book.chapterCount || 1} 章节</span>
                        <span>•</span>
                        <span>{Math.round((book.totalWords || 0) / 1000)}k 字</span>
                        <span>•</span>
                        <span className="flex items-center space-x-0.5 text-[#9B2C2C] dark:text-[#E05D5D]">
                          <Gem className="w-2.5 h-2.5" />
                          <span>{book.rewardDiamonds || 0}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3 bg-black/5 dark:bg-white/5 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-between">
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] flex items-center space-x-1">
                      <Eye className="w-3 h-3" />
                      <span>{book.viewsCount || 0} 次翻阅</span>
                    </span>

                    <button
                      onClick={() => handleOpenBook(book)}
                      className="px-4 py-1.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs tracking-wider shadow-xs transition-colors cursor-pointer inline-flex items-center space-x-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>开卷品阅</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* Tab 2: Collections & Serials                             */}
      {/* ======================================================== */}
      {activeTab === 'collections' && (
        <div className="space-y-6">
          {Object.keys(categoriesMap).length === 0 ? (
            <div className="py-20 text-center space-y-4 bg-[#F2EFE5]/50 dark:bg-[#1A1E24]/50 border border-dashed border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-8">
              <h3 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8] tracking-widest">
                暂无专栏合集
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                作者尚未开设分类专栏，静候后续佳作！
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.entries(categoriesMap).map(([category, count]) => (
                <div
                  key={category}
                  className="bg-[#F2EFE5] dark:bg-[#1A1E24] border border-[#E2DDD0] dark:border-[#2E343B] rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="w-10 h-10 rounded-lg bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] flex items-center justify-center font-bold text-lg">
                      {category.slice(0, 1)}
                    </div>
                    <h4 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      {category} 专栏
                    </h4>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                      已收录该系列精品典籍共 {count} 部，点击查看收录作品。
                    </p>
                  </div>

                  <button
                    onClick={() => setActiveTab('works')}
                    className="text-xs text-[#9B2C2C] dark:text-[#E05D5D] hover:underline flex items-center space-x-1 cursor-pointer"
                  >
                    <span>浏览专栏作品 ({count})</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* Send Message / Cooperation Request Modal                 */}
      {/* ======================================================== */}
      {showCoopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl p-6 overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#9B2C2C]" />

            <button
              onClick={() => {
                setShowCoopModal(false);
                setCoopFeedback(null);
              }}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mb-2 border border-[#9B2C2C]/30">
                <Feather className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                呈递文墨信笺 · 合作意向
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 font-serif">
                致翰林文人「{penName}」· 飞鸽传书直送文房
              </p>
            </div>

            <form onSubmit={handleSendCooperation} className="space-y-4">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1.5">
                  合作构想与书信正文：
                </label>
                <textarea
                  rows={4}
                  maxLength={600}
                  required
                  placeholder="客官可陈述联名著书、插画配图、出版研讨或读者寄语等意向..."
                  value={coopMessage}
                  onChange={(e) => setCoopMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] resize-none"
                />
              </div>

              {coopFeedback && (
                <div
                  className={`p-3 rounded-lg text-xs flex items-center space-x-2 ${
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
                disabled={coopSubmitting || !coopMessage.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white font-serif text-xs flex items-center justify-center space-x-2 tracking-wider shadow-md transition-all cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{coopSubmitting ? '信笺呈递中...' : '盖印并正式投递'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
