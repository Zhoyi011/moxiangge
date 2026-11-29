/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useAuth, isOwnerEmail } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useReader } from '../context/ReaderContext';
import { formatApiNetworkError, parseApiErrorMessage, resolveApiUrl } from '../utils/apiBase';
import {
  UserProfile,
  Book,
  AuthorApplication,
  ReportItem,
  Announcement,
  PlatformEvent,
  fetchAllUsers,
  updateUserRole,
  updateUserDiamonds,
  fetchBooks,
  deleteBook,
  fetchAuthorApplications,
  reviewAuthorApplication,
  fetchReports,
  resolveReport,
  fetchAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  fetchPlatformEvents,
  createPlatformEvent,
  deletePlatformEvent,
  fetchChapters,
  DEFAULT_SCHOLAR_AVATAR,
  DEFAULT_BOOK_COVER,
} from '../services/db';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  UserCheck,
  BookOpen,
  Eye,
  Feather,
  Sparkles,
  Users,
  FileText,
  Bell,
  Calendar,
  Loader2,
  Trash2,
  Plus,
  Search,
  Gem,
  Award,
  Pin,
  ExternalLink,
  X,
  Send,
  RefreshCw,
} from 'lucide-react';

export const AdminPanelPage: React.FC = () => {
  const { user, userProfile, isAdmin, isCloudAuthenticated } = useAuth();
  const { showToast, showConfirm } = useToast();
  const { openReader } = useReader();

  type AdminTab = 'users' | 'books' | 'applications' | 'reports' | 'announcements' | 'events';
  const [activeTab, setActiveTab] = useState<AdminTab>('applications');

  // Data states
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [booksList, setBooksList] = useState<Book[]>([]);
  const [applications, setApplications] = useState<AuthorApplication[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [events, setEvents] = useState<PlatformEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Search & filter states
  const [userSearch, setUserSearch] = useState<string>('');
  const [bookSearch, setBookSearch] = useState<string>('');

  // Rejection modal state
  const [rejectingApp, setRejectingApp] = useState<AuthorApplication | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // Announcement modal state
  const [showAddAnnouncement, setShowAddAnnouncement] = useState<boolean>(false);
  const [newAnnoTitle, setNewAnnoTitle] = useState<string>('');
  const [newAnnoContent, setNewAnnoContent] = useState<string>('');
  const [newAnnoCategory, setNewAnnoCategory] = useState<'notice' | 'activity' | 'update' | 'maintenance'>('notice');
  const [newAnnoPinned, setNewAnnoPinned] = useState<boolean>(false);
  const [isAiGeneratingAnno, setIsAiGeneratingAnno] = useState<boolean>(false);
  const [aiFocusPoints, setAiFocusPoints] = useState<string>('');

  // Event modal state
  const [showAddEvent, setShowAddEvent] = useState<boolean>(false);
  const [newEventTitle, setNewEventTitle] = useState<string>('');
  const [newEventDesc, setNewEventDesc] = useState<string>('');
  const [newEventDiamonds, setNewEventDiamonds] = useState<number>(50);
  const [newEventStart, setNewEventStart] = useState<string>('2025-01-01');
  const [newEventEnd, setNewEventEnd] = useState<string>('2025-12-31');

  // Diamond adjustment modal
  const [adjustingUser, setAdjustingUser] = useState<UserProfile | null>(null);
  const [diamondDelta, setDiamondDelta] = useState<number>(20);
  const [diamondReason, setDiamondReason] = useState<string>('翰林院文墨嘉奖');

  const isOwner = isOwnerEmail(user?.email);

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      if (isCloudAuthenticated) {
        const [u, b, apps, reps, annos, evts] = await Promise.all([
          fetchAllUsers(),
          fetchBooks(),
          fetchAuthorApplications(),
          fetchReports(),
          fetchAnnouncements(),
          fetchPlatformEvents(),
        ]);
        setUsersList(u);
        setBooksList(b);
        setApplications(apps);
        setReports(reps);
        setAnnouncements(annos);
        setEvents(evts);
      } else {
        // Local admin preview mode: only fetch publicly readable collections so Firestore rules never throw permission-denied
        const [b, annos, evts] = await Promise.all([
          fetchBooks(),
          fetchAnnouncements(),
          fetchPlatformEvents(),
        ]);
        setUsersList([]);
        setBooksList(b);
        setApplications([]);
        setReports([]);
        setAnnouncements(annos);
        setEvents(evts);
      }
    } catch (e) {
      console.error('Failed to load admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOwner || isAdmin) {
      loadAllAdminData();
    }
  }, [isOwner, isAdmin, isCloudAuthenticated]);

  // Strict permission intercept
  if (!isOwner && !isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4 font-serif">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
          此乃掌印司禁地 · 闲人止步
        </h2>
        <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
          仅限墨香阁最高执掌官（指定邮箱：zhoyi.lee@gmail.com）执掌印信入内巡查审理。
        </p>
      </div>
    );
  }

  const requireCloudAdmin = (): boolean => {
    if (isCloudAuthenticated) return true;
    showToast('当前为本地掌印司只读预览模式；受保护的管理写入操作请使用管理员 Google 账号官方登录。', 'warning');
    return false;
  };

  // --- Handlers ---
  const handleApproveApplication = async (app: AuthorApplication) => {
    if (!user || !requireCloudAdmin()) return;
    try {
      await reviewAuthorApplication(app.id, app.userId, 'approved', user.uid);
      showToast(`已批准「${app.penName}」的作者资质！用户已晋升为平台作者。`, 'success');
      loadAllAdminData();
    } catch (e: any) {
      showToast('操作失败：' + (e.message || '系统错误'), 'error');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !rejectingApp || !requireCloudAdmin()) return;
    try {
      await reviewAuthorApplication(rejectingApp.id, rejectingApp.userId, 'rejected', user.uid);
      showToast(`已驳回「${rejectingApp.penName}」的申请。驳回理由已送达。`, 'info');
      setRejectingApp(null);
      setRejectReason('');
      loadAllAdminData();
    } catch (e: any) {
      showToast('操作失败：' + (e.message || '系统错误'), 'error');
    }
  };

  const handleToggleUserRole = async (u: UserProfile) => {
    if (!requireCloudAdmin()) return;
    const nextRole = u.role === 'author' ? 'reader' : 'author';
    try {
      await updateUserRole(u.uid, nextRole);
      showToast(`已将用户「${u.displayName}」权限更改为：${nextRole === 'author' ? '作者' : '普通读者'}`, 'success');
      loadAllAdminData();
    } catch (e: any) {
      showToast('更改权限失败：' + e.message, 'error');
    }
  };

  const handleConfirmDiamondAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingUser || !requireCloudAdmin()) return;
    try {
      await updateUserDiamonds(adjustingUser.uid, diamondDelta, diamondReason);
      showToast(`已为「${adjustingUser.displayName}」调整 ${diamondDelta} 灵石！`, 'success');
      setAdjustingUser(null);
      loadAllAdminData();
    } catch (e: any) {
      showToast('灵石调整失败：' + e.message, 'error');
    }
  };

  const handleDeleteBook = (book: Book) => {
    if (!requireCloudAdmin()) return;
    showConfirm({
      title: '确定下架典籍？',
      message: `确定要下架并删除《${book.title}》及其所有章节吗？此操作无法撤销。`,
      confirmText: '下架删除',
      cancelText: '保留',
      onConfirm: async () => {
        try {
          await deleteBook(book.id);
          showToast(`典籍《${book.title}》已自全站下架删除！`, 'success');
          loadAllAdminData();
        } catch (e: any) {
          showToast('删除失败：' + e.message, 'error');
        }
      },
    });
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    if (!requireCloudAdmin()) return;
    try {
      await resolveReport(reportId, status);
      showToast(`举报已处理完毕（状态：${status === 'resolved' ? '处理妥当' : '驳回忽略'}）`, 'success');
      loadAllAdminData();
    } catch (e: any) {
      showToast('操作失败：' + e.message, 'error');
    }
  };

  const handleAiGenerateAnnouncement = async () => {
    if (!aiFocusPoints.trim()) {
      showToast('请告知 AI 本次公告的核心要点', 'warning');
      return;
    }
    setIsAiGeneratingAnno(true);
    try {
      const res = await fetch(resolveApiUrl('/api/ai/announcement'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusPoints: aiFocusPoints }),
      });
      if (!res.ok) {
        const message = await parseApiErrorMessage(res, 'AI 撰写服务暂未响应');
        throw new Error(message);
      }
      const data = await res.json();
      setNewAnnoTitle(data.title || '');
      setNewAnnoContent(data.content || '');
      if (data.category) {
        setNewAnnoCategory(data.category);
      }
      showToast(`AI 掌印官已撰就全卷，并自动判定分类为【${
        data.category === 'notice' ? '要闻常设' : data.category === 'activity' ? '文墨活动' : data.category === 'update' ? '系统更新' : '修缮维护'
      }】！`, 'success');
    } catch (err: unknown) {
      showToast(formatApiNetworkError(err, 'AI 拟文失败'), 'error');
    } finally {
      setIsAiGeneratingAnno(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudAuthenticated) {
      showToast('本地预览模式不可发布全站公告，请使用管理员 Google 账号官方登录后发布。', 'warning');
      return;
    }
    if (!newAnnoTitle.trim() || !newAnnoContent.trim()) return;
    try {
      await createAnnouncement({
        title: newAnnoTitle.trim(),
        content: newAnnoContent.trim(),
        author: '掌印司',
        category: newAnnoCategory,
        isPinned: newAnnoPinned,
      });
      showToast('全站公告发布成功！', 'success');
      setNewAnnoTitle('');
      setNewAnnoContent('');
      setNewAnnoCategory('notice');
      setNewAnnoPinned(false);
      setAiFocusPoints('');
      setShowAddAnnouncement(false);
      loadAllAdminData();
    } catch (e: any) {
      showToast('发布失败：' + e.message, 'error');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!requireCloudAdmin()) return;
    try {
      await deleteAnnouncement(id);
      showToast('公告已移除', 'info');
      loadAllAdminData();
    } catch (e: any) {
      showToast('移除失败：' + e.message, 'error');
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCloudAdmin()) return;
    if (!newEventTitle.trim()) return;
    try {
      await createPlatformEvent({
        title: newEventTitle.trim(),
        description: newEventDesc.trim(),
        rewardDiamonds: newEventDiamonds,
        startDate: newEventStart,
        endDate: newEventEnd,
        status: 'active',
      });
      showToast('文墨活动创建成功！', 'success');
      setNewEventTitle('');
      setNewEventDesc('');
      setShowAddEvent(false);
      loadAllAdminData();
    } catch (e: any) {
      showToast('创建活动失败：' + e.message, 'error');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!requireCloudAdmin()) return;
    try {
      await deletePlatformEvent(id);
      showToast('活动已删除', 'info');
      loadAllAdminData();
    } catch (e: any) {
      showToast('删除失败：' + e.message, 'error');
    }
  };

  // Filtered lists
  const filteredUsers = usersList.filter(
    (u) =>
      u.displayName?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredBooks = booksList.filter(
    (b) =>
      b.title.toLowerCase().includes(bookSearch.toLowerCase()) ||
      b.authorName.toLowerCase().includes(bookSearch.toLowerCase())
  );

  const pendingAppsCount = applications.filter((a) => a.status === 'pending').length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 font-serif">
      {/* ======================================================== */}
      {/* Admin Header with Seal & Owner Identification            */}
      {/* ======================================================== */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#9B2C2C] text-[#F8F5EC] flex items-center justify-center font-bold text-2xl shadow-md border border-[#7A2222] shrink-0">
            印
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
                掌印司 · 最高特权监察院
              </h1>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] border border-[#9B2C2C]/30 font-medium">
                最高掌印模式
              </span>
            </div>
            <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
              特权执掌官：zhoyi.lee@gmail.com · 掌控用户文爵、作者资质审批、全站典籍与违规监察
            </p>
          </div>
        </div>

        <button
          onClick={loadAllAdminData}
          disabled={loading}
          className="self-start md:self-auto flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>刷新数据</span>
        </button>
      </div>

      {!isCloudAuthenticated && (
        <div className="p-4 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-xs text-[#7C5A14] dark:text-[#F1C40F] flex items-start space-x-2.5 leading-relaxed">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>当前处于本地只读界面预览模式（未持有真实 Firebase Auth 会话）：</strong>
            依据 Firestore 安全规则，用户列表、作者入驻申请、举报卷宗及全站管理写入均需管理员使用 Google 官方账号（zhoyilee@gmail.com）登录后方可执行，当前仅展示公开书库、通告与活动数据。
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6 Comprehensive Navigation Tabs                          */}
      {/* ======================================================== */}
      <div className="flex items-center space-x-2 overflow-x-auto whitespace-nowrap no-scrollbar pb-2">
        {/* Tab 1: Users */}
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 ${
            activeTab === 'users'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>用户管理 ({usersList.length})</span>
        </button>

        {/* Tab 2: Books */}
        <button
          onClick={() => setActiveTab('books')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 ${
            activeTab === 'books'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>文章/作品总览 ({booksList.length})</span>
        </button>

        {/* Tab 3: Author Applications with RED BADGE */}
        <button
          onClick={() => setActiveTab('applications')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 relative ${
            activeTab === 'applications'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <UserCheck className="w-4 h-4 shrink-0" />
          <span>申请审核</span>
          {pendingAppsCount > 0 ? (
            <span className="ml-1 px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-bold animate-pulse">
              {pendingAppsCount}
            </span>
          ) : (
            <span className="text-[10px] opacity-70">({applications.length})</span>
          )}
        </button>

        {/* Tab 4: Reports */}
        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 ${
            activeTab === 'reports'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>举报管理</span>
          {pendingReportsCount > 0 && (
            <span className="ml-1 px-1.5 py-0.2 rounded-full bg-amber-600 text-white text-[10px] font-bold">
              {pendingReportsCount}
            </span>
          )}
        </button>

        {/* Tab 5: Announcements */}
        <button
          onClick={() => setActiveTab('announcements')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 ${
            activeTab === 'announcements'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <Bell className="w-4 h-4 shrink-0" />
          <span>公告管理 ({announcements.length})</span>
        </button>

        {/* Tab 6: Events */}
        <button
          onClick={() => setActiveTab('events')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer shrink-0 ${
            activeTab === 'events'
              ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
              : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>活动管理 ({events.length})</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: 用户管理 (User Management)                        */}
      {/* ======================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B655C]" />
              <input
                type="text"
                placeholder="搜索用户笔名或邮箱..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-xs focus:outline-none focus:border-[#9B2C2C]"
              />
            </div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] self-end sm:self-auto">
              共查阅 {filteredUsers.length} 位阁员档案
            </span>
          </div>

          <div className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/5 dark:bg-white/5 border-b border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA]">
                  <tr>
                    <th className="px-4 py-3">阁员</th>
                    <th className="px-4 py-3">邮箱</th>
                    <th className="px-4 py-3">文爵身份</th>
                    <th className="px-4 py-3">灵石余额</th>
                    <th className="px-4 py-3">连签</th>
                    <th className="px-4 py-3 text-right">操作管理</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DDD0]/60 dark:divide-[#2E343B]/60">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid} className="hover:bg-black/2 dark:hover:bg-white/2 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center space-x-3">
                          <img
                            src={u.avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div>
                            <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block">
                              {u.displayName}
                            </span>
                            <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                              UID: {u.uid.slice(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-[#6B655C] dark:text-[#9BA2AA]">
                        {u.email || '未绑定邮箱'}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium ${
                            u.role === 'admin'
                              ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30'
                              : u.role === 'author'
                              ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                              : 'bg-black/5 dark:bg-white/5 text-[#6B655C] dark:text-[#9BA2AA]'
                          }`}
                        >
                          {u.role === 'admin' ? '最高掌印使' : u.role === 'author' ? '翰林学士(作者)' : '阅卷客官(读者)'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                        {u.diamonds || 0} 颗
                      </td>

                      <td className="px-4 py-3.5 text-[#6B655C] dark:text-[#9BA2AA]">
                        {u.continuousCheckInDays || 0} 天
                      </td>

                      <td className="px-4 py-3.5 text-right space-x-2">
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleUserRole(u)}
                            className="px-2.5 py-1 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            {u.role === 'author' ? '降为读者' : '设为作者'}
                          </button>
                        )}

                        <button
                          onClick={() => {
                            setAdjustingUser(u);
                            setDiamondDelta(20);
                            setDiamondReason('翰林院文墨嘉奖');
                          }}
                          className="px-2.5 py-1 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/20 text-[11px] transition-colors cursor-pointer"
                        >
                          调整灵石
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: 文章/作品总览 (Works Overview)                   */}
      {/* ======================================================== */}
      {activeTab === 'books' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B655C]" />
              <input
                type="text"
                placeholder="搜索作品名或作者名..."
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-xs focus:outline-none focus:border-[#9B2C2C]"
              />
            </div>
            <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
              典籍库总计收录 {filteredBooks.length} 卷
            </span>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="py-20 text-center space-y-3 bg-[#F2EFE5] dark:bg-[#1D2126] rounded-2xl border border-dashed border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                暂无作品，静候佳作
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                数据库中暂无静态预设小说，四方才子可登阁著书。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBooks.map((b) => (
                <div
                  key={b.id}
                  className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl overflow-hidden p-5 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="flex space-x-4">
                    <img
                      src={b.coverUrl || DEFAULT_BOOK_COVER}
                      alt={b.title}
                      className="w-20 h-28 object-cover rounded-md shadow-xs shrink-0"
                    />
                    <div className="flex-1 space-y-1.5 overflow-hidden">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]">
                          {b.category}
                        </span>
                        <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                          {b.status === 'completed' ? '已完结' : '连载中'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] truncate">
                        {b.title}
                      </h3>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                        著作者：{b.authorName}
                      </p>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                        {b.chapterCount || 1} 章节 · {Math.round((b.totalWords || 0) / 1000)}k 字 · 打赏 {b.rewardDiamonds || 0} 灵石
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-between">
                    <button
                      onClick={async () => {
                        const chapters = await fetchChapters(b.id);
                        openReader(b, chapters[0], 0);
                      }}
                      className="text-xs text-[#9B2C2C] dark:text-[#E05D5D] hover:underline flex items-center space-x-1 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>品读查验</span>
                    </button>

                    <button
                      onClick={() => handleDeleteBook(b)}
                      className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 flex items-center space-x-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>下架删除</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: 申请审核中心 (Author Application Review Center)   */}
      {/* ======================================================== */}
      {activeTab === 'applications' && (
        <div className="space-y-6">
          <div className="bg-[#9B2C2C]/5 border border-[#9B2C2C]/20 rounded-2xl p-4 sm:p-5 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                  墨香翰林 · 作者入驻审批总台
                </h3>
                <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                  审核批准后系统将自动在数据库赋予申请用户「作者」角色，开放开卷著书权限
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xl font-bold font-mono text-[#9B2C2C] dark:text-[#E05D5D]">
                {pendingAppsCount}
              </span>
              <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">待审卷宗</span>
            </div>
          </div>

          {applications.length === 0 ? (
            <div className="py-20 text-center space-y-3 bg-[#F2EFE5] dark:bg-[#1D2126] rounded-2xl border border-dashed border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                暂无作者资质申请
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                所有提交的入驻书札均已审理完毕
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                            笔名：{app.penName}
                          </h4>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                              app.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                : app.status === 'rejected'
                                ? 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                            }`}
                          >
                            {app.status === 'approved'
                              ? '已通过审批'
                              : app.status === 'rejected'
                              ? '已驳回'
                              : '待审核'}
                          </span>
                        </div>
                        <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                          申请人：{app.userName} ({app.userEmail})
                        </p>
                      </div>

                      <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                        {app.createdAt?.toDate ? app.createdAt.toDate().toLocaleDateString() : '近日'}
                      </span>
                    </div>

                    {/* Motivation / Bio */}
                    <div className="bg-black/5 dark:bg-white/5 rounded-xl p-3 space-y-1">
                      <span className="text-[11px] font-bold text-[#9B2C2C] dark:text-[#E05D5D] block">
                        申请入驻初衷 (BIO)：
                      </span>
                      <p className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8] leading-relaxed">
                        {app.motivation || '志在弘扬古韵，传扬文雅正声。'}
                      </p>
                    </div>

                    {/* Sample Work / Portfolio */}
                    <div className="bg-black/5 dark:bg-white/5 rounded-xl p-3 space-y-1">
                      <span className="text-[11px] font-bold text-[#6B655C] dark:text-[#9BA2AA] block">
                        个人作品样章 / 代表作纲目：
                      </span>
                      <p className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8] line-clamp-3 leading-relaxed">
                        {app.sampleWork || '破庙残碑墨气生，三尺青锋引长虹。'}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-end space-x-2.5">
                    {app.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => {
                            setRejectingApp(app);
                            setRejectReason('感谢您的入驻申请，样章文风需进一步打磨修润，期待您再次递交。');
                          }}
                          className="px-4 py-2 rounded-xl border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 text-xs font-serif transition-colors cursor-pointer"
                        >
                          驳回申请
                        </button>

                        <button
                          onClick={() => handleApproveApplication(app)}
                          className="px-5 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer flex items-center space-x-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>通过审核 (授予作者)</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                        此卷已审理毕
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: 举报管理 (Reports Management)                     */}
      {/* ======================================================== */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="py-20 text-center space-y-3 bg-[#F2EFE5] dark:bg-[#1D2126] rounded-2xl border border-dashed border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                暂无违规举报
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                墨香阁文苑风清气正，雅致宜人。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                      举报类型：{r.targetType === 'book' ? '典籍作品' : r.targetType === 'comment' ? '段评审查' : '阁员用户'}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded ${
                        r.status === 'resolved'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : r.status === 'dismissed'
                          ? 'bg-black/5 text-gray-500'
                          : 'bg-red-500/10 text-red-600'
                      }`}
                    >
                      {r.status === 'resolved' ? '处理妥当' : r.status === 'dismissed' ? '已驳回忽略' : '待处理'}
                    </span>
                  </div>

                  <p className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8]">
                    举报事由：{r.reason}
                  </p>

                  <div className="pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex items-center justify-end space-x-2">
                    {r.status === 'pending' && (
                      <>
                        <button
                          onClick={() => handleResolveReport(r.id, 'dismissed')}
                          className="px-3 py-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs hover:bg-black/5 cursor-pointer"
                        >
                          驳回忽略
                        </button>
                        <button
                          onClick={() => handleResolveReport(r.id, 'resolved')}
                          className="px-3 py-1.5 rounded bg-[#9B2C2C] text-white text-xs hover:bg-[#822020] cursor-pointer"
                        >
                          处理完毕
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 5: 公告管理 (Announcements Management)               */}
      {/* ======================================================== */}
      {activeTab === 'announcements' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
              全站皇榜公告列表
            </h3>
            <button
              onClick={() => setShowAddAnnouncement(true)}
              className="px-4 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>发布新公告</span>
            </button>
          </div>

          {announcements.length === 0 ? (
            <div className="py-20 text-center space-y-3 bg-[#F2EFE5] dark:bg-[#1D2126] rounded-2xl border border-dashed border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                暂无全站公告
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                可点击右上角「发布新公告」向全站墨客昭告重要文墨讯息。
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {announcements.map((anno) => (
                <div
                  key={anno.id}
                  className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-5 shadow-sm flex items-start justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      {anno.isPinned && (
                        <span className="flex items-center space-x-1 text-[10px] px-2 py-0.5 rounded bg-red-500/10 text-red-600 border border-red-500/30">
                          <Pin className="w-2.5 h-2.5" />
                          <span>置顶</span>
                        </span>
                      )}
                      <h4 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                        {anno.title}
                      </h4>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed whitespace-pre-wrap">
                      {anno.content}
                    </p>
                    <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">
                      发布官：{anno.author}
                    </span>
                  </div>

                  <button
                    onClick={() => handleDeleteAnnouncement(anno.id)}
                    className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer shrink-0"
                    title="删除公告"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 6: 活动管理 (Platform Events)                        */}
      {/* ======================================================== */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
              全站文墨庆典与福利活动
            </h3>
            <button
              onClick={() => setShowAddEvent(true)}
              className="px-4 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-all cursor-pointer flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>设立新活动</span>
            </button>
          </div>

          {events.length === 0 ? (
            <div className="py-20 text-center space-y-3 bg-[#F2EFE5] dark:bg-[#1D2126] rounded-2xl border border-dashed border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                暂无正在开展的文墨活动
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                可发起如“七夕文擂”、“春日开卷有益灵石赠礼”等庆典。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                        {ev.status === 'active' ? '进行中' : '已结束'}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#9B2C2C] dark:text-[#E05D5D] flex items-center space-x-1">
                        <Gem className="w-3.5 h-3.5" />
                        <span>奖励 {ev.rewardDiamonds} 灵石</span>
                      </span>
                    </div>

                    <h4 className="text-lg font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      {ev.title}
                    </h4>

                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      {ev.description}
                    </p>

                    <div className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                      周期：{ev.startDate} 至 {ev.endDate}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 flex justify-end">
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 flex items-center space-x-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>删除活动</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* Rejection Modal with Reason (驳回申请填由弹窗)            */}
      {/* ======================================================== */}
      {rejectingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-red-500/40 rounded-2xl shadow-2xl p-6">
            <div className="text-center mb-4">
              <h3 className="text-lg font-bold text-red-600 dark:text-red-400">
                驳回作者入驻资质申请
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                致申请人「{rejectingApp.penName}」· 请批注驳回理由
              </p>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  批复驳回理由 (将送达用户通知)：
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs resize-none focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setRejectingApp(null)}
                  className="px-4 py-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs hover:bg-red-700 cursor-pointer"
                >
                  确认驳回申请
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* Adjust Diamonds Modal                                    */}
      {/* ======================================================== */}
      {adjustingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] text-center mb-3">
              特权增减灵石 · {adjustingUser.displayName}
            </h3>

            <form onSubmit={handleConfirmDiamondAdjust} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#6B655C] mb-1">变动数量 (支持正负数)：</label>
                <input
                  type="number"
                  required
                  value={diamondDelta}
                  onChange={(e) => setDiamondDelta(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                />
              </div>

              <div>
                <label className="block text-[#6B655C] mb-1">调整理由：</label>
                <input
                  type="text"
                  required
                  value={diamondReason}
                  onChange={(e) => setDiamondReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustingUser(null)}
                  className="px-3 py-1.5 rounded-xl border"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#9B2C2C] text-white hover:bg-[#822020]"
                >
                  确认调整
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* Create Announcement Modal                                */}
      {/* ======================================================== */}
      {showAddAnnouncement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] text-center mb-4">
              发布全站公告
            </h3>

            {/* AI Assistant Section */}
            <div className="p-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/40 mb-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8E6C0C] dark:text-[#F3E5AB] flex items-center gap-1.5 text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                  AI 掌印司撰官代拟 (Gemini 3.8)
                </span>
                <span className="text-[10px] opacity-60">自动撰拟标题、正文与分类</span>
              </div>

              <textarea
                rows={2}
                placeholder="告知 AI 重点（例如：明夜23点例行维护，升级字趣引擎，开启文友结盟，连续点卯获双倍钻石...）"
                value={aiFocusPoints}
                onChange={(e) => setAiFocusPoints(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-[#FAF7F0] dark:bg-[#141619] border border-[#D4AF37]/40 text-xs font-serif resize-none focus:outline-none focus:border-[#9B2C2C]"
              />

              <button
                type="button"
                onClick={handleAiGenerateAnnouncement}
                disabled={isAiGeneratingAnno || !aiFocusPoints.trim()}
                className="w-full py-1.5 rounded-lg bg-[#9B2C2C] hover:bg-[#802323] text-white text-xs font-serif font-bold shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isAiGeneratingAnno ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    <span>AI 掌印官正在遣词撰文...</span>
                  </>
                ) : (
                  <>
                    <Feather className="w-3.5 h-3.5" />
                    <span>一键交由 AI 撰拟完整公文</span>
                  </>
                )}
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#6B655C] mb-1">公告标题：</label>
                <input
                  type="text"
                  required
                  placeholder="例如：【墨香要闻】墨香阁新春雅集盛大启幕"
                  value={newAnnoTitle}
                  onChange={(e) => setNewAnnoTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                />
              </div>

              <div>
                <label className="block text-[#6B655C] mb-1">公告分类标签：</label>
                <select
                  value={newAnnoCategory}
                  onChange={(e) => setNewAnnoCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                >
                  <option value="notice">要闻常设 (Notice)</option>
                  <option value="activity">文墨活动 (Activity)</option>
                  <option value="update">系统更新 (Update)</option>
                  <option value="maintenance">修缮维护 (Maintenance)</option>
                </select>
              </div>

              <div>
                <label className="block text-[#6B655C] mb-1">公告正文：</label>
                <textarea
                  rows={5}
                  required
                  placeholder="请输入公告详细内容..."
                  value={newAnnoContent}
                  onChange={(e) => setNewAnnoContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] resize-none leading-relaxed"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="pinCheck"
                  checked={newAnnoPinned}
                  onChange={(e) => setNewAnnoPinned(e.target.checked)}
                />
                <label htmlFor="pinCheck" className="cursor-pointer">
                  置顶显示此条公告
                </label>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAnnouncement(false)}
                  className="px-4 py-2 rounded-xl border"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#9B2C2C] text-white hover:bg-[#822020] font-bold"
                >
                  立即昭告全站
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* Create Event Modal                                       */}
      {/* ======================================================== */}
      {showAddEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/40 rounded-2xl shadow-2xl p-6">
            <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] text-center mb-4">
              设立全站文墨活动
            </h3>

            <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
              <div>
                <label className="block text-[#6B655C] mb-1">活动名称：</label>
                <input
                  type="text"
                  required
                  placeholder="例如：七日连卷 · 翰林开卷有益"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                />
              </div>

              <div>
                <label className="block text-[#6B655C] mb-1">活动规则与简介：</label>
                <textarea
                  rows={3}
                  required
                  placeholder="描述活动达成条件与奖励..."
                  value={newEventDesc}
                  onChange={(e) => setNewEventDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B655C] mb-1">奖励灵石颗数：</label>
                  <input
                    type="number"
                    required
                    value={newEventDiamonds}
                    onChange={(e) => setNewEventDiamonds(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B655C] mb-1">起始日期：</label>
                  <input
                    type="date"
                    required
                    value={newEventStart}
                    onChange={(e) => setNewEventStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddEvent(false)}
                  className="px-4 py-2 rounded-xl border"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#9B2C2C] text-white hover:bg-[#822020]"
                >
                  创建并上线活动
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
