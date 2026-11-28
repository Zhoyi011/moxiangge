/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useFont } from '../context/FontContext';
import { useReader } from '../context/ReaderContext';
import { useSync } from '../context/SyncContext';
import { DEFAULT_SCHOLAR_AVATAR } from '../services/db';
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
} from 'lucide-react';

interface NavBarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenNotifications: () => void;
  onOpenCheckIn: () => void;
  unreadNotifsCount: number;
}

export const NavBar: React.FC<NavBarProps> = ({
  currentTab,
  onSelectTab,
  onOpenNotifications,
  onOpenCheckIn,
  unreadNotifsCount,
}) => {
  const { user, userProfile, isAdmin, isAuthor, setIsLoginModalOpen, signOutUser } = useAuth();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const { currentFont, setFont, availableFonts } = useFont();
  const { isAmbiancePlaying, toggleAmbiance } = useReader();
  const { isOnline, pendingSyncCount, triggerSync, isSyncing } = useSync();

  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E2DDD0] dark:border-[#2E343B] bg-[#F8F5EC]/95 dark:bg-[#141619]/95 backdrop-blur-md transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo & Classical Seal */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <button
            onClick={() => onSelectTab('explore')}
            className="flex items-center space-x-2.5 text-left focus:outline-none group cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-sm bg-[#9B2C2C] text-[#F8F5EC] flex items-center justify-center font-bold text-lg sm:text-xl shadow-xs border border-[#7A2222] transform group-hover:scale-105 transition-transform duration-200 shrink-0">
              <span className="font-serif">墨</span>
            </div>
            <div className="shrink-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-lg sm:text-xl font-bold tracking-widest text-[#2C2C2C] dark:text-[#E2DFD8] font-serif whitespace-nowrap">
                  墨香阁
                </span>
                <span className="text-[10px] tracking-widest uppercase px-1.5 py-0.5 rounded border border-[#9B2C2C]/30 text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/5 font-serif shrink-0">
                  文苑
                </span>
              </div>
              <p className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] tracking-wider hidden lg:block whitespace-nowrap truncate max-w-[200px]">
                字趣墨香 · 沉浸古风网文与文人创作
              </p>
            </div>
          </button>
        </div>

        {/* Center: Scrollable Desktop Navigation Links (overflow-x-auto whitespace-nowrap no-scrollbar) */}
        <nav className="hidden md:flex items-center space-x-1 sm:space-x-1.5 pl-3 border-l border-[#E2DDD0] dark:border-[#2E343B] flex-1 min-w-0 overflow-x-auto whitespace-nowrap no-scrollbar py-1">
          <button
            onClick={() => onSelectTab('explore')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
              currentTab === 'explore'
                ? 'bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-2xs'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>藏书楼</span>
          </button>

          <button
            id="tour-bookshelf"
            onClick={() => onSelectTab('bookshelf')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
              currentTab === 'bookshelf'
                ? 'bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-2xs'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Library className="w-4 h-4 shrink-0" />
            <span>我的书架</span>
          </button>

          <button
            onClick={() => onSelectTab('author-studio')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
              currentTab === 'author-studio'
                ? 'bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-2xs'
                : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Feather className="w-4 h-4 shrink-0" />
            <span>墨香翰林</span>
            {!isAuthor && (
              <span className="text-[10px] bg-[#5C3A21]/15 text-[#5C3A21] dark:text-[#D4AF37] px-1.5 py-0.5 rounded shrink-0">
                申请入驻
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              onClick={() => onSelectTab('admin-panel')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
                currentTab === 'admin-panel'
                  ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
                  : 'text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10'
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>掌印司</span>
            </button>
          )}
        </nav>

        {/* Right Tools & Profile */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          {/* Online/Offline Status Indicator */}
          {!isOnline ? (
            <button
              onClick={triggerSync}
              className="flex items-center space-x-1 px-2 py-1 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs border border-amber-500/30 shrink-0 whitespace-nowrap cursor-pointer"
              title="离线中，检测到网络后自动排队同步"
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">离线缓存中 ({pendingSyncCount})</span>
            </button>
          ) : pendingSyncCount > 0 ? (
            <button
              onClick={triggerSync}
              disabled={isSyncing}
              className="flex items-center space-x-1 px-2 py-1 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs border border-blue-500/30 shrink-0 whitespace-nowrap cursor-pointer"
              title="点击立即回放离线同步"
            >
              <Wifi className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden xl:inline">{isSyncing ? '同步中...' : `待同步 (${pendingSyncCount})`}</span>
            </button>
          ) : null}

          {/* Classical BGM Synthesizer */}
          <button
            id="tour-music"
            onClick={toggleAmbiance}
            title={isAmbiancePlaying ? '暂停古琴泛音' : '开启古琴泛音伴读'}
            className={`p-2 rounded-full border transition-all shrink-0 cursor-pointer ${
              isAmbiancePlaying
                ? 'bg-[#9B2C2C]/15 border-[#9B2C2C] text-[#9B2C2C] dark:text-[#E05D5D] animate-pulse'
                : 'border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Music className="w-4 h-4 shrink-0" />
          </button>

          {/* Global Classical Font Engine Selector */}
          <div className="relative shrink-0">
            <button
              id="tour-font"
              onClick={() => setShowFontMenu(!showFontMenu)}
              className="flex items-center space-x-1.5 px-2 sm:px-2.5 py-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0 whitespace-nowrap cursor-pointer"
              title="全局切换古风字体"
            >
              <Type className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D] shrink-0" />
              <span className="hidden lg:inline">{currentFont.name}</span>
            </button>

            {showFontMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowFontMenu(false)} />
                <div
                  className="absolute right-0 mt-2 w-64 bg-[#F8F5EC] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-lg shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onClick={() => setShowFontMenu(false)}
                >
                  <div className="px-2 py-1.5 border-b border-[#E2DDD0] dark:border-[#2E343B] mb-1">
                    <p className="text-xs font-semibold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      全局墨香字库引擎
                    </p>
                    <p className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                      一键平滑响应全站界面与阅读器
                    </p>
                  </div>
                  <div className="space-y-1">
                    {availableFonts.map((font) => (
                      <button
                        key={font.id}
                        onClick={() => setFont(font.id)}
                        className={`w-full text-left px-2.5 py-2 rounded text-xs transition-colors flex items-center justify-between cursor-pointer ${
                          currentFont.id === font.id
                            ? 'bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
                            : 'text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                        style={{ fontFamily: font.cssFamily }}
                      >
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-sm">{font.name}</span>
                            {font.id === 'ziqu-moxiang' && (
                              <span className="text-[9px] bg-[#9B2C2C] text-white px-1 rounded-sm">
                                默认
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] opacity-70 font-sans">{font.category}</p>
                        </div>
                        {currentFont.id === font.id && <CheckCircle2 className="w-4 h-4 text-[#9B2C2C] shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Day / Night Toggle */}
          <button
            onClick={toggleDarkMode}
            className="p-2 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
            title={isDarkMode ? '切换宣纸白昼' : '切换远山黛夜'}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400 shrink-0" /> : <Moon className="w-4 h-4 text-[#5C3A21] shrink-0" />}
          </button>

          {/* User Logged In Experience */}
          {user ? (
            <>
              {/* Daily Sign-In & Diamonds */}
              <button
                id="tour-checkin"
                onClick={onOpenCheckIn}
                className="flex items-center space-x-1 sm:space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-gradient-to-r from-[#D4AF37]/20 to-[#B8860B]/10 border border-[#D4AF37]/40 text-xs font-medium text-[#7C5A14] dark:text-[#F1C40F] hover:brightness-105 transition-all shadow-2xs shrink-0 whitespace-nowrap cursor-pointer"
                title="每日签到领灵石钻石"
              >
                <Gem className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="font-semibold">{userProfile?.diamonds ?? 0}</span>
                <span className="hidden sm:inline text-[10px] bg-[#D4AF37]/30 px-1 rounded shrink-0">
                  签到
                </span>
              </button>

              {/* Notifications */}
              <button
                onClick={onOpenNotifications}
                className="relative p-2 rounded-full border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
                title="雅笺信使通知"
              >
                <Bell className="w-4 h-4 shrink-0" />
                {unreadNotifsCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#9B2C2C] ring-2 ring-[#F8F5EC] dark:ring-[#141619]" />
                )}
              </button>

              {/* Profile Avatar & Dropdown */}
              <div className="relative shrink-0">
                <button
                  id="tour-profile"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#9B2C2C]/50 hover:ring-2 hover:ring-[#9B2C2C] transition-all shrink-0 cursor-pointer"
                >
                  <img
                    src={userProfile?.avatarUrl || user.photoURL || DEFAULT_SCHOLAR_AVATAR}
                    alt="头像"
                    className="w-full h-full object-cover"
                  />
                </button>

                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                    <div
                      className="absolute right-0 mt-2 w-52 bg-[#F8F5EC] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] rounded-lg shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                      onClick={() => setShowUserMenu(false)}
                    >
                      <div className="px-4 py-2 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                        <p className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8] truncate font-serif">
                          {userProfile?.displayName || user.displayName || '文雅客'}
                        </p>
                        <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] truncate">
                          {user.email}
                        </p>
                        <div className="mt-1 flex items-center space-x-1">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif">
                            {userProfile?.role === 'admin' ? '最高掌印司' : isAuthor ? '翰林学士(作者)' : '墨客雅士'}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => onSelectTab('profile')}
                        className="w-full text-left px-4 py-2 text-xs text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 flex items-center space-x-2 cursor-pointer font-serif"
                      >
                        <User className="w-4 h-4 text-[#6B655C] shrink-0" />
                        <span>文轩中心与设置</span>
                      </button>

                      <button
                        onClick={() => onSelectTab('bookshelf')}
                        className="w-full text-left px-4 py-2 text-xs text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 flex items-center space-x-2 cursor-pointer font-serif"
                      >
                        <Library className="w-4 h-4 text-[#6B655C] shrink-0" />
                        <span>我的藏书架</span>
                      </button>

                      <button
                        onClick={() => onSelectTab('author-studio')}
                        className="w-full text-left px-4 py-2 text-xs text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 flex items-center space-x-2 cursor-pointer font-serif"
                      >
                        <Feather className="w-4 h-4 text-[#6B655C] shrink-0" />
                        <span>墨香创作后台</span>
                      </button>

                      <div className="border-t border-[#E2DDD0] dark:border-[#2E343B] my-1" />

                      <button
                        onClick={signOutUser}
                        className="w-full text-left px-4 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer font-serif"
                      >
                        退出雅集
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <button
              onClick={() => setIsLoginModalOpen(true)}
              className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-md bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-medium tracking-wide shadow-2xs transition-colors shrink-0 whitespace-nowrap cursor-pointer font-serif"
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>登录墨香阁</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Navigation Strip (overflow-x-auto whitespace-nowrap no-scrollbar) */}
      <nav className="md:hidden flex items-center space-x-2 px-3 py-2 border-t border-[#E2DDD0]/80 dark:border-[#2E343B]/80 overflow-x-auto whitespace-nowrap no-scrollbar bg-[#F8F5EC]/90 dark:bg-[#141619]/90">
        <button
          onClick={() => onSelectTab('explore')}
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
            currentTab === 'explore'
              ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
              : 'text-[#6B655C] dark:text-[#9BA2AA] bg-black/5 dark:bg-white/5 hover:text-[#2C2C2C]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span>藏书楼</span>
        </button>

        <button
          onClick={() => onSelectTab('bookshelf')}
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
            currentTab === 'bookshelf'
              ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
              : 'text-[#6B655C] dark:text-[#9BA2AA] bg-black/5 dark:bg-white/5 hover:text-[#2C2C2C]'
          }`}
        >
          <Library className="w-3.5 h-3.5 shrink-0" />
          <span>我的书架</span>
        </button>

        <button
          onClick={() => onSelectTab('author-studio')}
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
            currentTab === 'author-studio'
              ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
              : 'text-[#6B655C] dark:text-[#9BA2AA] bg-black/5 dark:bg-white/5 hover:text-[#2C2C2C]'
          }`}
        >
          <Feather className="w-3.5 h-3.5 shrink-0" />
          <span>墨香翰林</span>
        </button>

        <button
          onClick={() => onSelectTab('profile')}
          className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
            currentTab === 'profile'
              ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
              : 'text-[#6B655C] dark:text-[#9BA2AA] bg-black/5 dark:bg-white/5 hover:text-[#2C2C2C]'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span>个人文轩</span>
        </button>

        {isAdmin && (
          <button
            onClick={() => onSelectTab('admin-panel')}
            className={`flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-serif transition-colors shrink-0 whitespace-nowrap cursor-pointer ${
              currentTab === 'admin-panel'
                ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
                : 'text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/10 font-bold'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>掌印司</span>
          </button>
        )}
      </nav>
    </header>
  );
};
