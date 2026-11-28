/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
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

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isAuthor: boolean;
  signInWithGoogle: () => Promise<void>;
  signInGuest: () => Promise<void>;
  signInAdminDemo: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showJoyride, setShowJoyride] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);

  const refreshProfile = async () => {
    if (auth.currentUser) {
      const profile = await getUserProfile(auth.currentUser.uid);
      setUserProfile(profile);
    }
  };

  useEffect(() => {
    // Seeder
    seedInitialPlatformNovelsIfEmpty();
    seedInitialAnnouncementsIfEmpty();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          let profile = await getUserProfile(firebaseUser.uid);
          if (!profile) {
            // First time login! Create baseline profile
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
            // Check joyride
            const hasSeen = localStorage.getItem(`moxiang_guide_seen_${firebaseUser.uid}`);
            if (!hasSeen) {
              setShowJoyride(true);
            }
          }
          setUserProfile(profile);

          // Register / sync real device session
          try {
            await registerOrUpdateDeviceSession(firebaseUser.uid);
          } catch (devErr) {
            console.warn('Device session registration warning:', devErr);
          }
        } catch (e) {
          console.error('Error fetching/creating profile:', e);
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Listen for remote kickout on active device
  useEffect(() => {
    if (!user) return;
    const deviceId = getOrCreateDeviceId();
    const unsubDevice = subscribeToDeviceSession(user.uid, deviceId, () => {
      signOutUser();
      window.dispatchEvent(
        new CustomEvent('moxiang_device_kicked', {
          detail: { message: '该登录装置已被您从主控端强制踢出下线，隐私凭据已销毁。' },
        })
      );
    });

    return () => {
      unsubDevice();
    };
  }, [user]);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setIsLoginModalOpen(false);
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        console.warn('Google Sign In Popup blocked or closed:', err);
        throw err;
      }
    }
  };

  const signInGuest = async () => {
    // Generate or retrieve persistent guest UID
    let guestUid = localStorage.getItem('moxiang_guest_uid');
    if (!guestUid) {
      guestUid = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      localStorage.setItem('moxiang_guest_uid', guestUid);
    }

    const mockUser: any = {
      uid: guestUid,
      displayName: '浮生墨客',
      email: 'guest@moxiang.art',
      photoURL: DEFAULT_SCHOLAR_AVATAR,
    };
    setUser(mockUser);

    let profile = await getUserProfile(guestUid);
    if (!profile) {
      await createOrUpdateUserProfile(guestUid, {
        displayName: '浮生墨客',
        email: 'guest@moxiang.art',
        role: 'reader',
        diamonds: 10,
        continuousCheckInDays: 0,
        lastCheckInDate: '',
      });
      profile = await getUserProfile(guestUid);
      setIsProfileModalOpen(true);
    }
    setUserProfile(profile);
    setIsLoginModalOpen(false);
  };

  const signInAdminDemo = async () => {
    const adminUid = 'admin_zhoyilee';
    const mockAdmin: any = {
      uid: adminUid,
      displayName: '最高掌印使',
      email: 'zhoyilee@gmail.com',
      photoURL: DEFAULT_SCHOLAR_AVATAR,
    };
    setUser(mockAdmin);

    let profile = await getUserProfile(adminUid);
    if (!profile) {
      await createOrUpdateUserProfile(adminUid, {
        displayName: '最高掌印使',
        email: 'zhoyilee@gmail.com',
        role: 'admin',
        diamonds: 99,
        continuousCheckInDays: 7,
        lastCheckInDate: '',
        isAuthor: true,
        authorApplicationStatus: 'approved',
      });
      profile = await getUserProfile(adminUid);
    }
    setUserProfile(profile);
    setIsLoginModalOpen(false);
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
    } catch {}
    setUser(null);
    setUserProfile(null);
  };

  const checkIn = async () => {
    if (!user) throw new Error('请先登录墨香阁后签到');
    const result = await executeCheckInTransaction(user.uid);
    await refreshProfile();
    return result;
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
        signInWithGoogle,
        signInGuest,
        signInAdminDemo,
        signOutUser,
        refreshProfile,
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
