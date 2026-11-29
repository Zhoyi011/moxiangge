/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  GoogleAuthProvider,
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, hasFirebaseAuthSession } from '../services/firebase';
import {
  UserProfile,
  getUserProfile,
  createOrUpdateUserProfile,
  executeCheckInTransaction,
  seedInitialPlatformNovelsIfEmpty,
  seedInitialAnnouncementsIfEmpty,
  DEFAULT_SCHOLAR_AVATAR,
  registerOrUpdateDeviceSession,
  getOrCreateDeviceId,
  subscribeToDeviceSession,
} from '../services/db';
import {
  isLocalDemoUid,
  getLocalSessionProfile,
  saveLocalSessionProfile,
  executeLocalCheckIn,
} from '../utils/localSessionStore';

export type GoogleSignInOutcome = 'signed_in' | 'redirecting' | 'cancelled';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthor: boolean;
  isCloudAuthenticated: boolean;
  isLocalSession: boolean;
  signInWithGoogle: () => Promise<GoogleSignInOutcome>;
  signInGuest: () => Promise<void>;
  signInAdminDemo: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateLocalProfile: (updates: Partial<UserProfile>) => UserProfile | null;
  checkIn: () => Promise<{ earned: number; streak: number }>;
  showJoyride: boolean;
  setShowJoyride: (show: boolean) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const isOwnerEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return clean === 'zhoyi.lee@gmail.com' || clean === 'zhoyilee@gmail.com';
};

function isNativeCancellationError(err: unknown): boolean {
  const code = String((err as { code?: string | number })?.code ?? '').toLowerCase();
  const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
  return (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === '12501' ||
    code === '16' ||
    msg.includes('cancel') ||
    msg.includes('12501') ||
    msg.includes('getcredentialcancellationexception')
  );
}

function shouldFallbackFromCredentialManager(err: unknown): boolean {
  if (isNativeCancellationError(err)) return false;
  const msg = String((err as { message?: string })?.message ?? '').toLowerCase();
  return (
    msg.includes('nocredentialexception') ||
    msg.includes('no credentials available') ||
    msg.includes('getcredentialproviderconfigurationexception') ||
    msg.includes('getcredentialunsupportedexception') ||
    msg.includes('credential manager')
  );
}

