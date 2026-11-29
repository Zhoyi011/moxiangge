/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import {
  AppNotification,
  fetchUserNotifications,
  markNotificationAsRead,
  Announcement,
  fetchAnnouncements,
} from '../services/db';
import { X, Bell, Gem, Sparkles, Inbox, ScrollText, Pin, ExternalLink } from 'lucide-react';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshCount: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  onRefreshCount,
}) => {
  const { user, isCloudAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<'notifications' | 'announcements'>('notifications');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [expandedAnnoId, setExpandedAnnoId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isMobile, setIsMobile] = useState<boolean>(() => window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const annos = await fetchAnnouncements();
      setAnnouncements(annos);
      if (user && isCloudAuthenticated) {
        const list = await fetchUserNotifications(user.uid);
        setNotifications(list);
      } else {
        setNotifications([]);
      }
    } catch (e) {
      console.error('Failed to load notifications or announcements:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, user, isCloudAuthenticated]);

  const getCategoryBadge = (category?: string) => {
    switch (category) {
      case 'activity':
        return { label: '活动', className: 'bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] border-[#D4AF37]/40' };
      case 'update':
        return { label: '更新', className: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' };
      case 'maintenance':
        return { label: '维护', className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' };
      case 'notice':
      default:
        return { label: '要闻', className: 'bg-[#9B2C2C]/15 text-[#9B2C2C] dark:text-[#E05D5D] border-[#9B2C2C]/30' };
    }
  };

  const handleMarkAsRead = async (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    try {
      await markNotificationAsRead(notifId);
      onRefreshCount();
    } catch (e) {
      console.error('Failed to mark read:', e);
    }
  };

  // Spring physics matching 墨香阁 classical aesthetic
  const springConfig = {
    type: 'spring' as const,
    stiffness: 300,
    damping: 30,
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end select-none">
          {/* Backdrop with fade transition */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Drawer: Bottom Sheet on Mobile with drag-to-dismiss, Right Drawer on Desktop */}
          <motion.div
            layout
            initial={isMobile ? { y: '100%' } : { x: '100%' }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={isMobile ? { y: '100%' } : { x: '100%' }}
            transition={springConfig}
            drag={isMobile ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100 || info.velocity.y > 350) {
                onClose();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full md:max-w-md max-h-[90vh] md:max-h-full md:h-full bg-[#F8F5EC] dark:bg-[#1D2126] border-t md:border-t-0 md:border-l border-[#E2DDD0] dark:border-[#2E343B] rounded-t-2xl md:rounded-none shadow-2xl flex flex-col justify-between overflow-hidden z-10 font-serif"
          >
            {/* Mobile Drag Indicator Handle */}
            {isMobile && (
              <div className="w-full flex justify-center pt-2 pb-1 bg-[#F2EFE5] dark:bg-[#141619] cursor-grab active:cursor-grabbing">
                <div className="w-12 h-1.5 rounded-full bg-[#D4CEBF] dark:bg-[#3E454F]" />
              </div>
            )}

            {/* Header */}
            <div className="p-4 border-b border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#141619] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] flex items-center justify-center font-bold">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8] tracking-wide">
                      雅笺信使 · 消息与公告
                    </h4>
                    <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                      读者打赏收益、合作请柬与平台官宣通告
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-full text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white transition-colors cursor-pointer"
                  title="关闭抽屉"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs Switcher */}
              <div className="p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] flex items-center space-x-1">
                <button
                  onClick={() => setActiveTab('notifications')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                    activeTab === 'notifications'
                      ? 'bg-[#9B2C2C] text-white font-bold shadow-xs'
                      : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
                  }`}
                >
                  <span>私人来信</span>
                  {notifications.filter((n) => !n.read).length > 0 && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-red-600 text-white font-mono">
                      {notifications.filter((n) => !n.read).length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('announcements')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                    activeTab === 'announcements'
                      ? 'bg-[#9B2C2C] text-white font-bold shadow-xs'
                      : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C]'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>平台通告 ({announcements.length})</span>
                </button>
              </div>
            </div>

            {/* Notification / Announcement List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loading ? (
                <div className="py-12 text-center text-xs text-[#6B655C] dark:text-[#9BA2AA] animate-pulse">
                  正在查阅飞鸽传书与官告...
                </div>
              ) : activeTab === 'notifications' ? (
                notifications.length === 0 ? (
                  <div className="py-20 text-center">
                    <Inbox className="w-10 h-10 mx-auto text-[#6B655C]/40 mb-3" />
                    <p className="text-sm font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                      素笺未展，暂无新信
                    </p>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                      当您收到读者打赏、合作请柬或作者更新时，将在此呈现
                    </p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <motion.div
                      key={n.id}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => !n.read && handleMarkAsRead(n.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                        !n.read
                          ? 'bg-[#F2EFE5] dark:bg-[#141619] border-[#9B2C2C]/40 ring-1 ring-[#9B2C2C]/20 shadow-xs'
                          : 'bg-[#F8F5EC] dark:bg-[#1D2126] border-[#E2DDD0] dark:border-[#2E343B] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center space-x-1.5">
                          {n.type === 'reward' ? (
                            <Gem className="w-4 h-4 text-[#D4AF37]" />
                          ) : (
                            <Sparkles className="w-4 h-4 text-[#9B2C2C] dark:text-[#E05D5D]" />
                          )}
                          <span className="text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                            {n.title}
                          </span>
                        </div>
                        {!n.read && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#9B2C2C] text-white">
                            未读
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                        {n.content}
                      </p>
                    </motion.div>
                  ))
                )
              ) : announcements.length === 0 ? (
                <div className="py-20 text-center">
                  <ScrollText className="w-10 h-10 mx-auto text-[#6B655C]/40 mb-3" />
                  <p className="text-sm font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                    阁中宁谧，暂无官告
                  </p>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
                    掌印司与考工司发布最新通告、庆典活动后将在此布告天下
                  </p>
                </div>
              ) : (
                announcements.map((anno) => {
                  const badge = getCategoryBadge(anno.category);
                  const isExpanded = expandedAnnoId === anno.id;
                  return (
                    <motion.div
                      key={anno.id}
                      layout
                      className="p-4 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5]/70 dark:bg-[#141619]/70 space-y-2 shadow-xs transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-serif font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                          {anno.isPinned && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#7C5A14] dark:text-[#F1C40F] flex items-center space-x-0.5 border border-[#D4AF37]/40 font-serif">
                              <Pin className="w-2.5 h-2.5" />
                              <span>置顶</span>
                            </span>
                          )}
                          <span className="text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8] font-serif">
                            {anno.title}
                          </span>
                        </div>

                        <div className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] flex items-center space-x-2 pt-0.5">
                          <span>布告人：{anno.author || '最高掌印司'}</span>
                        </div>
                      </div>

                      <p className={`text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed whitespace-pre-line ${
                        !isExpanded ? 'line-clamp-3' : ''
                      }`}>
                        {anno.content}
                      </p>

                      {anno.content.length > 80 && (
                        <button
                          onClick={() => setExpandedAnnoId(isExpanded ? null : anno.id)}
                          className="text-[11px] text-[#9B2C2C] dark:text-[#E05D5D] hover:underline cursor-pointer block pt-1"
                        >
                          {isExpanded ? '收起全文 ▴' : '展开阅读全文 ▾'}
                        </button>
                      )}
                    </motion.div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-[#E2DDD0] dark:border-[#2E343B] bg-[#F2EFE5] dark:bg-[#141619] text-center text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
              墨香阁通告与信使 · 掌印司安全验真
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
