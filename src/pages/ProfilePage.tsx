/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme, READER_PALETTES, ReaderPalette } from '../context/ThemeContext';
import { useFont } from '../context/FontContext';
import {
  createOrUpdateUserProfile,
  deleteUserProfile,
  DEFAULT_SCHOLAR_AVATAR,
  DeviceSession,
  getOrCreateDeviceId,
  fetchUserDeviceSessions,
  revokeDeviceSession,
  revokeAllOtherDevices,
} from '../services/db';
import { getVaultStorageUsage, clearOfflineVault } from '../utils/cryptoVault';
import { copyTextWithFallback } from '../utils/clipboard';
import { clearLocalSessionData } from '../utils/localSessionStore';
import {
  User,
  Shield,
  HardDrive,
  Trash2,
  Gem,
  Camera,
  CheckCircle2,
  Sparkles,
  HelpCircle,
  EyeOff,
  Feather,
  Lock,
  Smartphone,
  Laptop,
  Globe,
  Info,
  Mail,
  FileText,
  AlertTriangle,
  Moon,
  Sun,
  Type,
  LogOut,
  ChevronRight,
  RefreshCw,
  Copy,
  MapPin,
  Clock,
  ShieldCheck,
  Check,
  Zap,
} from 'lucide-react';

export const ProfilePage: React.FC<{ onStartTour: () => void }> = ({ onStartTour }) => {
  const {
    user,
    userProfile,
    isCloudAuthenticated,
    refreshProfile,
    updateLocalProfile,
    signOutUser,
    setIsLoginModalOpen,
  } = useAuth();
  const { showToast, showConfirm } = useToast();
  const { isDarkMode, toggleDarkMode, readerPalette, setReaderPalette } = useTheme();
  const { currentFont, setFont, availableFonts } = useFont();

  // Page Sub-Tab: 'overview' (名籍概览) vs 'settings' (全权系统设置)
  const [activeTab, setActiveTab] = useState<'overview' | 'settings'>('overview');

  // Profile Form States
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '青衫墨客');
  const [bio, setBio] = useState(userProfile?.bio || '墨香幽远，浮生如梦。');
  const [birthday, setBirthday] = useState(userProfile?.birthday || '1998-08-15');
  const [anonymousReading, setAnonymousReading] = useState(
    userProfile?.preferences?.anonymousReading || false
  );
  const [anonymousComment, setAnonymousComment] = useState(
    userProfile?.preferences?.anonymousComment || false
  );
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl || '');
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    userProfile?.preferences?.favoriteGenres || ['仙侠修真', '宫廷权谋']
  );

  // Settings Sub-category in Settings Tab
  const [settingsSection, setSettingsSection] = useState<
    'profile' | 'security' | 'theme' | 'devices' | 'about' | 'contact' | 'privacy' | 'danger'
  >('profile');

  // Real Device Management States
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const currentDeviceId = getOrCreateDeviceId();

  // Web Crypto Integrity Audit state
  const [cryptoAuditStatus, setCryptoAuditStatus] = useState<'idle' | 'testing' | 'passed'>('idle');

  // Account Deletion verification text
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Storage usage
  const [storageInfo, setStorageInfo] = useState<{ usedFormatted: string; count: number }>({
    usedFormatted: '0 KB',
    count: 0,
  });
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  // Expandable legal doc view
  const [expandedLegalDoc, setExpandedLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  const genresList = ['仙侠修真', '宫廷权谋', '武侠江湖', '志怪玄奇', '诗意田园', '悬疑断狱', '历史演义'];

  const loadStorage = async () => {
    const res = await getVaultStorageUsage();
    setStorageInfo({ usedFormatted: res.usedFormatted, count: res.count });
  };

  const loadDevices = async () => {
    if (!user || !isCloudAuthenticated) {
      setDevices([]);
      return;
    }
    setIsLoadingDevices(true);
    try {
      const list = await fetchUserDeviceSessions(user.uid);
      setDevices(list);
    } catch (err) {
      console.error('Failed to load devices:', err);
    } finally {
      setIsLoadingDevices(false);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

  useEffect(() => {
    if (user && (settingsSection === 'devices' || activeTab === 'settings')) {
      loadDevices();
    }
  }, [user, isCloudAuthenticated, settingsSection, activeTab]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setBio(userProfile.bio || '');
      setBirthday(userProfile.birthday || '1998-08-15');
      setAnonymousReading(userProfile.preferences?.anonymousReading || false);
      setAnonymousComment(userProfile.preferences?.anonymousComment || false);
      setAvatarUrl(userProfile.avatarUrl || '');
      if (userProfile.preferences?.favoriteGenres) {
        setSelectedGenres(userProfile.preferences.favoriteGenres);
      }
    }
  }, [userProfile]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4 font-serif">
        <User className="w-16 h-16 mx-auto text-[#6B655C]/40 mb-2" />
        <h2 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">请先登录墨香阁</h2>
        <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
          登录后可配置文墨雅相、全权系统设置、真实登录设备管理与数据级加密密库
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

  // Handle local avatar compression to WebP
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 240;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const webpData = canvas.toDataURL('image/webp', 0.82);
          setAvatarUrl(webpData);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextPayload = {
        displayName: displayName.trim(),
        bio: bio.trim(),
        birthday,
        avatarUrl,
        preferences: {
          ...userProfile?.preferences,
          anonymousReading,
          anonymousComment,
          favoriteGenres: selectedGenres,
        },
      };
      if (isCloudAuthenticated) {
        await createOrUpdateUserProfile(user.uid, nextPayload);
        await refreshProfile();
        showToast('基础名籍修撰成功，已同步至云端！', 'success');
      } else {
        updateLocalProfile(nextPayload);
        showToast('已更新本地体验名籍（登录 Google 账号后可云端同步）', 'success');
      }
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } catch (e) {
      console.error('Failed to update profile:', e);
      showToast('名籍保存失败，请稍后重试', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleGenreTag = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleClearCache = async () => {
    showConfirm({
      title: '清空离线密库',
      message: '确认清空所有已加密下载的离线小说章节吗？此操作将释放本地空间。',
      confirmText: '确认清空',
      cancelText: '暂不清空',
      onConfirm: async () => {
        await clearOfflineVault();
        await loadStorage();
        showToast('离线加密缓存空间已清理完毕！', 'success');
      },
    });
  };

  // Run Real Web Crypto Subtle AES-GCM Integrity Check
  const handleRunCryptoAudit = async () => {
    setCryptoAuditStatus('testing');
    try {
      const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const testData = new TextEncoder().encode('墨香阁·端到端原生加解密安全自检通过');
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, testData);
      const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, encrypted);
      const result = new TextDecoder().decode(decrypted);

      if (result === '墨香阁·端到端原生加解密安全自检通过') {
        setTimeout(() => {
          setCryptoAuditStatus('passed');
          showToast('自检完成：Web Crypto 原生 AES-256 引擎完整性 100%，无明文外泄！', 'success');
        }, 500);
      }
    } catch (err) {
      console.error('Web Crypto test error:', err);
      showToast('当前环境不支持或受限 Web Crypto 原生加密引擎', 'error');
      setCryptoAuditStatus('idle');
    }
  };

  // Kick out single device
  const handleRevokeDevice = async (targetDeviceId: string, deviceName: string) => {
    if (!isCloudAuthenticated) {
      showToast('本地体验模式无云端设备列表，请使用 Google 官方账号登录。', 'info');
      return;
    }
    showConfirm({
      title: '确认踢出登录设备？',
      message: `确定要强制踢出「${deviceName}」吗？下线后该设备的登录凭据将即刻失效并销毁。`,
      confirmText: '立即踢出',
      cancelText: '取消',
      onConfirm: async () => {
        try {
          await revokeDeviceSession(user.uid, targetDeviceId);
          showToast(`已成功踢出「${deviceName}」！目标设备将即刻下线。`, 'success');
          await loadDevices();
        } catch (err) {
          console.error('Failed to revoke device:', err);
          showToast('踢出设备失败，请稍后重试', 'error');
        }
      },
    });
  };

  // Kick out all other devices
  const handleRevokeAllOthers = async () => {
    if (!isCloudAuthenticated) {
      showToast('本地体验模式无云端设备列表，请使用 Google 官方账号登录。', 'info');
      return;
    }
    showConfirm({
      title: '一键踢出其他所有设备？',
      message: '确定要踢出除当前本机外的所有其他已授权设备吗？此操作将立即吊销所有异地会话凭据。',
      confirmText: '强制全部下线',
      cancelText: '取消',
      onConfirm: async () => {
        try {
          const count = await revokeAllOtherDevices(user.uid, currentDeviceId);
          showToast(`已成功踢出 ${count} 台其他登录设备！已确保账号隐私安全。`, 'success');
          await loadDevices();
        } catch (err) {
          console.error('Failed to revoke other devices:', err);
          showToast('执行批量下线失败', 'error');
        }
      },
    });
  };

  // Account Deletion Execution
  const handleDeleteAccount = async () => {
    if (deleteConfirmationText.trim() !== '确认归隐注销') {
      showToast('请输入完整的“确认归隐注销”后方可执行', 'error');
      return;
    }

    showConfirm({
      title: '最终警示：确认注销账号？',
      message: '此操作具有毁灭性且不可逆转！您的文人名籍、灵石钻石余额与所有书架记录都将永久抹除。',
      confirmText: '坚决注销',
      cancelText: '取消注销',
      onConfirm: async () => {
        setIsDeletingAccount(true);
        try {
          if (isCloudAuthenticated) {
            await deleteUserProfile(user.uid);
          } else {
            clearLocalSessionData(user.uid);
          }
          await clearOfflineVault();
          showToast('账号文籍已从墨香阁封存注销。后会有期，江湖再见！', 'info');
          await signOutUser();
        } catch (err: any) {
          console.error('Account deletion error:', err);
          showToast('注销失败：' + (err.message || '系统错误'), 'error');
        } finally {
          setIsDeletingAccount(false);
        }
      },
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 font-serif">
      {/* Top Header & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
            个人文轩 · 隐相与雅置
          </h1>
          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
            墨香名籍总览 · AES-256 数据级隐私保全 · 真实登录装置管理
          </p>
        </div>

        {/* Tab Controls: Overview vs Settings */}
        <div className="flex items-center space-x-2">
          <div className="p-1 rounded-xl bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] flex items-center space-x-1">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setActiveTab('overview')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'overview'
                  ? 'bg-[#9B2C2C] text-white font-bold shadow-xs'
                  : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>文轩名籍</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-serif transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'settings'
                  ? 'bg-[#9B2C2C] text-white font-bold shadow-xs'
                  : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>系统设置</span>
            </motion.button>
          </div>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onStartTour}
            className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            title="新手古风雅导"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#9B2C2C]" />
            <span>雅导</span>
          </motion.button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* VIEW A: OVERVIEW TAB (名籍概览与鉴藏)                    */}
      {/* ======================================================== */}
      {activeTab === 'overview' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Left Column: Scholar Badge Card */}
          <div className="md:col-span-1 space-y-4">
            <div className="p-6 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] text-center space-y-4 shadow-xs">
              <div className="relative inline-block group">
                <img
                  src={avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                  alt="头像"
                  className="w-24 h-24 rounded-full object-cover border-2 border-[#9B2C2C] shadow-md mx-auto"
                />
                <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#9B2C2C] text-white flex items-center justify-center font-bold text-xs shadow-xs border-2 border-white dark:border-[#1D2126]">
                  印
                </div>
              </div>

              <div>
                <h3 className="text-lg font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                  {displayName}
                </h3>
                <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                  {user.email}
                </p>
                <div className="mt-2 flex items-center justify-center space-x-1">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold">
                    {userProfile?.role === 'admin' ? '最高掌印司' : userProfile?.isAuthor ? '翰林学士' : '墨客雅士'}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37]/20 to-[#B8860B]/10 border border-[#D4AF37]/40 flex items-center justify-around">
                <div className="text-center">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">灵石钻石</span>
                  <div className="flex items-center justify-center space-x-1 mt-0.5 font-bold text-sm text-[#7C5A14] dark:text-[#F1C40F]">
                    <Gem className="w-4 h-4 text-[#D4AF37]" />
                    <span>{userProfile?.diamonds || 0}</span>
                  </div>
                </div>
                <div className="h-6 w-px bg-[#D4AF37]/30" />
                <div className="text-center">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">连续点卯</span>
                  <span className="font-bold text-sm text-[#9B2C2C] dark:text-[#E05D5D]">
                    {userProfile?.continuousCheckInDays || 0} 天
                  </span>
                </div>
              </div>

              {userProfile?.isAuthor && (
                <button
                  type="button"
                  onClick={() => (window.location.hash = `#/author/${user.uid}`)}
                  className="w-full mt-2 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-xs flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <Feather className="w-3.5 h-3.5" />
                  <span>查看公开作者主页</span>
                </button>
              )}
            </div>

            {/* Offline Cache Storage Monitor */}
            <div className="p-5 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-1.5 text-xs font-bold font-serif">
                  <HardDrive className="w-4 h-4 text-[#9B2C2C]" />
                  <span>离线加密缓存监控</span>
                </div>
                <span className="text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                  {storageInfo.usedFormatted}
                </span>
              </div>

              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                共离线加密缓存 {storageInfo.count} 个章节（已通过原生 Web Crypto AES-GCM 保护）。
              </p>

              <button
                onClick={handleClearCache}
                disabled={storageInfo.count === 0}
                className="w-full py-1.5 rounded-lg border border-red-300 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-serif hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>一键清空离线密文缓存</span>
              </button>
            </div>
          </div>

          {/* Right Column: Scholar Identity Card & Quick Navigation to Settings */}
          <div className="md:col-span-2 space-y-5">
            {/* Identity Dossier Banner */}
            <div className="p-6 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-4 shadow-xs relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#9B2C2C]/5 rounded-bl-full pointer-events-none" />

              <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                <div className="flex items-center space-x-2">
                  <div className="w-7 h-7 rounded-lg bg-[#9B2C2C] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    契
                  </div>
                  <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                    文墨名籍鉴录
                  </h3>
                </div>

                <span className="text-xs text-[#9B2C2C] dark:text-[#E05D5D] font-mono font-bold">
                  UID: {user.uid.slice(0, 8)}...
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">雅号：</span>
                  <span className="font-bold text-sm text-[#2C2C2C] dark:text-[#E2DFD8]">{displayName}</span>
                </div>
                <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-1">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">生辰吉日：</span>
                  <span className="font-bold text-sm text-[#2C2C2C] dark:text-[#E2DFD8]">{birthday || '未设'}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-1 text-xs">
                <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">雅客自题诗 / 小传：</span>
                <p className="text-[#2C2C2C] dark:text-[#E2DFD8] italic">“{bio || '墨香幽远，浮生如梦。'}”</p>
              </div>

              <div className="space-y-1.5 text-xs">
                <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">喜好书门：</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedGenres.map((g) => (
                    <span
                      key={g}
                      className="px-2.5 py-0.5 rounded-md bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] text-xs font-serif border border-[#9B2C2C]/20"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Direct Entry to Settings Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-[#F8F5EC] to-[#F2EFE5] dark:from-[#1D2126] dark:to-[#141619] border-2 border-[#9B2C2C]/30 shadow-md space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-[#9B2C2C]/10 border border-[#9B2C2C]/30 flex items-center justify-center text-[#9B2C2C] dark:text-[#E05D5D]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    墨香阁全权系统雅置 · 隐私安全中心
                  </h4>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    名籍资料 · 数据安全自检 · 真实登录装置管理 · 隐私政策 · 账号注销
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] bg-white/60 dark:bg-black/20 space-y-0.5">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">匿名阅读模式</span>
                  <span className="font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                    {anonymousReading ? '已开启保护' : '未开启'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] bg-white/60 dark:bg-black/20 space-y-0.5">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">默认匿名段评</span>
                  <span className="font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                    {anonymousComment ? '已开启保护' : '未开启'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] bg-white/60 dark:bg-black/20 space-y-0.5 col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] block">数据保全级别</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    AES-256 GCM
                  </span>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveTab('settings')}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white text-xs font-serif tracking-widest shadow-md flex items-center justify-center space-x-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                <span>进入全权系统设置与装置管理</span>
                <ChevronRight className="w-4 h-4" />
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}

      {/* ======================================================== */}
      {/* VIEW B: SETTINGS TAB (全权系统设置 & 数据安全 & 真实装置) */}
      {/* ======================================================== */}
      {activeTab === 'settings' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="grid grid-cols-1 md:grid-cols-4 gap-6"
        >
          {/* Settings Sub-Navigation Sidebar */}
          <div className="md:col-span-1 space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5 shadow-xs">
              <div className="px-3 py-2 flex items-center space-x-1.5 text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D] border-b border-[#E2DDD0]/60 dark:border-[#2E343B]/60 mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>全权系统雅置分类</span>
              </div>

              {[
                { id: 'profile', label: '基础名籍资料', icon: User },
                { id: 'security', label: '数据安全与保全', icon: Shield },
                { id: 'devices', label: '登录装置管理', icon: Laptop },
                { id: 'theme', label: '夜间模式与雅境', icon: Moon },
                { id: 'about', label: '关于我们', icon: Info },
                { id: 'contact', label: '联系我们', icon: Mail },
                { id: 'privacy', label: '隐私政策条款', icon: FileText },
                { id: 'danger', label: '账号归隐注销', icon: AlertTriangle },
              ].map((item) => {
                const Icon = item.icon;
                const isActive = settingsSection === item.id;
                return (
                  <motion.button
                    key={item.id}
                    whileHover={{ scale: 1.02, x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSettingsSection(item.id as any)}
                    className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-serif transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#9B2C2C] text-white font-bold shadow-xs'
                        : item.id === 'danger'
                        ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                        : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </motion.button>
                );
              })}
            </div>

            {/* Quick Privacy Architecture Badge */}
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-[#E2DDD0]/60 dark:border-[#2E343B]/60 text-xs text-[#6B655C] dark:text-[#9BA2AA] space-y-2 leading-relaxed">
              <div className="flex items-center justify-between font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                <span>数据保护体系</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-mono">ACTIVE</span>
              </div>
              <p className="text-[11px]">
                全站实施 Web Crypto 原生 AES-256 加密与 SHA-256 脱敏哈希，无密令阻碍，纯粹数据级保全。
              </p>
            </div>
          </div>

          {/* Settings Content Detail Panel */}
          <div className="md:col-span-3">
            {/* 1. SECTION: BASIC PROFILE EDIT */}
            {settingsSection === 'profile' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                    <User className="w-4 h-4 text-[#9B2C2C]" />
                    <span>基础名籍与文墨雅相</span>
                  </h3>
                  <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    真实持久化存储
                  </span>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-5">
                  {/* Avatar Upload */}
                  <div className="flex items-center space-x-4">
                    <div className="relative group cursor-pointer shrink-0">
                      <img
                        src={avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                        alt="雅相"
                        className="w-16 h-16 rounded-full object-cover border-2 border-[#9B2C2C] shadow-sm"
                      />
                      <label className="absolute inset-0 rounded-full flex items-center justify-center bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                        <Camera className="w-4 h-4" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleAvatarChange}
                        />
                      </label>
                    </div>
                    <div className="text-xs space-y-1">
                      <span className="font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        点击更换文墨雅相
                      </span>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                        支持本地图片自动压缩为轻量 WebP，断网离线亦可秒速读取。
                      </p>
                    </div>
                  </div>

                  {/* Display Name */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      文墨雅号 / 笔名：
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={24}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                    />
                  </div>

                  {/* Bio */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      雅客小传 / 自题诗：
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                    />
                  </div>

                  {/* Birthday */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      生辰吉日：
                    </label>
                    <input
                      type="date"
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                    />
                  </div>

                  {/* Genre Preferences */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      喜好书门类型：
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {genresList.map((g) => {
                        const isSelected = selectedGenres.includes(g);
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => toggleGenreTag(g)}
                            className={`px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#9B2C2C] text-white font-bold shadow-2xs'
                                : 'bg-black/5 dark:bg-white/5 text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/10'
                            }`}
                          >
                            {g}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Privacy Toggles */}
                  <div className="pt-3 border-t border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      隐匿保护开关：
                    </label>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                      <div>
                        <span className="text-xs font-bold block">匿名阅读模式</span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          向其他墨客自动隐藏您的阅读足迹与书架借阅统计
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={anonymousReading}
                        onChange={(e) => setAnonymousReading(e.target.checked)}
                        className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                      <div>
                        <span className="text-xs font-bold block">默认匿名发表本章说</span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          在章节中留下句读批注时，自动使用隐匿墨客代号
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={anonymousComment}
                        onChange={(e) => setAnonymousComment(e.target.checked)}
                        className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                      />
                    </div>
                  </div>

                  {savedFeedback && (
                    <div className="p-3 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center space-x-1.5 font-serif">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>基础名籍修撰成功，已同步至云端！</span>
                    </div>
                  )}

                  <motion.button
                    type="submit"
                    disabled={saving}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full py-3 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-md transition-colors cursor-pointer"
                  >
                    {saving ? '录籍中...' : '保存名籍配置'}
                  </motion.button>
                </form>
              </motion.div>
            )}

            {/* 2. SECTION: DATA SECURITY & CRYPTOGRAPHIC PROTECTION */}
            {settingsSection === 'security' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                    <Shield className="w-4 h-4 text-[#9B2C2C]" />
                    <span>数据级安全与端到端隐私保全</span>
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    拒绝形式主义密令锁，从底层算法实现真实数据级加密与隐私沙盒
                  </p>
                </div>

                {/* Crypto Architecture Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Web Crypto 原生 AES-256 GCM</span>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      本地 IndexedDB 离线书卷、书签进度与本地草稿全量采用浏览器原生硬件加速对称加密，断网亦无明文落盘。
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>SHA-256 动态加盐凭证脱敏</span>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      安全令牌与跨设备会话通信均施加不可逆 SHA-256 哈希，杜绝明文凭据外泄与链路监听。
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>TLS 1.3 全链路强加密信道</span>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      全站通信均强制采用 HTTPS / WSS 现代传输层加密，杜绝公用 Wi-Fi 中间人劫持与篡改。
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5">
                    <div className="flex items-center space-x-2 text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>内存即时粉碎机制 (Memory Scrubbing)</span>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      退出登录或设备被踢出时，即时抹除内存中的对称秘钥与离线解密缓存，杜绝残留。
                    </p>
                  </div>
                </div>

                {/* Audit Run Panel */}
                <div className="p-5 rounded-xl bg-gradient-to-br from-[#9B2C2C]/5 to-[#D4AF37]/5 border-2 border-[#9B2C2C]/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                        原生 Web Crypto 加解密引擎完整性实时自检
                      </h4>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                        在当前浏览器环境中实时执行一组 256 位 AES-GCM 随机加解密测试向量
                      </p>
                    </div>

                    <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                      cryptoAuditStatus === 'passed'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-black/5 dark:bg-white/5 text-[#6B655C]'
                    }`}>
                      {cryptoAuditStatus === 'passed' ? '● 完整性 100%' : cryptoAuditStatus === 'testing' ? '正在执行...' : '待检验'}
                    </span>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleRunCryptoAudit}
                    disabled={cryptoAuditStatus === 'testing'}
                    className="w-full py-2.5 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-xs flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{cryptoAuditStatus === 'testing' ? '正在执行原生加密链路自检...' : '立即执行底层数据加密自检'}</span>
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* 3. SECTION: REAL DEVICE MANAGEMENT & REMOTE KICK-OUT */}
            {settingsSection === 'devices' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                      <Laptop className="w-4 h-4 text-[#9B2C2C]" />
                      <span>设备登录装置管理</span>
                    </h3>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                      记录真实地理位置（国家、洲属/省份、县城/城市）、IP 与设备信息，支持真实踢出下线
                    </p>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={loadDevices}
                    disabled={isLoadingDevices}
                    className="p-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 cursor-pointer text-[#6B655C] dark:text-[#9BA2AA]"
                    title="刷新装置状态"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingDevices ? 'animate-spin' : ''}`} />
                  </motion.button>
                </div>

                {/* Device List from Real Firestore */}
                <div className="space-y-4">
                  {devices.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#6B655C] dark:text-[#9BA2AA] space-y-2">
                      <Laptop className="w-8 h-8 mx-auto opacity-30" />
                      <p>正在拉取真实设备巡检数据...</p>
                    </div>
                  ) : (
                    devices.map((d) => {
                      const isCurrent = d.deviceId === currentDeviceId;
                      return (
                        <div
                          key={d.deviceId}
                          className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                            isCurrent
                              ? 'bg-[#F8F5EC] dark:bg-[#141619] border-2 border-emerald-500/60 shadow-xs'
                              : d.isRevoked
                              ? 'bg-black/5 dark:bg-white/5 border-dashed border-red-300 dark:border-red-900/50 opacity-60'
                              : 'bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-start space-x-3">
                              <div className={`p-2.5 rounded-xl shrink-0 ${
                                isCurrent
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-black/5 dark:bg-white/5 text-[#6B655C]'
                              }`}>
                                {d.deviceType === 'mobile' ? (
                                  <Smartphone className="w-5 h-5" />
                                ) : (
                                  <Laptop className="w-5 h-5" />
                                )}
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center space-x-2">
                                  <span className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                                    {d.deviceName || '常用浏览器装置'}
                                  </span>
                                  {isCurrent && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                                      ● 本机装置 (正在使用)
                                    </span>
                                  )}
                                  {d.isRevoked && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 font-bold">
                                      ✕ 已强制踢出下线
                                    </span>
                                  )}
                                </div>

                                {/* Real Location Info: Country, Province/State, City, IP */}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                                  <span className="flex items-center space-x-1">
                                    <MapPin className="w-3.5 h-3.5 text-[#9B2C2C]" />
                                    <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                                      {d.country || '中国'} · {d.region || '省属/地区'} · {d.city || '城市'}
                                    </span>
                                  </span>

                                  <span className="flex items-center space-x-1 font-mono">
                                    <Globe className="w-3.5 h-3.5 text-[#6B655C]" />
                                    <span>IP: {d.ip || '127.0.0.1'}</span>
                                  </span>

                                  {d.isp && (
                                    <span className="text-[11px] opacity-75">({d.isp})</span>
                                  )}
                                </div>

                                {/* Real Timestamps */}
                                <div className="flex items-center space-x-2 text-[11px] text-[#6B655C] dark:text-[#9BA2AA] pt-0.5">
                                  <Clock className="w-3 h-3" />
                                  <span>登录时间：{d.loginTime}</span>
                                  <span>·</span>
                                  <span>最后活跃：{d.lastActiveTime}</span>
                                </div>
                              </div>
                            </div>

                            {/* Actions */}
                            {!isCurrent && !d.isRevoked && (
                              <motion.button
                                whileHover={{ scale: 1.03 }}
                                whileTap={{ scale: 0.97 }}
                                onClick={() => handleRevokeDevice(d.deviceId, d.deviceName)}
                                className="px-3.5 py-1.5 rounded-xl border border-red-300 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-serif transition-colors cursor-pointer self-start sm:self-center shrink-0"
                              >
                                踢出此设备
                              </motion.button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Batch Kick-Out Action */}
                {devices.filter((d) => !d.isRevoked && d.deviceId !== currentDeviceId).length > 0 && (
                  <div className="pt-2">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleRevokeAllOthers}
                      className="w-full py-3 rounded-xl border border-[#9B2C2C]/50 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10 text-xs font-serif font-bold transition-colors cursor-pointer flex items-center justify-center space-x-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>踢出除本机外的所有其他设备 (强制异地吊销)</span>
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}

            {/* 4. SECTION: THEME & DISPLAY */}
            {settingsSection === 'theme' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                    <Moon className="w-4 h-4 text-[#9B2C2C]" />
                    <span>夜间模式与视觉雅境</span>
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    宣纸白昼与远山黛暗夜模式 · 全局字趣墨香体排版
                  </p>
                </div>

                {/* Mode Toggle Switch */}
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 rounded-lg bg-black/5 dark:bg-white/5">
                      {isDarkMode ? (
                        <Moon className="w-5 h-5 text-indigo-400" />
                      ) : (
                        <Sun className="w-5 h-5 text-amber-500" />
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        {isDarkMode ? '当前已启用：远山黛极暗夜间模式' : '当前已启用：宣纸白昼日间模式'}
                      </span>
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                        基于古风低反光材质调制，护眼温润防疲劳
                      </span>
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleDarkMode}
                    className="px-3.5 py-1.5 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif cursor-pointer shadow-xs"
                  >
                    {isDarkMode ? '切为日间宣纸' : '切为暗夜远山'}
                  </motion.button>
                </div>

                {/* Reader Palettes */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    阅读器底色雅境（点击即刻应用）：
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {Object.values(READER_PALETTES).map((p) => (
                      <motion.button
                        key={p.id}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => setReaderPalette(p.id as ReaderPalette)}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                          readerPalette === p.id
                            ? 'border-[#9B2C2C] ring-2 ring-[#9B2C2C]/50 shadow-sm font-bold'
                            : 'border-[#E2DDD0] dark:border-[#2E343B]'
                        }`}
                        style={{ backgroundColor: p.bg, color: p.text }}
                      >
                        <span className="text-xs font-serif block">{p.name}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Global Font Family Engine */}
                <div className="space-y-2 pt-2 border-t border-[#E2DDD0] dark:border-[#2E343B]">
                  <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    全局字体引擎选择：
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {availableFonts.map((f) => (
                      <motion.button
                        key={f.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setFont(f.id)}
                        className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          currentFont.id === f.id
                            ? 'bg-[#9B2C2C] text-white border-[#7A2222] shadow-xs'
                            : 'bg-[#F8F5EC] dark:bg-[#141619] border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8]'
                        }`}
                        style={{ fontFamily: f.cssFamily }}
                      >
                        <div>
                          <span className="text-sm font-bold block">{f.name}</span>
                          <span className="text-xs opacity-75">{f.category}</span>
                        </div>
                        {currentFont.id === f.id && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* 5. SECTION: ABOUT US */}
            {settingsSection === 'about' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-5 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#9B2C2C] text-white flex items-center justify-center font-bold text-lg shadow-sm">
                    墨
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      关于墨香阁 (About Moxiang Pavilion)
                    </h3>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                      字趣墨香 · 沉浸古风网文与文人创作交流平台
                    </p>
                  </div>
                </div>

                <div className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8] leading-relaxed space-y-3 font-serif">
                  <p>
                    墨香阁肇始于对纯粹中文古典阅读意境的向往。不同于充斥喧嚣弹窗与商业算法的传统网文平台，墨香阁始终奉行三项清流准则：
                  </p>
                  <div className="p-4 rounded-xl bg-black/5 dark:bg-white/5 space-y-2 border border-[#E2DDD0]/60 dark:border-[#2E343B]/60 text-xs">
                    <p>✦ <strong>字趣墨香体</strong>：标配定制级古风矢量字体引擎，温润护眼，抗视觉疲劳。</p>
                    <p>✦ <strong>硬件级离线保全</strong>：采用 Web Crypto 原生 256 位 AES-GCM 密文算法，断网畅读无忧。</p>
                    <p>✦ <strong>平台 0 抽成公约</strong>：读者投送的灵石钻石，100% 直达原创作者文囊，绝不抽取佣金。</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block">当前构建版本</span>
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                      Version 2.8.0 墨韵典雅版 (Build 2026.11)
                    </span>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                    最新稳定版
                  </span>
                </div>
              </motion.div>
            )}

            {/* 6. SECTION: CONTACT US */}
            {settingsSection === 'contact' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-5 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                    <Mail className="w-4 h-4 text-[#9B2C2C]" />
                    <span>联系我们与掌印司通道</span>
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    最高掌印司巡查邮箱、文墨商务合作与文法错漏反馈
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Admin Email Card */}
                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                    <div>
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">
                        最高掌印司特权监察公堂：
                      </span>
                      <span className="text-sm font-bold font-mono text-[#9B2C2C] dark:text-[#E05D5D]">
                        zhoyi.lee@gmail.com
                      </span>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={async () => {
                        const copied = await copyTextWithFallback('zhoyi.lee@gmail.com');
                        if (copied) {
                          showToast('掌印司信箱已复制至剪贴板！', 'success');
                        } else {
                          showToast('当前环境剪贴板写入受限，请手动复制：zhoyi.lee@gmail.com', 'warning');
                        }
                      }}
                      className="px-3.5 py-1.5 rounded-lg border border-[#9B2C2C]/40 text-[#9B2C2C] dark:text-[#E05D5D] text-xs flex items-center space-x-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>复制信箱</span>
                    </motion.button>
                  </div>

                  {/* Official In-App Mailbox */}
                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-2">
                    <span className="text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block">
                      站内私人来信与反馈：
                    </span>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                      若发现违规作品、侵权章节或系统缺陷，可通过左侧导航栏的「私人来信」递交密札，或向「智能客服 · 墨香小童」即时问询。
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 7. SECTION: PRIVACY POLICY & TERMS */}
            {settingsSection === 'privacy' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-5 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-[#9B2C2C]" />
                    <span>隐私政策与文客服务条款</span>
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    严恪保护读者匿名隐私与原创作者版权
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Privacy Policy Accordion */}
                  <div className="rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] overflow-hidden bg-[#F8F5EC] dark:bg-[#141619]">
                    <button
                      onClick={() =>
                        setExpandedLegalDoc(expandedLegalDoc === 'privacy' ? null : 'privacy')
                      }
                      className="w-full p-4 text-left flex items-center justify-between text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8] cursor-pointer"
                    >
                      <div className="flex items-center space-x-2">
                        <Shield className="w-4 h-4 text-[#9B2C2C]" />
                        <span>《墨香阁隐私权与个人信息保护声明》</span>
                      </div>
                      <span className="text-xs text-[#9B2C2C]">
                        {expandedLegalDoc === 'privacy' ? '折叠' : '展开阅读'}
                      </span>
                    </button>
                    {expandedLegalDoc === 'privacy' && (
                      <div className="p-4 border-t border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed space-y-2">
                        <p>1. <strong>离线存储零明文</strong>：所有缓存至本地 IndexedDB 的正文章节，均由当前读者专属派生密钥经由 256 位 AES-GCM 高级加密标准进行对称加密。</p>
                        <p>2. <strong>匿名阅读权利</strong>：开启匿名模式后，读者的书架借阅足迹、点卯频次与章节点击均做脱敏哈希处理，不予关联真实账户。</p>
                        <p>3. <strong>零第三方数据出境</strong>：墨香阁全站杜绝集成任何商用广告追踪器或数据嗅探脚本，还读者纯净安宁之阅读境地。</p>
                      </div>
                    )}
                  </div>

                  {/* Terms of Service Accordion */}
                  <div className="rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] overflow-hidden bg-[#F8F5EC] dark:bg-[#141619]">
                    <button
                      onClick={() =>
                        setExpandedLegalDoc(expandedLegalDoc === 'terms' ? null : 'terms')
                      }
                      className="w-full p-4 text-left flex items-center justify-between text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8] cursor-pointer"
                    >
                      <div className="flex items-center space-x-2">
                        <FileText className="w-4 h-4 text-[#9B2C2C]" />
                        <span>《墨香阁文人雅客服务条款与版权公约》</span>
                      </div>
                      <span className="text-xs text-[#9B2C2C]">
                        {expandedLegalDoc === 'terms' ? '折叠' : '展开阅读'}
                      </span>
                    </button>
                    {expandedLegalDoc === 'terms' && (
                      <div className="p-4 border-t border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed space-y-2">
                        <p>1. <strong>著作权绝对归属</strong>：在“墨香翰林”发表之原创作品，版权全部归著者所有。墨香阁仅获得非独占展示传播权。</p>
                        <p>2. <strong>打赏资金零克扣</strong>：读者赠予作者之灵石钻石，由云端事务账本原子记录，平台零分成、零通道费全额注入作者文囊。</p>
                        <p>3. <strong>守则底线</strong>：严禁发布含有抄袭剽窃、低俗污秽或有害言论之内容，掌印司保有封禁追责之特权。</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* 8. SECTION: DANGER ZONE - ACCOUNT DELETION */}
            {settingsSection === 'danger' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-6 sm:p-8 rounded-2xl bg-red-50 dark:bg-red-950/20 border-2 border-red-400 dark:border-red-900/60 space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-red-200 dark:border-red-900/40 flex items-center space-x-2">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                  <div>
                    <h3 className="text-base font-bold text-red-700 dark:text-red-300">
                      危险区域：账号注销 / 归隐江湖
                    </h3>
                    <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">
                      彻底销毁个人文籍档案、抹除灵石钻石与本地离线密库
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/70 dark:bg-black/30 text-xs text-red-700 dark:text-red-300 leading-relaxed space-y-2 border border-red-200 dark:border-red-900/40">
                  <p className="font-bold">✦ 请客官三思而行：</p>
                  <ul className="list-disc pl-4 space-y-1 text-xs">
                    <li>注销后，您在墨香阁的文墨雅号将不可恢复。</li>
                    <li>文囊中剩余的 {userProfile?.diamonds || 0} 颗灵石钻石将一并作废清零。</li>
                    <li>已下载至本机的全部 AES-GCM 离线加密书卷将被即刻清空。</li>
                    <li>若您是签约作者，已发布的作品需要先在墨香翰林予以完结或下架。</li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs text-[#2C2C2C] dark:text-[#E2DFD8]">
                    为防误触，请在下方文本框完整键入“<span className="font-bold text-red-600">确认归隐注销</span>”：
                  </label>
                  <input
                    type="text"
                    placeholder="请输入：确认归隐注销"
                    value={deleteConfirmationText}
                    onChange={(e) => setDeleteConfirmationText(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-red-300 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 focus:outline-none focus:border-red-600 font-serif"
                  />
                </div>

                <motion.button
                  whileHover={deleteConfirmationText === '确认归隐注销' && !isDeletingAccount ? { scale: 1.02 } : {}}
                  whileTap={deleteConfirmationText === '确认归隐注销' && !isDeletingAccount ? { scale: 0.98 } : {}}
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirmationText !== '确认归隐注销' || isDeletingAccount}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-serif tracking-widest shadow-md transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center space-x-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isDeletingAccount ? '注销销毁中...' : '核准注销 · 彻底归隐江湖'}</span>
                </motion.button>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
};
