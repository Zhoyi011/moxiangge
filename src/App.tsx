/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FontProvider } from './context/FontContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ReaderProvider } from './context/ReaderContext';
import { SyncProvider } from './context/SyncContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { ShellLayout } from './components/ShellLayout';
import { ConciergeModal } from './components/ConciergeModal';
import { ReaderView } from './components/ReaderView';
import { CheckInModal } from './components/CheckInModal';
import { NotificationDrawer } from './components/NotificationDrawer';
import { ProfileCompleteModal } from './components/ProfileCompleteModal';
import { LoginModal } from './components/LoginModal';
import { JoyrideTour } from './components/JoyrideTour';

import { ExplorePage } from './pages/ExplorePage';
import { BookshelfPage } from './pages/BookshelfPage';
import { AuthorStudioPage } from './pages/AuthorStudioPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthorProfilePage } from './pages/AuthorProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { DataSecurityWrapper } from './components/DataSecurityWrapper';
import { LanguageProvider } from './context/LanguageContext';
import { SpotlightSearchModal } from './components/SpotlightSearchModal';

import { fetchUserNotifications } from './services/db';

function ShellApp() {
  const {
    user,
    isCloudAuthenticated,
    showJoyride,
    setShowJoyride,
    isProfileModalOpen,
    setIsProfileModalOpen,
    isLoginModalOpen,
    setIsLoginModalOpen,
  } = useAuth();
  const { showToast } = useToast();

  // Listen for device kick-out and offline integrity tamper notifications
  useEffect(() => {
    const handleKicked = (e: any) => {
      showToast(e.detail?.message || '该设备已被主控端踢出下线，隐私凭据已失效。', 'info');
    };
    const handleIntegrityAlert = (e: any) => {
      showToast(
        e.detail?.message || '检测到离线缓存完整性校验异常，建议立即清理并重新同步离线资源。',
        'error'
      );
    };
    window.addEventListener('moxiang_device_kicked', handleKicked);
    window.addEventListener('moxiang_integrity_alert', handleIntegrityAlert);
    return () => {
      window.removeEventListener('moxiang_device_kicked', handleKicked);
      window.removeEventListener('moxiang_integrity_alert', handleIntegrityAlert);
    };
  }, [showToast]);

  // Hash-based routing to prevent 404 on Capacitor APK & Tauri/EXE
  const [currentTab, setCurrentTab] = useState<string>(() => {
    const hash = window.location.hash.replace('#/', '').replace('#', '');
    return hash || 'explore';
  });

  const [showCheckInModal, setShowCheckInModal] = useState<boolean>(false);
  const [showNotifDrawer, setShowNotifDrawer] = useState<boolean>(false);
  const [showConcierge, setShowConcierge] = useState<boolean>(false);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState<number>(0);

  // Sync hash routing
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#/', '').replace('#', '');
      if (hash) {
        setCurrentTab(hash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToTab = (tab: string) => {
    setCurrentTab(tab);
    window.location.hash = `#/${tab}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Refresh unread notifications count (only when authenticated against Firestore)
  const refreshUnreadCount = async () => {
    if (user && isCloudAuthenticated) {
      try {
        const notifs = await fetchUserNotifications(user.uid);
        const unread = notifs.filter(n => !n.read).length;
        setUnreadNotifsCount(unread);
      } catch (e) {
        // silent catch
      }
    } else {
      setUnreadNotifsCount(0);
    }
  };

  useEffect(() => {
    refreshUnreadCount();
    const interval = setInterval(refreshUnreadCount, 15000);
    return () => clearInterval(interval);
  }, [user, isCloudAuthenticated]);

  const [showSpotlight, setShowSpotlight] = useState<boolean>(false);

  // Global Ctrl+K / Cmd+K Spotlight Search shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSpotlight((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <ShellLayout
      currentTab={currentTab}
      onSelectTab={navigateToTab}
      onOpenNotifications={() => setShowNotifDrawer(true)}
      onOpenCheckIn={() => setShowCheckInModal(true)}
      onOpenConcierge={() => setShowConcierge(true)}
      onOpenSpotlight={() => setShowSpotlight(true)}
      unreadNotifsCount={unreadNotifsCount}
    >
      {/* Route Switcher wrapped in Framer Motion physics animation */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
          className="w-full"
        >
          {currentTab === 'explore' && <ExplorePage />}
          {currentTab === 'bookshelf' && <BookshelfPage onExplore={() => navigateToTab('explore')} />}
          {currentTab === 'author-studio' && <AuthorStudioPage />}
          {(currentTab === 'admin' || currentTab === 'admin-panel') && <AdminPanelPage />}
          {currentTab.startsWith('author/') && (
            <AuthorProfilePage
              authorId={currentTab.replace('author/', '')}
              onBack={() => navigateToTab('explore')}
            />
          )}
          {(currentTab === 'settings' || currentTab === 'profile') && (
            <DataSecurityWrapper
              title="个人名籍与系统设置 · 隐私保全中"
              subtitle="检测到视窗失去焦点或切入后台，已即时应用高斯模糊与金印遮罩保护个人名籍、敏感隐私与登录装置数据。"
            >
              <SettingsPage />
            </DataSecurityWrapper>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Persistent Zero-Interruption Reader Shell & PiP Player */}
      <ReaderView />

      {/* Intelligent Classical AI Concierge Modal */}
      <ConciergeModal
        isOpen={showConcierge}
        onClose={() => setShowConcierge(false)}
        onNavigateTab={navigateToTab}
      />

      {/* Spotlight Fuzzy Full-Text Search Modal (Fuse.js) */}
      <SpotlightSearchModal
        isOpen={showSpotlight}
        onClose={() => setShowSpotlight(false)}
      />

      {/* Modals & Drawers */}
      <CheckInModal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
      />

      <NotificationDrawer
        isOpen={showNotifDrawer}
        onClose={() => setShowNotifDrawer(false)}
        onRefreshCount={refreshUnreadCount}
      />

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      <ProfileCompleteModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onCompleted={() => {
          setShowJoyride(true);
        }}
      />

      {/* React Joyride Newbie Onboarding Tour */}
      <JoyrideTour
        run={showJoyride}
        onFinish={() => setShowJoyride(false)}
      />
    </ShellLayout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ThemeProvider>
        <FontProvider>
          <LanguageProvider>
            <AuthProvider>
              <SyncProvider>
                <ReaderProvider>
                  <ShellApp />
                </ReaderProvider>
              </SyncProvider>
            </AuthProvider>
          </LanguageProvider>
        </FontProvider>
      </ThemeProvider>
    </ToastProvider>
  );
}
