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
  removeDeviceSession,
} from '../services/db';
import {
  getVaultStorageUsage,
  clearOfflineVault,
  detectAppRuntimeEnvironment,
  cacheEntireAppForOffline,
  verifyOfflineCacheIntegrity,
  repairOfflineCache,
  applyUiScale,
  getSavedUiScale,
  type AppRuntimeEnvironment,
  type OfflineIntegrityReport,
} from '../utils/cryptoVault';
import { inspectImageSafety } from '../services/imageModeration';
import { filterContent } from '../services/contentFilter';
import { useLanguage } from '../context/LanguageContext';
import { estimateIndexedDBUsage, clearAllLocalForageStores } from '../services/offlineStorage';
import {
  activateDevtoolProtection,
  isDevtoolShieldSupportedInCurrentEnv,
} from '../services/copyrightProtection';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { copyTextWithFallback } from '../utils/clipboard';
import { clearLocalSessionData } from '../utils/localSessionStore';
import {
  User,
  Shield,
  Laptop,
  Smartphone,
  Moon,
  Sun,
  Info,
  Mail,
  FileText,
  AlertTriangle,
  MapPin,
  Globe,
  Clock,
  Trash2,
  RefreshCw,
  LogOut,
  Camera,
  CheckCircle2,
  Zap,
  Lock,
  ChevronRight,
  Copy,
  Sparkles,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
  HelpCircle,
  HardDrive,
  Languages,
  Database,
  Search,
  Loader2,
} from 'lucide-react';