function formatGoogleAuthError(err: unknown, context: 'web' | 'native' | 'desktop'): Error {
  const code = String((err as { code?: string | number })?.code ?? '');
  const msg = String((err as { message?: string })?.message ?? '');

  if (code === 'auth/unauthorized-domain') {
    return new Error(
      '当前域名尚未加入 Firebase Authentication 授权域名白名单，请先在 Firebase 控制台添加该域名后重试。'
    );
  }
  if (code === 'auth/popup-blocked') {
    return new Error(
      context === 'desktop'
        ? '桌面端内核拦截了 Google 登录弹窗，请在桌面主进程放行 accounts.google.com 与 *.firebaseapp.com 弹窗或配置系统浏览器回调。'
        : '浏览器拦截了 Google 登录弹窗，请允许本站弹出窗口，或使用下方「雅客本地体验入阁」。'
    );
  }
  if (code === 'auth/operation-not-allowed') {
    return new Error('Firebase 控制台尚未开启 Google 登录提供商，请先在 Authentication 中启用 Google。');
  }
  if (code === 'auth/network-request-failed') {
    return new Error('网络连接异常，暂时无法连接 Google / Firebase 鉴权服务，请检查网络后重试。');
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return new Error(
      context === 'desktop'
        ? '当前桌面运行环境暂不支持内嵌 OAuth 弹窗，请改用系统浏览器登录回调或使用本地体验入阁。'
        : '当前浏览器环境不支持弹窗登录，请切换至标准 HTTPS 页面后重试。'
    );
  }
  if (context === 'native' && (msg.includes('10:') || msg.toLowerCase().includes('developer_error'))) {
    return new Error(
      'Android Google 登录签名指纹校验未通过，请核对 Firebase 控制台 Android 应用 SHA-1 与 android/app/google-services.json 是否一致。'
    );
  }
  if (code === 'auth/invalid-credential') {
    return new Error('Google 身份凭据校验失败，请重新发起登录。');
  }

  return new Error(msg || 'Google 登录未能完成，请稍后重试。');
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showJoyride, setShowJoyride] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const isCloudAuthenticated = Boolean(
    user && hasFirebaseAuthSession(user.uid) && !isLocalDemoUid(user.uid)
  );
  const isLocalSession = Boolean(user && !isCloudAuthenticated);

  const refreshProfile = async () => {
    if (auth.currentUser) {
      const profile = await getUserProfile(auth.currentUser.uid);
      setUserProfile(profile);
      return;
    }
    if (user && isLocalDemoUid(user.uid)) {
      const localProfile = getLocalSessionProfile(user.uid);
      if (localProfile) {
        setUserProfile(localProfile);
      }
    }
  };

  const updateLocalProfile = (updates: Partial<UserProfile>): UserProfile | null => {
    if (!user || !isLocalDemoUid(user.uid)) return null;
    const baseProfile: UserProfile =
      userProfile ||
      getLocalSessionProfile(user.uid) || {
        uid: user.uid,
        displayName: user.displayName || '浮生墨客',
        email: user.email || '',
        avatarUrl: user.photoURL || DEFAULT_SCHOLAR_AVATAR,
        role: user.uid === 'admin_zhoyilee' ? 'admin' : 'reader',
        diamonds: 10,
        continuousCheckInDays: 0,
        lastCheckInDate: '',
        isAuthor: user.uid === 'admin_zhoyilee',
        authorApplicationStatus: user.uid === 'admin_zhoyilee' ? 'approved' : 'none',
      };

    const next = saveLocalSessionProfile({
      ...baseProfile,
      ...updates,
      uid: user.uid,
    });
    setUserProfile(next);
    return next;
  };

  useEffect(() => {
    // Public catalog seeders (books allow create/read cleanly)
    seedInitialPlatformNovelsIfEmpty();
    seedInitialAnnouncementsIfEmpty();

    // Recover redirect-based Google sign-in result (used in standalone iOS PWA / redirect fallback)
    if (!Capacitor.isNativePlatform()) {
      getRedirectResult(auth)
        .then((result) => {
          if (result?.user) {
            setIsLoginModalOpen(false);
          }
        })
        .catch((redirectErr) => {
          console.warn('Google redirect sign-in notice:', formatGoogleAuthError(redirectErr, 'web').message);
        });
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          let profile = await getUserProfile(firebaseUser.uid);
          if (!profile) {
            const isOwner = isOwnerEmail(firebaseUser.email);
            await createOrUpdateUserProfile(firebaseUser.uid, {
              displayName: firebaseUser.displayName || '青衫墨客',
              email: firebaseUser.email || '',
              avatarUrl: firebaseUser.photoURL || DEFAULT_SCHOLAR_AVATAR,
              role: isOwner ? 'admin' : 'reader',
            });
            profile = await getUserProfile(firebaseUser.uid);
            setIsProfileModalOpen(true);
          } else {
            const hasSeen = localStorage.getItem(`moxiang_guide_seen_${firebaseUser.uid}`);
            if (!hasSeen) {
              setShowJoyride(true);
            }
          }
          setUserProfile(profile);

          try {
            await registerOrUpdateDeviceSession(firebaseUser.uid);
          } catch (devErr) {
            console.warn('Device session registration warning:', devErr);
          }
        } catch (e) {
          console.error('Error fetching/creating profile:', e);
        }
      } else {
        setUser((prev) => {
          if (prev && isLocalDemoUid(prev.uid)) {
            return prev;
          }
          setUserProfile(null);
          return null;
        });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listen for remote kickout on active authenticated cloud device only
  useEffect(() => {
    if (!isCloudAuthenticated || !user) return;
    const deviceId = getOrCreateDeviceId();
    const unsubDevice = subscribeToDeviceSession(user.uid, deviceId, () => {
      void signOutUser();
      window.dispatchEvent(
        new CustomEvent('moxiang_device_kicked', {
          detail: { message: '该登录装置已被您从主控端强制踢出下线，隐私凭据已销毁。' },
        })
      );
    });

    return () => {
      unsubDevice();
    };
  }, [isCloudAuthenticated, user]);

  const signInWithGoogle = async (): Promise<GoogleSignInOutcome> => {
    if (Capacitor.isNativePlatform()) {
      try {
        if (auth.currentUser) {
          try {
            await FirebaseAuthentication.signOut();
          } catch {}
        }

        let nativeResult;
        try {
          nativeResult = await FirebaseAuthentication.signInWithGoogle({
            skipNativeAuth: true,
          });
        } catch (primaryErr) {
          if (shouldFallbackFromCredentialManager(primaryErr)) {
            nativeResult = await FirebaseAuthentication.signInWithGoogle({
              skipNativeAuth: true,
              useCredentialManager: false,
            });
          } else {
            throw primaryErr;
          }
        }

        const idToken = nativeResult?.credential?.idToken;
        if (!idToken) {
          throw new Error(
            '未获取到原生 Google 身份令牌 (idToken)，请核对 android/app/google-services.json 与 Web Client ID 配置。'
          );
        }

        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
        setIsLoginModalOpen(false);
        return 'signed_in';
      } catch (err) {
        if (isNativeCancellationError(err)) {
          return 'cancelled';
        }
        throw formatGoogleAuthError(err, 'native');
      }
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    const win = window as unknown as {
      __TAURI__?: unknown;
      __TAURI_INTERNALS__?: unknown;
      process?: { versions?: { electron?: string } };
    };
    const isStandalonePwa =
      typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);
    const isIosDevice =
      typeof navigator !== 'undefined' &&
      (/iphone|ipad|ipod/i.test(ua) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    const isInIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();
    const isDesktopShell =
      typeof window !== 'undefined' &&
      ('__TAURI__' in win ||
        '__TAURI_INTERNALS__' in win ||
        Boolean(win.process?.versions?.electron) ||
        ua.includes('electron') ||
        window.location.protocol === 'tauri:' ||
        window.location.hostname === 'tauri.localhost' ||
        window.location.hostname.endsWith('.tauri.localhost'));

    if (isIosDevice && isStandalonePwa && !isInIframe) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return 'redirecting';
      } catch (err) {
        throw formatGoogleAuthError(err, 'web');
      }
    }

    try {
      await signInWithPopup(auth, googleProvider);
      setIsLoginModalOpen(false);
      return 'signed_in';
    } catch (err: unknown) {
      if (isNativeCancellationError(err)) {
        return 'cancelled';
      }
      const code = String((err as { code?: string })?.code ?? '');
      if (code === 'auth/popup-blocked' && !isInIframe && !isDesktopShell && isStandalonePwa) {
        await signInWithRedirect(auth, googleProvider);
        return 'redirecting';
      }
      throw formatGoogleAuthError(err, isDesktopShell ? 'desktop' : 'web');
    }
  };

  /**
   * Local Guest Session: strictly persisted in localStorage/IndexedDB without firing
   * unauthorized Firestore reads/writes when Firebase Auth session is absent.
   */
  const signInGuest = async () => {
    let guestUid = localStorage.getItem('moxiang_guest_uid');
    if (!guestUid) {
      guestUid = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      localStorage.setItem('moxiang_guest_uid', guestUid);
    }

    const existing = getLocalSessionProfile(guestUid);
    const localProfile =
      existing ||
      saveLocalSessionProfile({
        uid: guestUid,
        displayName: '浮生墨客',
        email: 'guest@moxiang.art',
        avatarUrl: DEFAULT_SCHOLAR_AVATAR,
        role: 'reader',
        diamonds: 10,
        continuousCheckInDays: 0,
        lastCheckInDate: '',
        isAuthor: false,
        authorApplicationStatus: 'none',
        createdAt: Date.now(),
      });

    const localUser = {
      uid: guestUid,
      displayName: localProfile.displayName,
      email: localProfile.email,
      photoURL: localProfile.avatarUrl,
    } as User;

    setUser(localUser);
    setUserProfile(localProfile);
    if (!existing) {
      setIsProfileModalOpen(true);
    }
    setIsLoginModalOpen(false);
  };

  /**
   * Local Admin Preview Session: UI preview only without Firestore Auth claims.
   * Protected Firestore admin writes/reads remain gated behind real Google Auth (`isCloudAuthenticated`).
   */
  const signInAdminDemo = async () => {
    const adminUid = 'admin_zhoyilee';
    const existing = getLocalSessionProfile(adminUid);
    const localAdminProfile =
      existing ||
      saveLocalSessionProfile({
        uid: adminUid,
        displayName: '最高掌印使（本地预览）',
        email: 'zhoyilee@gmail.com',
        avatarUrl: DEFAULT_SCHOLAR_AVATAR,
        role: 'admin',
        diamonds: 99,
        continuousCheckInDays: 7,
        lastCheckInDate: '',
        isAuthor: true,
        authorApplicationStatus: 'approved',
        createdAt: Date.now(),
      });

    const localAdminUser = {
      uid: adminUid,
      displayName: localAdminProfile.displayName,
      email: localAdminProfile.email,
      photoURL: localAdminProfile.avatarUrl,
    } as User;

    setUser(localAdminUser);
    setUserProfile(localAdminProfile);
    setIsLoginModalOpen(false);
  };

  const signOutUser = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        await FirebaseAuthentication.signOut();
      } catch (nativeSignOutErr) {
        console.warn('Native FirebaseAuthentication signOut notice:', nativeSignOutErr);
      }
    }
    try {
      await signOut(auth);
    } catch {}
    setUser(null);
    setUserProfile(null);
  };

  const checkIn = async () => {
    if (!user) throw new Error('请先登录墨香阁后签到');

    if (isCloudAuthenticated) {
      const result = await executeCheckInTransaction(user.uid);
      await refreshProfile();
      return result;
    }

    const fallback: UserProfile = userProfile || {
      uid: user.uid,
      displayName: user.displayName || '浮生墨客',
      email: user.email || '',
      avatarUrl: user.photoURL || DEFAULT_SCHOLAR_AVATAR,
      role: user.uid === 'admin_zhoyilee' ? 'admin' : 'reader',
      diamonds: 10,
      continuousCheckInDays: 0,
      lastCheckInDate: '',
      isAuthor: user.uid === 'admin_zhoyilee',
      authorApplicationStatus: user.uid === 'admin_zhoyilee' ? 'approved' : 'none',
    };
    const { earned, streak, updatedProfile } = executeLocalCheckIn(user.uid, fallback);
    setUserProfile(updatedProfile);
    return { earned, streak };
  };

  const isAdmin = userProfile?.role === 'admin' || isOwnerEmail(user?.email);
  const isAuthor = userProfile?.isAuthor || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        isAdmin,
        isAuthor,
        isCloudAuthenticated,
        isLocalSession,
        signInWithGoogle,
        signInGuest,
        signInAdminDemo,
        signOutUser,
        refreshProfile,
        updateLocalProfile,
        checkIn,
        showJoyride,
        setShowJoyride,
        isProfileModalOpen,
        setIsProfileModalOpen,
        isLoginModalOpen,
        setIsLoginModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
