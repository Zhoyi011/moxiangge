/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useFont } from '../context/FontContext';
import { useReader } from '../context/ReaderContext';
import { useSync } from '../context/SyncContext';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_SCHOLAR_AVATAR } from '../services/db';
import { PWAInstallButton } from './PWAInstallButton';
import {
  BookOpen,
  Library,
  Feather,
  ShieldAlert,
  Moon,
  Sun,
  Music,
  Gem,
  Bell,
  Wifi,
  WifiOff,
  User,
  Type,
  CheckCircle2,
  Mail,
  Compass,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Search,
  MessageSquare,
  HelpCircle,
  Menu,
  Settings,
  Languages,
} from 'lucide-react';

interface ShellLayoutProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenNotifications: () => void;
  onOpenCheckIn: () => void;
  onOpenConcierge: () => void;
  onOpenSpotlight?: () => void;
  unreadNotifsCount: number;
  children: React.ReactNode;
}

export const ShellLayout: React.FC<ShellLayoutProps> = ({
  currentTab,
  onSelectTab,
  onOpenNotifications,
  onOpenCheckIn,
  onOpenConcierge,
  onOpenSpotlight,
  unreadNotifsCount,
  children,
}) => {
  const { user, userProfile, isAdmin, isAuthor, setIsLoginModalOpen } = useAuth();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const { currentFont, setFont, availableFonts } = useFont();
  const { isAmbiancePlaying, toggleAmbiance, ambianceType } = useReader();
  const { isOnline, pendingSyncCount, triggerSync, isSyncing } = useSync();
  const { scriptMode, toggleScriptMode, t } = useLanguage();

  // Desktop Left Sidebar Collapse State & Resolution Tracking
  const [windowWidth, setWindowWidth] = useState<number>(() => {
    return typeof window !== 'undefined' ? window.innerWidth : 1200;
  });

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1120) {
      return true;
    }
    return localStorage.getItem('moxiang_sidebar_collapsed') === 'true';
  });

  // Font Picker Flyout
  const [showFontFlyout, setShowFontFlyout] = useState<boolean>(false);

  // Auto-adapt sidebar to resolution
  React.useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      setWindowWidth(w);
      if (w >= 768 && w < 1120 && !localStorage.getItem('moxiang_sidebar_user_override')) {
        setIsSidebarCollapsed(true);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    const next = !isSidebarCollapsed;
    setIsSidebarCollapsed(next);
    localStorage.setItem('moxiang_sidebar_collapsed', String(next));
    localStorage.setItem('moxiang_sidebar_user_override', 'true');
  };

  // Dynamic sidebar width based on resolution
  const sidebarWidth = isSidebarCollapsed ? 72 : (windowWidth < 1280 ? 212 : 256);

  // Human-readable titles for active tab header
  const tabTitles: Record<string, { title: string; subtitle: string }> = {
    explore: { title: '藏书楼', subtitle: '万卷古风 · 开卷品阅' },
    bookshelf: { title: '我的书架', subtitle: '字符锚点 · 绝无死板页码' },
    'author-studio': { title: '墨香翰林', subtitle: '开卷著书 · 翰林工坊' },
    'admin-panel': { title: '掌印司', subtitle: '最高特权 · 监察总台' },
    admin: { title: '掌印司', subtitle: '最高特权 · 监察总台' },
    profile: { title: '个人文轩', subtitle: '墨客名籍 · 隐私偏好' },
    settings: { title: '全权系统设置', subtitle: '个人资料 · 登录设备监控 · 隐私安全' },
  };

  const currentMeta = tabTitles[currentTab] || {
    title: '墨香阁',
    subtitle: '字趣墨香 · 沉浸古风网文与文人创作',
  };

  return (
    <div className="min-h-svh flex w-full max-w-full bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] transition-colors duration-300 font-serif overflow-x-hidden break-words">
      {/* ======================================================== */}
      {/* 1. DESKTOP / TABLET: INSTAGRAM-STYLE LEFT SIDEBAR        */}
      {/* ======================================================== */}
      <motion.aside
        id="tour-navigation"
        animate={{
          width: sidebarWidth,
        }}
        transition={{ type: 'spring', stiffness: 350, damping: 30 }}
        style={{
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
        className="hidden md:flex flex-col justify-between shrink-0 h-dvh pt-safe pb-safe pl-safe sticky top-0 border-r border-[#E2DDD0] dark:border-[#2E343B] bg-[#F8F5EC]/90 dark:bg-[#1A1E24]/90 backdrop-blur-[12px] z-40 select-none overflow-x-hidden overflow-y-auto no-scrollbar"
      >
        {/* Top: Logo & Collapse Toggle */}
        <div className={`border-b border-[#E2DDD0]/60 dark:border-[#2E343B]/60 transition-all ${
          isSidebarCollapsed ? 'p-3 flex flex-col items-center gap-2.5' : 'p-4 flex items-center justify-between'
        }`}>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelectTab('explore')}
            className={`flex items-center text-left focus:outline-none group cursor-pointer overflow-hidden ${
              isSidebarCollapsed ? 'justify-center w-full' : 'space-x-3'
            }`}
          >
            <motion.div
              whileHover={{ scale: 1.06, rotate: 3 }}
              whileTap={{ scale: 0.95 }}
              className="w-10 h-10 rounded-xl bg-[#9B2C2C] text-[#F8F5EC] flex items-center justify-center font-bold text-xl shadow-md border border-[#7A2222] shrink-0"
            >
              <span>墨</span>
            </motion.div>

            {!isSidebarCollapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                className="truncate"
              >
                <div className="flex items-center space-x-1.5">
                  <span className="text-xl font-bold tracking-widest text-[#2C2C2C] dark:text-[#E2DFD8]">
                    墨香阁
                  </span>
                  <span className="text-[10px] tracking-widest uppercase px-1.5 py-0.2 rounded border border-[#9B2C2C]/30 text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/5 font-serif">
                    文苑
                  </span>
                </div>
                <p className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] truncate max-w-[140px]">
                  字趣墨香 · 全局字体引擎
                </p>
              </motion.div>
            )}
          </motion.button>

          {/* Collapse / Expand Toggle Button */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={toggleSidebar}
            className={`p-1.5 rounded-lg text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0 ${
              isSidebarCollapsed ? 'w-full flex items-center justify-center mt-1' : ''
            }`}
            title={isSidebarCollapsed ? '展开侧边栏' : '折叠侧边栏'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </motion.button>
        </div>

        {/* Middle: Core Navigation Links (Responsive resolution-adaptive vertical menu) */}
        <nav className="p-2 space-y-1 flex-1 min-w-0">
          {/* 1. 藏书楼 */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelectTab('explore')}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm transition-all cursor-pointer min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            } ${
              currentTab === 'explore'
                ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title="藏书楼 (发现海量作品)"
          >
            <BookOpen className="w-5 h-5 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">藏书楼</span>}
          </motion.button>

          {/* 2. 我的书架 */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            id="tour-bookshelf"
            onClick={() => onSelectTab('bookshelf')}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm transition-all cursor-pointer min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            } ${
              currentTab === 'bookshelf'
                ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title="我的书架 (AES-GCM 离线加密书架)"
          >
            <Library className="w-5 h-5 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">我的书架</span>}
          </motion.button>

          {/* 3. 私人来信 (Notifications & Letters) */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenNotifications}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer relative min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            }`}
            title="私人来信与通知"
          >
            <div className="relative shrink-0">
              <Mail className="w-5 h-5" />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 rounded-full animate-pulse ring-2 ring-white dark:ring-[#1A1E24]" />
              )}
            </div>
            {!isSidebarCollapsed && (
              <div className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">私人来信</span>
                {unreadNotifsCount > 0 && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-red-600 text-white font-mono font-bold shrink-0">
                    {unreadNotifsCount}
                  </span>
                )}
              </div>
            )}
          </motion.button>

          {/* 4. 智能客服 / 墨客雅谈 */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenConcierge}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 transition-all cursor-pointer min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            }`}
            title="智能客服 · 墨香小童"
          >
            <Compass className="w-5 h-5 shrink-0 text-[#9B2C2C] dark:text-[#E05D5D]" />
            {!isSidebarCollapsed && (
              <div className="flex items-center space-x-1.5 min-w-0">
                <span className="truncate">智能客服</span>
                <span className="text-[10px] px-1 py-0.2 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] shrink-0">
                  小童
                </span>
              </div>
            )}
          </motion.button>

          {/* 5. 墨香翰林 (Author Workspace) */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelectTab('author-studio')}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm transition-all cursor-pointer min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            } ${
              currentTab === 'author-studio'
                ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title="墨香翰林 (开卷著书工作台)"
          >
            <div className="relative shrink-0">
              <Feather className="w-5 h-5" />
              {isSidebarCollapsed && !isAuthor && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </div>
            {!isSidebarCollapsed && (
              <div className="flex-1 flex items-center justify-between min-w-0">
                <span className="truncate">墨香翰林</span>
                {!isAuthor && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                    入驻
                  </span>
                )}
              </div>
            )}
          </motion.button>

          {/* 6. 掌印司 (Admin Panel - Restricted) */}
          {isAdmin && (
            <motion.button
              whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectTab('admin-panel')}
              className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm transition-all cursor-pointer min-w-0 ${
                isSidebarCollapsed
                  ? 'justify-center p-2.5'
                  : 'space-x-3 px-3 py-2 xl:py-2.5'
              } ${
                currentTab === 'admin-panel' || currentTab === 'admin'
                  ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
                  : 'text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10'
              }`}
              title="掌印司 (最高特权监察院)"
            >
              <ShieldAlert className="w-5 h-5 shrink-0" />
              {!isSidebarCollapsed && <span className="truncate">掌印司</span>}
            </motion.button>
          )}

          {/* 7. 个人中心与全权设置 */}
          <motion.button
            whileHover={{ scale: 1.02, x: isSidebarCollapsed ? 0 : 3 }}
            whileTap={{ scale: 0.97 }}
            id="tour-profile"
            onClick={() => onSelectTab('settings')}
            className={`w-full flex items-center rounded-xl text-[13px] xl:text-sm transition-all cursor-pointer min-w-0 ${
              isSidebarCollapsed
                ? 'justify-center p-2.5'
                : 'space-x-3 px-3 py-2 xl:py-2.5'
            } ${
              currentTab === 'settings' || currentTab === 'profile'
                ? 'bg-[#9B2C2C] text-white shadow-md font-bold'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
            title="全权系统设置 (名籍修缮、登录装置监控与防窥隐私)"
          >
            <Settings className="w-5 h-5 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">文轩与设置</span>}
          </motion.button>
        </nav>

        {/* Bottom Toolset: Font, Theme, Audio, User Badge */}
        <div className="p-2.5 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 space-y-2">
          {/* Audio Ambiance Player Pill */}
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={toggleAmbiance}
            className={`rounded-xl border flex items-center cursor-pointer transition-all ${
              isSidebarCollapsed ? 'justify-center p-2.5' : 'justify-between p-2.5'
            } ${
              isAmbiancePlaying
                ? 'bg-[#9B2C2C]/10 border-[#9B2C2C] text-[#9B2C2C] dark:text-[#E05D5D]'
                : 'border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5'
            }`}
            title="雅乐伴读 (清幽琴韵、钟磬之音)"
          >
            <div className={`flex items-center truncate ${isSidebarCollapsed ? '' : 'space-x-2'}`}>
              <Music className={`w-4 h-4 shrink-0 ${isAmbiancePlaying ? 'animate-bounce text-[#9B2C2C]' : ''}`} />
              {!isSidebarCollapsed && (
                <span className="text-xs font-serif truncate">
                  {isAmbiancePlaying ? `伴读中 · ${ambianceType}` : '雅乐伴读'}
                </span>
              )}
            </div>
            {!isSidebarCollapsed && isAmbiancePlaying && (
              <span className="flex space-x-0.5 items-end h-3">
                <span className="w-0.5 h-full bg-[#9B2C2C] animate-pulse" />
                <span className="w-0.5 h-2 bg-[#9B2C2C] animate-pulse delay-75" />
                <span className="w-0.5 h-3 bg-[#9B2C2C] animate-pulse delay-150" />
              </span>
            )}
          </motion.div>

          {/* Quick Buttons: Font Engine & Theme Toggle */}
          <div className={`flex items-center ${isSidebarCollapsed ? 'flex-col gap-2' : 'space-x-2'}`}>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              id="tour-font"
              onClick={() => setShowFontFlyout((prev) => !prev)}
              className={`rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 flex items-center justify-center cursor-pointer relative ${
                isSidebarCollapsed ? 'w-full p-2.5' : 'flex-1 py-2 px-2.5 space-x-1.5'
              }`}
              title="全局字趣墨香体引擎"
            >
              <Type className="w-3.5 h-3.5 shrink-0 text-[#9B2C2C]" />
              {!isSidebarCollapsed && <span className="truncate">{currentFont.name}</span>}
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleDarkMode}
              className={`p-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 cursor-pointer shrink-0 ${
                isSidebarCollapsed ? 'w-full flex items-center justify-center' : ''
              }`}
              title={isDarkMode ? '切换为宣纸白昼日间模式' : '切换为远山黛极暗夜间模式'}
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </motion.button>
          </div>

          {/* Font Selector Popup */}
          <AnimatePresence>
            {showFontFlyout && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="p-3 bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/30 rounded-xl shadow-2xl space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-[#9B2C2C] pb-1 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <span>全局字体引擎</span>
                  <button onClick={() => setShowFontFlyout(false)} className="text-gray-400 hover:text-black">
                    ✕
                  </button>
                </div>
                {availableFonts.map((f) => (
                  <motion.button
                    key={f.id}
                    whileHover={{ scale: 1.02, x: 2 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      setFont(f.id);
                      setShowFontFlyout(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      currentFont.id === f.id
                        ? 'bg-[#9B2C2C] text-white font-bold'
                        : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                    style={{ fontFamily: f.cssFamily }}
                  >
                    <span>{f.name}</span>
                    <span className="text-[10px] opacity-70">{f.category}</span>
                  </motion.button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* User Profile Mini Badge & Check-in */}
          {user ? (
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectTab('settings')}
              className={`rounded-xl bg-black/5 dark:bg-white/5 flex items-center cursor-pointer overflow-hidden ${
                isSidebarCollapsed ? 'justify-center p-2' : 'p-2 space-x-2.5'
              }`}
            >
              <img
                src={userProfile?.avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                alt=""
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#9B2C2C]/30"
              />
              {!isSidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block truncate">
                    {userProfile?.displayName || '青衫墨客'}
                  </span>
                  <div className="flex items-center space-x-1 text-[10px] text-[#9B2C2C] dark:text-[#E05D5D] font-mono">
                    <Gem className="w-2.5 h-2.5" />
                    <span>{userProfile?.diamonds || 0} 灵石</span>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsLoginModalOpen(true)}
              className={`w-full rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-xs flex items-center justify-center cursor-pointer ${
                isSidebarCollapsed ? 'p-2.5' : 'py-2.5 px-3 space-x-1.5'
              }`}
              title="登录墨香阁"
            >
              <User className="w-3.5 h-3.5" />
              {!isSidebarCollapsed && <span>登录墨香阁</span>}
            </motion.button>
          )}
        </div>
      </motion.aside>

      {/* ======================================================== */}
      {/* 2. MAIN SUBVIEW IMMERSIVE CONTENT AREA                   */}
      {/* ======================================================== */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full min-h-svh overflow-x-hidden">
        {/* Top Header Strip (Refined Desktop & Mobile Header) */}
        <header
          style={{
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
          className="sticky top-0 z-30 w-full border-b border-[#E2DDD0] dark:border-[#2E343B] bg-[#F8F5EC]/85 dark:bg-[#141619]/85 backdrop-blur-[12px] pt-[max(0.5rem,env(safe-area-inset-top,0px))] pb-2 min-h-[calc(4rem+env(safe-area-inset-top,0px))] pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:pl-[max(1.5rem,env(safe-area-inset-left,0px))] sm:pr-[max(1.5rem,env(safe-area-inset-right,0px))] flex items-center justify-between gap-2 overflow-x-hidden select-none"
        >
          {/* Left: Active view breadcrumb or Mobile Logo */}
          <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1 truncate">
            {/* Mobile Only Logo */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onSelectTab('explore')}
              className="md:hidden flex items-center space-x-2 text-left cursor-pointer shrink-0"
            >
              <div className="w-8 h-8 rounded-lg bg-[#9B2C2C] text-[#F8F5EC] flex items-center justify-center font-bold text-base shadow-xs">
                墨
              </div>
              <span className="text-base font-bold tracking-widest text-[#2C2C2C] dark:text-[#E2DFD8]">
                墨香阁
              </span>
            </motion.button>

            {/* Desktop View Breadcrumbs with Truncation */}
            <div className="hidden md:block min-w-0 truncate">
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-[#2C2C2C] dark:text-[#E2DFD8] truncate">
                {currentMeta.title}
              </h2>
              <p className="text-[10px] sm:text-[11px] text-[#6B655C] dark:text-[#9BA2AA] truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Right: Status Badges, Check-in, Notifications */}
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 shrink-0">
            {/* Offline Sync Indicator */}
            {!isOnline ? (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={triggerSync}
                className="flex items-center space-x-1 px-2 sm:px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs border border-amber-500/30 cursor-pointer"
                title="离线缓存中，联网后自动回放同步"
              >
                <WifiOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">离线排队 ({pendingSyncCount})</span>
              </motion.button>
            ) : pendingSyncCount > 0 ? (
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={triggerSync}
                disabled={isSyncing}
                className="flex items-center space-x-1 px-2 sm:px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs border border-blue-500/30 cursor-pointer"
              >
                <Wifi className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? '同步中...' : `待同步 (${pendingSyncCount})`}</span>
              </motion.button>
            ) : null}

            {/* Spotlight Full-Text Search Shortcut (Fuse.js) */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onOpenSpotlight}
              className="flex items-center space-x-1 sm:space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] bg-black/5 dark:bg-white/5 hover:bg-black/10 text-xs text-[#6B655C] dark:text-[#9BA2AA] cursor-pointer"
              title="全局全文检索 (Ctrl + K / 错别字容错 / Fuse.js)"
            >
              <Search className="w-3.5 h-3.5 text-[#9B2C2C]" />
              <span className="hidden sm:inline font-mono">检阅</span>
              <kbd className="hidden lg:inline text-[9px] px-1 rounded bg-black/10 dark:bg-white/10 font-mono">
                ⌘K
              </kbd>
            </motion.button>

            {/* OpenCC Chinese Script Switcher (简 ⇄ 繁) */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleScriptMode}
              className="flex items-center space-x-1 px-2 sm:px-2.5 py-1.5 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] bg-black/5 dark:bg-white/5 hover:bg-black/10 text-xs text-[#6B655C] dark:text-[#9BA2AA] cursor-pointer"
              title={scriptMode === 's' ? '当前：简体中文 (点击切换为正體繁體/港澳繁體)' : '当前：繁體中文 (点击切换为简体中文)'}
            >
              <Languages className="w-3.5 h-3.5 text-[#9B2C2C]" />
              <span className="font-bold">{scriptMode === 's' ? '简' : '繁'}</span>
            </motion.button>

            {/* PWA In-App Install Prompt */}
            <PWAInstallButton compact />

            {/* Check-in Diamond Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              id="tour-checkin"
              onClick={onOpenCheckIn}
              className="flex items-center space-x-1 sm:space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-[#D4AF37]/20 to-[#B8860B]/10 border border-[#D4AF37]/50 text-[#7C5A14] dark:text-[#F1C40F] text-xs font-serif shadow-xs cursor-pointer"
            >
              <Gem className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span className="font-bold hidden xs:inline">点卯领钻</span>
              <span className="font-bold xs:hidden">领钻</span>
              {userProfile && (
                <span className="hidden md:inline font-mono font-bold ml-0.5">
                  ({userProfile.diamonds || 0})
                </span>
              )}
            </motion.button>

            {/* Notification Bell (Mobile & Desktop) */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onOpenNotifications}
              className="p-1.5 sm:p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 text-[#6B655C] dark:text-[#9BA2AA] relative transition-colors cursor-pointer"
              title="查看通知与消息"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-600 rounded-full ring-2 ring-white dark:ring-[#141619]" />
              )}
            </motion.button>

            {/* Mobile Mode: Theme Toggle Shortcut */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.92 }}
              onClick={toggleDarkMode}
              className="md:hidden p-1.5 sm:p-2 rounded-full hover:bg-black/5 text-[#6B655C] cursor-pointer"
              title={isDarkMode ? '日间模式' : '夜间模式'}
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </motion.button>
          </div>
        </header>

        {/* Main Content Area with Page Padding & Transitions */}
        <main className="flex-1 w-full min-w-0 max-w-full pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] overflow-x-hidden break-words">
          {children}
        </main>
      </div>

      {/* ======================================================== */}
      {/* 3. MOBILE: THUMB-ERGONOMIC FIXED BOTTOM NAVIGATION BAR   */}
      {/* ======================================================== */}
      <nav
        id="tour-navigation-mobile"
        style={{
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[calc(4rem+env(safe-area-inset-bottom,0px))] pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom,0px))] pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] border-t border-[#E2DDD0] dark:border-[#2E343B] bg-[#F8F5EC]/90 dark:bg-[#141619]/90 backdrop-blur-[12px] flex items-center justify-around select-none shadow-lg"
      >
        {/* Tab 1: 书城 */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('explore')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            currentTab === 'explore'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
              : 'text-[#6B655C] dark:text-[#9BA2AA]'
          }`}
        >
          <BookOpen className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wider">书城</span>
          {currentTab === 'explore' && (
            <motion.div layoutId="mobileIndicator" className="w-1 h-1 rounded-full bg-[#9B2C2C] mt-0.5" />
          )}
        </motion.button>

        {/* Tab 2: 书架 */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('bookshelf')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            currentTab === 'bookshelf'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
              : 'text-[#6B655C] dark:text-[#9BA2AA]'
          }`}
        >
          <Library className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wider">书架</span>
          {currentTab === 'bookshelf' && (
            <motion.div layoutId="mobileIndicator" className="w-1 h-1 rounded-full bg-[#9B2C2C] mt-0.5" />
          )}
        </motion.button>

        {/* Tab 3: 翰林 (著书工作台) */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('author-studio')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            currentTab === 'author-studio'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
              : 'text-[#6B655C] dark:text-[#9BA2AA]'
          }`}
        >
          <div className="relative">
            <Feather className="w-5 h-5 mb-0.5" />
            {!isAuthor && (
              <span className="absolute -top-1 -right-2 w-2 h-2 rounded-full bg-amber-500" />
            )}
          </div>
          <span className="text-[10px] tracking-wider">翰林</span>
          {currentTab === 'author-studio' && (
            <motion.div layoutId="mobileIndicator" className="w-1 h-1 rounded-full bg-[#9B2C2C] mt-0.5" />
          )}
        </motion.button>

        {/* Tab 4: 消息 / 客服 */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={onOpenNotifications}
          className="flex flex-col items-center justify-center flex-1 py-1 cursor-pointer text-[#6B655C] dark:text-[#9BA2AA] transition-colors relative"
        >
          <div className="relative">
            <Mail className="w-5 h-5 mb-0.5" />
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            )}
          </div>
          <span className="text-[10px] tracking-wider">来信</span>
        </motion.button>

        {/* Tab 5: 我的 (文轩与设置) */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('settings')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            currentTab === 'settings' || currentTab === 'profile'
              ? 'text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
              : 'text-[#6B655C] dark:text-[#9BA2AA]'
          }`}
        >
          <Settings className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wider">设置</span>
          {(currentTab === 'settings' || currentTab === 'profile') && (
            <motion.div layoutId="mobileIndicator" className="w-1 h-1 rounded-full bg-[#9B2C2C] mt-0.5" />
          )}
        </motion.button>
      </nav>
    </div>
  );
};