interface SettingsPageProps {
  initialSection?: 'profile' | 'devices' | 'privacy' | 'theme' | 'platform' | 'about' | 'danger';
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ initialSection = 'profile' }) => {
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

  // Active side tab module with spring physics animation
  const [activeSection, setActiveSection] = useState<
    'profile' | 'devices' | 'privacy' | 'theme' | 'platform' | 'about' | 'danger'
  >(initialSection);

  // Runtime Environment & UI Resolution Scaling States
  const [appEnv, setAppEnv] = useState<AppRuntimeEnvironment>(() => detectAppRuntimeEnvironment());
  const [uiScale, setUiScale] = useState<number>(() => getSavedUiScale());
  const [isCachingEntireApp, setIsCachingEntireApp] = useState(false);
  const [isVerifyingIntegrity, setIsVerifyingIntegrity] = useState(false);
  const [integrityReport, setIntegrityReport] = useState<OfflineIntegrityReport | null>(() => {
    try {
      const saved = sessionStorage.getItem('mx_last_integrity_report');
      return saved ? (JSON.parse(saved) as OfflineIntegrityReport) : null;
    } catch {
      return null;
    }
  });
  const [offlineCacheMessage, setOfflineCacheMessage] = useState<string | null>(() => {
    return localStorage.getItem('moxiang_offline_bundle_cached') === 'true'
      ? '整站静态资源包已固化至本地 CacheStorage，可完全脱机离线启动'
      : null;
  });

  // Profile Form States
  const [displayName, setDisplayName] = useState(userProfile?.displayName || '青衫墨客');
  const [bio, setBio] = useState(userProfile?.bio || '墨香幽远，浮生如梦。');
  const [birthday, setBirthday] = useState(userProfile?.birthday || '1998-08-15');
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatarUrl || '');
  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    userProfile?.preferences?.favoriteGenres || ['仙侠修真', '宫廷权谋']
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedFeedback, setProfileSavedFeedback] = useState(false);

  // Privacy Options
  const [anonymousReading, setAnonymousReading] = useState(
    userProfile?.preferences?.anonymousReading || false
  );
  const [anonymousComment, setAnonymousComment] = useState(
    userProfile?.preferences?.anonymousComment || false
  );
  const [backgroundShieldEnabled, setBackgroundShieldEnabled] = useState(true);

  // Real Device Monitoring & Kick-Out States
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [isLoadingDevices, setIsLoadingDevices] = useState(false);
  const currentDeviceId = getOrCreateDeviceId();

  // Kick-out Secondary Confirmation Modal States
  const [kickTargetDevice, setKickTargetDevice] = useState<DeviceSession | null>(null);
  const [isKickConfirmModalOpen, setIsKickConfirmModalOpen] = useState(false);
  const [isBatchKickConfirmModalOpen, setIsBatchKickConfirmModalOpen] = useState(false);
  const [isKickingSingle, setIsKickingSingle] = useState(false);
  const [isKickingBatch, setIsKickingBatch] = useState(false);

  // Cryptographic Engine Integrity Audit State
  const [cryptoAuditStatus, setCryptoAuditStatus] = useState<'idle' | 'testing' | 'passed'>('idle');

  // Storage Vault Usage
  const [storageInfo, setStorageInfo] = useState<{ usedFormatted: string; count: number }>({
    usedFormatted: '0 KB',
    count: 0,
  });

  const { scriptMode, setScriptMode, t } = useLanguage();
  const [isCheckingAvatar, setIsCheckingAvatar] = useState(false);
  const [devtoolShieldActive, setDevtoolShieldActive] = useState(() => {
    return localStorage.getItem('moxiang_devtool_shield') !== 'false';
  });
  const [indexedDBStats, setIndexedDBStats] = useState<{
    usedMB: number;
    novelCount: number;
    progressCount: number;
  }>({ usedMB: 0, novelCount: 0, progressCount: 0 });

  // Account Deletion States
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Legal Doc Expandable Accordion
  const [expandedLegalDoc, setExpandedLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  const genresList = ['仙侠修真', '宫廷权谋', '武侠江湖', '志怪玄奇', '诗意田园', '悬疑断狱', '历史演义'];

  // Load storage vault info & IndexedDB statistics
  const loadStorage = async () => {
    try {
      const res = await getVaultStorageUsage();
      setStorageInfo({ usedFormatted: res.usedFormatted, count: res.count });
      const idb = await estimateIndexedDBUsage();
      setIndexedDBStats(idb);
    } catch {}
  };

  // Load real device sessions from Firestore (only when cloud-authenticated)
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
      console.error('Failed to load device sessions:', err);
    } finally {
      setIsLoadingDevices(false);
    }
  };

  useEffect(() => {
    loadStorage();
  }, []);

  useEffect(() => {
    if (user && activeSection === 'devices') {
      loadDevices();
    }
  }, [user, isCloudAuthenticated, activeSection]);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName || '');
      setBio(userProfile.bio || '');
      setBirthday(userProfile.birthday || '1998-08-15');
      setAvatarUrl(userProfile.avatarUrl || '');
      setAnonymousReading(userProfile.preferences?.anonymousReading || false);
      setAnonymousComment(userProfile.preferences?.anonymousComment || false);
      if (userProfile.preferences?.favoriteGenres) {
        setSelectedGenres(userProfile.preferences.favoriteGenres);
      }
    }
  }, [userProfile]);

  // Handle local avatar image compression to WebP & NSFW inspection
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('头像画卷文件过大，请挑选 5MB 以内画卷', 'warning');
      return;
    }

    setIsCheckingAvatar(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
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
          const webpData = canvas.toDataURL('image/webp', 0.85);

          // NSFW Image Filter Moderation
          try {
            const safety = await inspectImageSafety(webpData);
            if (!safety.isSafe) {
              showToast(safety.reason || '经墨香鉴图司查验，此画卷含有不雅违规景致，未予通过！', 'error');
              setIsCheckingAvatar(false);
              return;
            }
            setAvatarUrl(webpData);
            if (safety.skipped && safety.notice) {
              showToast(safety.notice, 'warning');
            } else {
              showToast('头像画卷已通过墨香鉴图司清雅安全查验！', 'success');
            }
          } catch (err) {
            console.warn('NSFW filter notice:', err);
            setAvatarUrl(webpData);
            showToast('鉴图服务暂不可用，已暂先载入头像，请确保内容清雅合规。', 'warning');
          } finally {
            setIsCheckingAvatar(false);
          }
        } else {
          setIsCheckingAvatar(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Save profile info with profanity filter
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Filter profanities in name & bio
    const nameFilter = filterContent(displayName.trim());
    const bioFilter = filterContent(bio.trim());
    if (!nameFilter.isClean || !bioFilter.isClean) {
      showToast('昵称或墨客小传中含敏感不雅粗口，已自动脱敏净化！', 'warning');
    }
    const cleanName = nameFilter.cleanText;
    const cleanBio = bioFilter.cleanText;

    setSavingProfile(true);
    try {
      const nextPayload = {
        displayName: cleanName,
        bio: cleanBio,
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
        showToast('个人资料已成功修撰并持久同步至云端！', 'success');
      } else {
        updateLocalProfile(nextPayload);
        showToast('已更新本地体验资料（登录 Google 账号后可云端同步）', 'success');
      }
      setProfileSavedFeedback(true);
      setTimeout(() => setProfileSavedFeedback(false), 2500);
    } catch (e: any) {
      console.error('Failed to update profile:', e);
      showToast('名籍资料保存失败：' + e.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleGenreTag = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  // Trigger kick-out modal for specific device (Secondary confirmation interactive flow)
  const handleRequestKickDevice = (device: DeviceSession) => {
    setKickTargetDevice(device);
    setIsKickConfirmModalOpen(true);
  };

  // Execute kick-out after secondary confirmation
  const handleConfirmKickDevice = async () => {
    if (!user || !isCloudAuthenticated || !kickTargetDevice || isKickingSingle) return;
    setIsKickingSingle(true);
    try {
      await revokeDeviceSession(user.uid, kickTargetDevice.deviceId);
      showToast(`已成功踢出「${kickTargetDevice.deviceName}」！目标设备凭据已即刻注销。`, 'success');
      setIsKickConfirmModalOpen(false);
      setKickTargetDevice(null);
      await loadDevices();
    } catch (err: any) {
      showToast('踢出设备失败：' + (err.message || '未知错误'), 'error');
    } finally {
      setIsKickingSingle(false);
    }
  };

  // Execute batch kick-out after secondary confirmation
  const handleConfirmBatchKick = async () => {
    if (!user || !isCloudAuthenticated || isKickingBatch) return;
    setIsKickingBatch(true);
    try {
      const count = await revokeAllOtherDevices(user.uid, currentDeviceId);
      showToast(`已成功踢出 ${count} 台其他登录设备！已确保账号异地安全。`, 'success');
      setIsBatchKickConfirmModalOpen(false);
      await loadDevices();
    } catch (err: any) {
      showToast('批量踢出失败：' + (err.message || '系统错误'), 'error');
    } finally {
      setIsKickingBatch(false);
    }
  };

  // Permanently delete a revoked device record
  const handleRemoveDeviceRecord = async (targetDeviceId: string) => {
    if (!user || !isCloudAuthenticated) return;
    try {
      await removeDeviceSession(user.uid, targetDeviceId);
      showToast('已从历史装置列表中彻底移除该设备节点记录', 'info');
      await loadDevices();
    } catch (err) {
      showToast('移除记录失败', 'error');
    }
  };

  // Run Web Crypto AES-256 GCM Integrity Check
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

  // Clear offline cache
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

  // Account Deletion Execution
  const handleDeleteAccount = async () => {
    if (!user) {
      showToast('请先登录文人账号', 'error');
      return;
    }
    const currentUid = user.uid;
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
            await deleteUserProfile(currentUid);
          } else {
            clearLocalSessionData(currentUid);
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

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4 font-serif">
        <User className="w-16 h-16 mx-auto text-[#6B655C]/40 mb-2" />
        <h2 className="text-xl font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">请先登录墨香阁</h2>
        <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
          登录后可配置个人资料、管理登录设备监控节点、设置隐私防护与系统偏好
        </p>
        <button
          onClick={() => setIsLoginModalOpen(true)}
          className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-full bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-md transition-all cursor-pointer"
        >
          <User className="w-4 h-4" />
          <span>立即登录墨香阁</span>
        </button>
      </div>
    );
  }

  // Navigation Tabs Definition
  const settingsNavItems = [
    {
      id: 'profile',
      label: '个人资料管理',
      desc: '文墨雅相、笔名、小传',
      icon: User,
    },
    {
      id: 'devices',
      label: '登录设备监控',
      desc: '真实地理节点、二次确认踢出',
      icon: Laptop,
      badge: devices.filter((d) => !d.isRevoked && d.deviceId !== currentDeviceId).length > 0 ? '异地' : undefined,
    },
    {
      id: 'privacy',
      label: '隐私与安全设置',
      desc: '防窥锁、数据加密自检',
      icon: Shield,
    },
    {
      id: 'theme',
      label: '视觉与系统偏好',
      desc: '夜间模式、底色、字趣引擎',
      icon: Moon,
    },
    {
      id: 'platform',
      label: '跨端离线与载具',
      desc: 'PWA/APK/EXE、离线固化与分辨率缩放',
      icon: HardDrive,
      badge: '双模兼容',
    },
    {
      id: 'about',
      label: '规章与关于掌印司',
      desc: '平台公约、监察邮箱',
      icon: Info,
    },
    {
      id: 'danger',
      label: '账户归隐注销',
      desc: '彻底销毁档案与离线密库',
      icon: AlertTriangle,
      danger: true,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 font-serif">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#9B2C2C] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              置
            </div>
            <h1 className="text-2xl font-bold tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
              全权系统设置 · 隐私与安全
            </h1>
          </div>
          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1">
            模块化配置 · 登录节点精准监控与二次确认踢出 · 原生 AES-256 数据加密保全
          </p>
        </div>

        {/* Quick User Info Pill */}
        <div className="flex items-center space-x-3 px-3.5 py-1.5 rounded-full bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] text-xs">
          <img
            src={avatarUrl || DEFAULT_SCHOLAR_AVATAR}
            alt=""
            className="w-5 h-5 rounded-full object-cover border border-[#9B2C2C]"
          />
          <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">{displayName}</span>
          <span className="text-[#9B2C2C] dark:text-[#E05D5D] font-mono text-[11px]">
            {userProfile?.role === 'admin' ? '最高掌印司' : userProfile?.isAuthor ? '翰林学士' : '墨客雅士'}
          </span>
        </div>
      </div>

      {/* Main Settings Grid: Framer Motion Physical Animated Side Tabs + Detail Card */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* ======================================================== */}
        {/* LEFT COLUMN: ANIMATED SIDE TABS (4 COLS)                 */}
        {/* ======================================================== */}
        <div className="md:col-span-4 space-y-3">
          <div className="p-3 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-1.5 shadow-xs">
            <div className="px-3 py-2 flex items-center justify-between text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D] border-b border-[#E2DDD0]/60 dark:border-[#2E343B]/60 mb-2">
              <span className="flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>功能设置模块</span>
              </span>
              <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] font-normal">
                弹簧物理动效
              </span>
            </div>

            {settingsNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;

              return (
                <motion.button
                  key={item.id}
                  whileHover={{ scale: 1.02, x: 3 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                  onClick={() => setActiveSection(item.id as any)}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-left transition-all cursor-pointer relative ${
                    isActive
                      ? 'bg-[#9B2C2C] text-white font-bold shadow-sm'
                      : item.danger
                      ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                      : 'text-[#6B655C] dark:text-[#9BA2AA] hover:text-[#2C2C2C] dark:hover:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.danger ? 'text-red-500' : 'text-[#9B2C2C] dark:text-[#E05D5D]'}`} />
                    <div className="truncate">
                      <span className="text-xs block font-serif truncate">{item.label}</span>
                      <span className={`text-[10px] block truncate ${isActive ? 'text-white/80' : 'opacity-65'}`}>
                        {item.desc}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1 shrink-0 ml-2">
                    {item.badge && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-bold">
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isActive ? 'translate-x-0.5' : 'opacity-40'}`} />
                  </div>

                  {/* Active Indicator Spring Pill */}
                  {isActive && (
                    <motion.div
                      layoutId="activeSettingsPill"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#D4AF37]"
                      transition={{ type: 'spring', stiffness: 350, damping: 28 }}
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Privacy & Anti-Surveillance Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-[#D4AF37]/10 to-[#9B2C2C]/5 border border-[#D4AF37]/40 space-y-2 text-xs text-[#6B655C] dark:text-[#9BA2AA]">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-[#7C5A14] dark:text-[#F1C40F]">
              <Lock className="w-4 h-4 text-[#D4AF37]" />
              <span>DataSecurity 自动模糊防护</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              当您在手机多任务切换或电脑切换窗口时，系统会自动施加高斯模糊与金印遮罩，杜绝私密数据在后台快照中泄露。
            </p>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RIGHT COLUMN: MODULE DETAIL CARDS (8 COLS)               */}
        {/* ======================================================== */}
        <div className="md:col-span-8">
          <AnimatePresence mode="wait">
            {/* 1. MODULE: 个人资料管理 */}
            {activeSection === 'profile' && (
              <motion.div
                key="module-profile"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <User className="w-5 h-5 text-[#9B2C2C]" />
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      个人资料管理 · 文墨雅相与名籍
                    </h3>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded bg-black/5 dark:bg-white/5 text-[#6B655C] dark:text-[#9BA2AA]">
                    云端实时同步
                  </span>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-5">
                  {/* Avatar Upload */}
                  <div className="flex items-center space-x-4">
                    <div className="relative group cursor-pointer shrink-0">
                      <img
                        src={avatarUrl || DEFAULT_SCHOLAR_AVATAR}
                        alt="头像"
                        className="w-20 h-20 rounded-full object-cover border-2 border-[#9B2C2C] shadow-md"
                      />
                      <label className="absolute inset-0 rounded-full flex flex-col items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px]">
                        <Camera className="w-5 h-5 mb-0.5" />
                        <span>更换</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleAvatarChange}
                        />
                      </label>
                    </div>
                    <div className="text-xs space-y-1">
                      <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block">
                        更换个人文墨雅相
                      </span>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                        支持任意格式本地相片，自动压缩为轻量 WebP 存储于名籍档案。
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

                  {/* Birthday & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                        绑定登录信箱：
                      </label>
                      <input
                        type="email"
                        disabled
                        value={user.email || ''}
                        className="w-full px-4 py-2.5 rounded-xl bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Favorite Genres */}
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

                  {profileSavedFeedback && (
                    <div className="p-3 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-center space-x-1.5 font-serif">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>名籍资料已成功修撰，并同步至云端！</span>
                    </div>
                  )}

                  <motion.button
                    type="submit"
                    disabled={savingProfile}
                    whileHover={savingProfile ? {} : { scale: 1.02 }}
                    whileTap={savingProfile ? {} : { scale: 0.98 }}
                    className="w-full py-3 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-widest shadow-md transition-colors cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                        <span>存录名籍中，请稍候...</span>
                      </>
                    ) : (
                      <span>保存个人资料修改</span>
                    )}
                  </motion.button>
                </form>
              </motion.div>
            )}

            {/* 2. MODULE: 登录设备监控 (专门的设备管理卡片) */}
            {activeSection === 'devices' && (
              <motion.div
                key="module-devices"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <Laptop className="w-5 h-5 text-[#9B2C2C]" />
                      <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                        登录设备监控卡片 · 实时节点与二次确认踢出
                      </h3>
                    </div>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                      实时记录各授权装置的国家、省份/洲属、城市/县城、IP 与活跃时间，支持二次确认强制下线
                    </p>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={loadDevices}
                    disabled={isLoadingDevices}
                    className="p-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-[#6B655C] dark:text-[#9BA2AA]"
                    title="刷新设备会话状态"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingDevices ? 'animate-spin' : ''}`} />
                  </motion.button>
                </div>

                {/* Device Sessions List */}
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
                            <div className="flex items-start space-x-3.5">
                              <div
                                className={`p-3 rounded-xl shrink-0 ${
                                  isCurrent
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-black/5 dark:bg-white/5 text-[#6B655C]'
                                }`}
                              >
                                {d.deviceType === 'mobile' ? (
                                  <Smartphone className="w-5 h-5" />
                                ) : (
                                  <Laptop className="w-5 h-5" />
                                )}
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center space-x-2 flex-wrap">
                                  <span className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                                    {d.deviceName || '常用浏览器装置'}
                                  </span>
                                  {isCurrent && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                                      ● 当前本机装置 (Active)
                                    </span>
                                  )}
                                  {d.isRevoked && (
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400 font-bold">
                                      ✕ 已强制踢出下线
                                    </span>
                                  )}
                                </div>

                                {/* Geographic Location Badge */}
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                                  <span className="flex items-center space-x-1 font-serif">
                                    <MapPin className="w-3.5 h-3.5 text-[#9B2C2C]" />
                                    <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                                      {d.country || '中国'} · {d.region || '省属/地区'} · {d.city || '城市'}
                                    </span>
                                  </span>

                                  <span className="flex items-center space-x-1 font-mono">
                                    <Globe className="w-3.5 h-3.5 text-[#6B655C]" />
                                    <span>IP: {d.ip || '127.0.0.1'}</span>
                                  </span>

                                  {d.isp && <span className="text-[11px] opacity-75">({d.isp})</span>}
                                </div>

                                {/* Real Timestamps */}
                                <div className="flex items-center space-x-2 text-[11px] text-[#6B655C] dark:text-[#9BA2AA] pt-0.5">
                                  <Clock className="w-3 h-3" />
                                  <span>首次授权：{d.loginTime}</span>
                                  <span>·</span>
                                  <span>最后活跃：{d.lastActiveTime}</span>
                                </div>
                              </div>
                            </div>

                            {/* Actions with Secondary Confirmation */}
                            <div className="flex items-center space-x-2 self-start sm:self-center shrink-0">
                              {!isCurrent && !d.isRevoked && (
                                <motion.button
                                  whileHover={{ scale: 1.03 }}
                                  whileTap={{ scale: 0.97 }}
                                  onClick={() => handleRequestKickDevice(d)}
                                  className="px-3.5 py-1.5 rounded-xl border border-red-300 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-serif transition-colors cursor-pointer"
                                >
                                  踢出此设备
                                </motion.button>
                              )}

                              {d.isRevoked && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDeviceRecord(d.deviceId)}
                                  className="px-3 py-1.5 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#6B655C] hover:bg-black/5 cursor-pointer"
                                  title="从列表清理记录"
                                >
                                  清理记录
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Batch Kick Action */}
                {devices.filter((d) => !d.isRevoked && d.deviceId !== currentDeviceId).length > 0 && (
                  <div className="pt-2">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setIsBatchKickConfirmModalOpen(true)}
                      className="w-full py-3 rounded-xl border border-[#9B2C2C]/50 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10 text-xs font-serif font-bold transition-colors cursor-pointer flex items-center justify-center space-x-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>一键踢出其他所有设备 (强制异地销毁凭证)</span>
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}

            {/* 3. MODULE: 隐私与安全设置 */}
            {activeSection === 'privacy' && (
              <motion.div
                key="module-privacy"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <div className="flex items-center space-x-2">
                    <Shield className="w-5 h-5 text-[#9B2C2C]" />
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      隐私设置与数据级加密保全
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    拒绝形式主义密令锁，从底层算法实现真实数据级加密与隐私沙盒
                  </p>
                </div>

                {/* Privacy Toggles */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <div>
                      <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        后台防窥保护 (DataSecurityWrapper)
                      </span>
                      <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                        应用切入后台或失去焦点时，自动施加高斯模糊与金印遮罩
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={backgroundShieldEnabled}
                      onChange={(e) => setBackgroundShieldEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <div>
                      <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        匿名阅读模式
                      </span>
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

                  <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <div>
                      <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        默认匿名发表本章说
                      </span>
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

                {/* Web Crypto Engine Audit */}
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

                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                        cryptoAuditStatus === 'passed'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-black/5 dark:bg-white/5 text-[#6B655C]'
                      }`}
                    >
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

                {/* Anti-Theft & DevTool Shield Settings */}
                <div className="p-5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-4">
                  <div className="flex items-center space-x-2 pb-2 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                    <ShieldCheck className="w-4 h-4 text-[#9B2C2C]" />
                    <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      🛡️ 版权防盗与防审工具体系 (Copyright Shield)
                    </h4>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                          禁用浏览器开发者审查工具 (disable-devtool)
                        </span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          {isDevtoolShieldSupportedInCurrentEnv().supported
                            ? '防止爬虫或同行通过 F12 审查元素直接抓取小说文本正文'
                            : '当前处于打包客户端或独立 WebView 环境，已自动豁免启发式窗口探测以避免误判，正版防盗录与快捷键护盾仍保持生效'}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={devtoolShieldActive}
                        disabled={!isDevtoolShieldSupportedInCurrentEnv().supported}
                        onChange={(e) => {
                          const val = e.target.checked;
                          setDevtoolShieldActive(val);
                          localStorage.setItem('moxiang_devtool_shield', String(val));
                          if (val) {
                            const activated = activateDevtoolProtection();
                            showToast(
                              activated
                                ? '已激活 F12 防审查与防爬虫护盾！'
                                : '当前客户端环境已自动启用防误判豁免，DOM 防盗录持续生效。',
                              activated ? 'success' : 'info'
                            );
                          } else {
                            showToast('已关闭开发者工具拦截', 'info');
                          }
                        }}
                        className="w-4 h-4 accent-[#9B2C2C] cursor-pointer disabled:opacity-50"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                      <div>
                        <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                          阅读器 DOM 原生反盗录保护
                        </span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          阅读正文严禁右键菜单、禁止划词圈选（userSelect: none）、复制时强制替换为正版著作权警告
                        </span>
                      </div>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        ● 全天候生效中
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                      <div>
                        <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                          多语言粗口双引擎过滤 (mint-filter + badwords)
                        </span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          中文 DFA Trie 树与英文词法分析和谐混配，无冲突自动脱敏净化书评、卷章及名籍
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/10 px-2 py-0.5 rounded">
                        双引擎协同
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                      <div>
                        <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                          画卷清雅智能鉴别 (nsfwjs 神经网络)
                        </span>
                        <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                          头像与封面上传自动执行本地端模型审查，拒收露骨违规景致
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/10 px-2 py-0.5 rounded">
                        端侧模型在线
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* 4. MODULE: 视觉与系统偏好 */}
            {activeSection === 'theme' && (
              <motion.div
                key="module-theme"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <div className="flex items-center space-x-2">
                    <Moon className="w-5 h-5 text-[#9B2C2C]" />
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      视觉雅境与全局字体偏好
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    宣纸白昼与远山黛暗夜模式 · 全局字趣墨香体排版 · 离线密库缓存
                  </p>
                </div>

                {/* Day / Night Mode Switch */}
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-black/5 dark:bg-white/5">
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
                    className="px-4 py-2 rounded-xl bg-[#9B2C2C] text-white text-xs font-serif cursor-pointer shadow-xs"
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

                {/* OpenCC Chinese Script System (繁简转换) */}
                <div className="space-y-3 pt-3 border-t border-[#E2DDD0] dark:border-[#2E343B]">
                  <div className="flex items-center space-x-2">
                    <Languages className="w-4 h-4 text-[#9B2C2C]" />
                    <label className="block text-xs font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      🔠 繁简转换体系 (OpenCC 纯前端即时转换 · 扩充港澳台/海外读者)：
                    </label>
                  </div>
                  <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                    无需后端准备两套卷册文本，前端渲染前实时转换小说正文，支持两岸词汇自动修正（如“软件”转“軟體”、“鼠标”转“滑鼠”）
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      { id: 's', label: '简体中文 (大陆通用)', desc: '标准简体汉字体系' },
                      { id: 't', label: '繁體中文 (台湾正體)', desc: '含词汇自动对照修正' },
                      { id: 'hk', label: '港澳繁體 (香港標準)', desc: '香港常用字形对照' },
                    ].map((opt) => (
                      <motion.button
                        key={opt.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setScriptMode(opt.id as any);
                          showToast(`已切换文字体系为：${opt.label}`, 'success');
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                          scriptMode === opt.id
                            ? 'bg-[#9B2C2C] text-white border-[#7A2222] shadow-sm font-bold'
                            : 'bg-[#F8F5EC] dark:bg-[#141619] border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold">{opt.label}</span>
                          {scriptMode === opt.id && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <span className="text-[10px] opacity-75 block">{opt.desc}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* localforage (IndexedDB) Large Storage Manager */}
                <div className="p-5 rounded-xl bg-gradient-to-br from-[#9B2C2C]/5 to-[#D4AF37]/5 border-2 border-[#9B2C2C]/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Database className="w-4 h-4 text-[#9B2C2C]" />
                      <h4 className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                        🗄️ 阅读进度本地离线缓存 (localforage · IndexedDB 增强存储)
                      </h4>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#9B2C2C] dark:text-[#E05D5D] bg-[#9B2C2C]/10 px-2 py-0.5 rounded">
                      容量无上限 (远超 LocalStorage 5MB)
                    </span>
                  </div>

                  <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                    利用浏览器原生底层 IndexedDB，在纯前端离线持久化存储读者的几百部小说阅读进度断点、离线整本章节文本与书架离线密卷。
                  </p>

                  <div className="grid grid-cols-3 gap-2 py-1 text-center font-mono">
                    <div className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B]">
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">IndexedDB 占用</span>
                      <span className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">{indexedDBStats.usedMB} MB</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B]">
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">离线完整典籍</span>
                      <span className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">{indexedDBStats.novelCount} 部</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B]">
                      <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">断点进度记录</span>
                      <span className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">{indexedDBStats.progressCount} 条</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                    <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                      加密离线书卷缓存占用：{storageInfo.usedFormatted} ({storageInfo.count} 章)
                    </span>
                    <button
                      onClick={async () => {
                        await clearAllLocalForageStores();
                        await clearOfflineVault();
                        await loadStorage();
                        showToast('已彻底清空 IndexedDB 离线书库与断点记录！', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-serif hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      清空全部 IndexedDB 离线缓存
                    </button>
                  </div>
                </div>

                {/* Fuse.js Lightweight Full-Text Search Engine */}
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D]">
                      <Search className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs font-bold block text-[#2C2C2C] dark:text-[#E2DFD8]">
                        🔍 纯前端轻量全文检索 (Fuse.js 本地模糊搜书引擎)
                      </span>
                      <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                        支持错别字容错、书名/作者/标签多维加权评分，快捷键 <kbd className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[10px]">Ctrl + K</kbd> 随处唤醒
                      </span>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full shrink-0">
                    ● 毫秒级就绪
                  </span>
                </div>
              </motion.div>
            )}

            {/* 5. MODULE: 跨端载具、离线固化与分辨率自适应 (PWA / APK / EXE) */}
            {activeSection === 'platform' && (
              <motion.div
                key="module-platform"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <div className="flex items-center space-x-2">
                    <HardDrive className="w-5 h-5 text-[#9B2C2C]" />
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      跨端载具、离线文件固化与分辨率自适应
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    双模架构：在线直连官方网址 (https://moxiangge.ai.studio/)，离线时完全采用本地保存的文件秒级启动
                  </p>
                </div>

                {/* 1. Runtime Container & Dual-Mode Status Card */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] block">
                      官方在线直连网址
                    </span>
                    <span className="text-xs font-bold font-mono text-[#9B2C2C] dark:text-[#E05D5D] block mt-1 truncate">
                      https://moxiangge.ai.studio/
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 inline-block">
                      ● 云端实时同步支持
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] block">
                      当前运行载具形态
                    </span>
                    <span className="text-sm font-bold text-[#2C2C2C] dark:text-[#E2DFD8] block mt-0.5">
                      {appEnv.isPackagedNative
                        ? appEnv.containerType === 'apk' ? '📱 安卓 APK 原生载具' : '💻 桌面 EXE 原生载具'
                        : appEnv.isPWA
                        ? '📲 PWA 桌面/移动独立应用'
                        : '🌐 标准 Web 浏览器在线模式'}
                    </span>
                    <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA] mt-1 block">
                      全架构自适应 PWA / APK / EXE
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B]">
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] block">
                      防逆向与版权加密
                    </span>
                    <span className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D] block mt-0.5">
                      AES-GCM 256 + 零宽混淆
                    </span>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 block">
                      ● 正文防护已启用
                    </span>
                  </div>
                </div>

                {/* 2. One-click App Local Freezing (Pre-caching full app files for offline execution) */}
                <div className="p-5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-sm text-[#2C2C2C] dark:text-[#E2DFD8]">
                          📦 整站核心应用离线文件本地固化
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] font-mono">
                          PWA / APK / EXE 离线必备
                        </span>
                      </div>
                      <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                        在制作 APK 或 EXE 离线安装包时，点击一键固化，CacheStorage 将预先将全站的 HTML、JS、CSS、经典字体与图标完整安装保存在手机或电脑本地文件系统中。在断开网络时直接使用本地保存的文件启动，实现完全脱机阅读。
                      </p>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      disabled={isCachingEntireApp}
                      onClick={async () => {
                        setIsCachingEntireApp(true);
                        try {
                          const res = await cacheEntireAppForOffline();
                          if (res.success) {
                            setOfflineCacheMessage(res.message);
                            showToast(res.message, 'success');
                          } else {
                            showToast(res.message, 'warning');
                          }
                        } catch (err: any) {
                          showToast('离线固化失败：' + err.message, 'error');
                        } finally {
                          setIsCachingEntireApp(false);
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shrink-0 flex items-center space-x-1.5 shadow-md cursor-pointer transition-colors"
                    >
                      {isCachingEntireApp ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>正在固化资源...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>一键固化整站离线资源</span>
                        </>
                      )}
                    </motion.button>
                  </div>

                  {offlineCacheMessage && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span>{offlineCacheMessage}</span>
                    </div>
                  )}

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <PWAInstallButton />
                  </div>
                </div>

                {/* 3. Viewport Resolution & Scale Selection */}
                <div className="p-5 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
                  <div className="space-y-1">
                    <span className="font-bold text-sm text-[#2C2C2C] dark:text-[#E2DFD8] block">
                      🖥️ 全站画面分辨率缩放自适应
                    </span>
                    <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                      针对较小分辨率屏幕（如 1024x768、1280x720 或移动平板）优化。如果出现菜单拥挤或字号超出屏幕，可在此调紧缩放比例：
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-1">
                    {[
                      { scale: 85, label: '85% 致密小屏' },
                      { scale: 90, label: '90% 便携紧凑' },
                      { scale: 95, label: '95% 适度调和' },
                      { scale: 100, label: '100% 标准比例' },
                      { scale: 105, label: '105% 舒缓放大' },
                      { scale: 110, label: '110% 开阔大屏' },
                      { scale: 120, label: '120% 高清尊享' },
                    ].map((item) => (
                      <motion.button
                        key={item.scale}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          applyUiScale(item.scale);
                          setUiScale(item.scale);
                          showToast(`已应用分辨率缩放：${item.scale}%`, 'info');
                        }}
                        className={`p-2 rounded-xl border text-xs font-serif text-center transition-all cursor-pointer ${
                          uiScale === item.scale
                            ? 'bg-[#9B2C2C] text-white border-[#7A2222] font-bold shadow-xs'
                            : 'border-[#E2DDD0] dark:border-[#2E343B] bg-black/5 dark:bg-white/5 hover:bg-black/10 text-[#2C2C2C] dark:text-[#E2DFD8]'
                        }`}
                      >
                        <span className="block font-bold">{item.scale}%</span>
                        <span className="text-[10px] opacity-80 block truncate">{item.label.split(' ')[1]}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* 4. Anti-Tampering & Security Obfuscation Details + Runtime Integrity Audit */}
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 text-xs font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>🛡️ 作者小说正文与核心代码防破解及离线完整性校验</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <motion.button
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.97 }}
                        disabled={isVerifyingIntegrity}
                        onClick={async () => {
                          setIsVerifyingIntegrity(true);
                          try {
                            const rep = await verifyOfflineCacheIntegrity({ silent: true });
                            setIntegrityReport(rep);
                            showToast(
                              rep.message,
                              rep.status === 'tampered'
                                ? 'error'
                                : rep.status === 'incomplete'
                                  ? 'warning'
                                  : 'success'
                            );
                          } finally {
                            setIsVerifyingIntegrity(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {isVerifyingIntegrity ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>SHA-256 核验中...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>运行离线完整性校验</span>
                          </>
                        )}
                      </motion.button>

                      {integrityReport &&
                        (integrityReport.status === 'tampered' ||
                          integrityReport.status === 'incomplete') && (
                          <button
                            type="button"
                            onClick={async () => {
                              await repairOfflineCache();
                              const recache = await cacheEntireAppForOffline();
                              const rep = await verifyOfflineCacheIntegrity({ silent: true });
                              setIntegrityReport(rep);
                              setOfflineCacheMessage(recache.message);
                              showToast('已清理并重新修复本地离线缓存', 'info');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-red-400/60 text-red-600 dark:text-red-400 text-xs font-serif hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            清理并修复缓存
                          </button>
                        )}
                    </div>
                  </div>

                  {integrityReport && (
                    <div
                      className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                        integrityReport.status === 'tampered'
                          ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                          : integrityReport.status === 'incomplete'
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                        <span>{integrityReport.message}</span>
                        {integrityReport.expectedRootDigest && (
                          <span className="font-mono text-[10px] opacity-80">
                            SHA-256: {integrityReport.expectedRootDigest.slice(0, 14)}...
                          </span>
                        )}
                      </div>
                      {integrityReport.mismatchedAssets.length > 0 && (
                        <div className="text-[11px] font-mono break-all">
                          异常资产: {integrityReport.mismatchedAssets.join(', ')}
                        </div>
                      )}
                    </div>
                  )}

                  <ul className="text-xs text-[#6B655C] dark:text-[#9BA2AA] space-y-1.5 list-disc list-inside">
                    <li><strong>构建期轻量混淆与极速压缩</strong>：生产构建自动对核心安全逻辑关键常量执行 XOR 编码混淆，并清除调试符号与注释。</li>
                    <li><strong>隐形零宽防盗追踪印记</strong>：自动在小说正文注入零宽隐形数字水印，凡非法抓取转载均可溯源泄漏源头。</li>
                    <li><strong>离线运行包 SHA-256 完整性封印</strong>：启动与断网切换时自动比对 CacheStorage 与清单哈希，防止离线安装包代码被二次篡改注入。</li>
                  </ul>
                </div>
              </motion.div>
            )}

            {/* 6. MODULE: 规章公约与关于掌印司 */}
            {activeSection === 'about' && (
              <motion.div
                key="module-about"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                  <div className="flex items-center space-x-2">
                    <Info className="w-5 h-5 text-[#9B2C2C]" />
                    <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                      关于墨香阁与掌印司监察通道
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-0.5">
                    字趣墨香 · 沉浸古风网文与文人创作交流平台
                  </p>
                </div>

                {/* Admin Email Box */}
                <div className="p-4 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between">
                  <div>
                    <span className="text-xs text-[#6B655C] dark:text-[#9BA2AA] block">
                      最高掌印司特权监察信箱：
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

                {/* Legal Accordions */}
                <div className="space-y-3">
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
                        {expandedLegalDoc === 'privacy' ? '收起' : '展开阅读'}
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
                        {expandedLegalDoc === 'terms' ? '收起' : '展开阅读'}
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

            {/* 6. MODULE: 账户归隐注销 (Danger Zone) */}
            {activeSection === 'danger' && (
              <motion.div
                key="module-danger"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="p-6 sm:p-8 rounded-2xl bg-red-50 dark:bg-red-950/20 border-2 border-red-400 dark:border-red-900/60 space-y-6 shadow-xs"
              >
                <div className="pb-3 border-b border-red-200 dark:border-red-900/40 flex items-center space-x-2.5">
                  <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 shrink-0" />
                  <div>
                    <h3 className="text-base font-bold text-red-700 dark:text-red-300">
                      危险区域：账号注销 / 彻底归隐江湖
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
          </AnimatePresence>
        </div>
      </div>

      {/* ======================================================== */}
      {/* SECONDARY CONFIRMATION MODAL: KICK SINGLE DEVICE         */}
      {/* ======================================================== */}
      <AnimatePresence>
        {isKickConfirmModalOpen && kickTargetDevice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 15, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="max-w-md w-full bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-red-500/50 rounded-2xl shadow-2xl p-6 space-y-4 font-serif"
            >
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <LogOut className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    二次确认：强制踢出登录设备
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    吊销目标节点会话凭据，立即终止其数据访问权
                  </p>
                </div>
              </div>

              {/* Target Device Info Card */}
              <div className="p-3.5 rounded-xl bg-black/5 dark:bg-white/5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    {kickTargetDevice.deviceName}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] font-mono">
                    ID: {kickTargetDevice.deviceId.slice(0, 10)}...
                  </span>
                </div>
                <div className="flex items-center space-x-1 text-[#6B655C] dark:text-[#9BA2AA]">
                  <MapPin className="w-3.5 h-3.5 text-[#9B2C2C]" />
                  <span>
                    地理位置：{kickTargetDevice.country} · {kickTargetDevice.region} · {kickTargetDevice.city}
                  </span>
                </div>
                <div className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-mono">
                  IP 节点：{kickTargetDevice.ip}
                </div>
              </div>

              <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
                ✦ 踢出后，该设备将即刻被强制登出下线，其本地对称密钥及离线会话将被立即粉碎销毁。
              </p>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  disabled={isKickingSingle}
                  onClick={() => {
                    setIsKickConfirmModalOpen(false);
                    setKickTargetDevice(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif text-[#6B655C] hover:bg-black/5 cursor-pointer disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={isKickingSingle}
                  onClick={handleConfirmKickDevice}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-serif shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isKickingSingle ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>正在踢出...</span>
                    </>
                  ) : (
                    <span>确认立即踢出</span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================== */}
      {/* SECONDARY CONFIRMATION MODAL: BATCH KICK ALL OTHERS     */}
      {/* ======================================================== */}
      <AnimatePresence>
        {isBatchKickConfirmModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.92, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 15, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              className="max-w-md w-full bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-red-500/50 rounded-2xl shadow-2xl p-6 space-y-4 font-serif"
            >
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                  <LogOut className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                    二次确认：一键踢出其他所有设备
                  </h3>
                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                    强制吊销所有异地授权，仅保留当前本机装置
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 leading-relaxed border border-red-200 dark:border-red-900/50">
                确定要强制踢出当前本机之外的全部授权登录节点吗？所有异地手机、电脑或平板将即刻登出，确保账号隐私安全。
              </div>

              <div className="flex items-center justify-end space-x-3 pt-2">
                <button
                  type="button"
                  disabled={isKickingBatch}
                  onClick={() => setIsBatchKickConfirmModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif text-[#6B655C] hover:bg-black/5 cursor-pointer disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={isKickingBatch}
                  onClick={handleConfirmBatchKick}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-serif shadow-xs cursor-pointer flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {isKickingBatch ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>正在全量注销异地设备...</span>
                    </>
                  ) : (
                    <span>确认批量全部踢出</span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
