/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { BookshelfItem, UserProfile } from '../services/db';

const LOCAL_PROFILE_PREFIX = 'moxiang_local_profile_';
const LOCAL_BOOKSHELF_PREFIX = 'moxiang_local_bookshelf_';

export function isLocalDemoUid(uid?: string | null): boolean {
  if (!uid) return false;
  return uid.startsWith('guest_') || uid === 'admin_zhoyilee';
}

function getTodayStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeCheckInReward(streak: number): number {
  if (streak <= 2) return 1;
  if (streak <= 4) return 2;
  if (streak <= 6) return 3;
  return 4;
}

export function getLocalSessionProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_PROFILE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

export function saveLocalSessionProfile(profile: UserProfile): UserProfile {
  const next: UserProfile = {
    ...profile,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(`${LOCAL_PROFILE_PREFIX}${profile.uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function executeLocalCheckIn(
  uid: string,
  fallbackProfile: UserProfile
): { earned: number; streak: number; updatedProfile: UserProfile } {
  const current = getLocalSessionProfile(uid) || fallbackProfile;
  const today = getTodayStr();
  if (current.lastCheckInDate === today) {
    throw new Error('今日已完成点卯，明日请早！');
  }

  const yesterday = getYesterdayStr();
  const nextStreak =
    current.lastCheckInDate === yesterday ? (current.continuousCheckInDays || 0) + 1 : 1;
  const earned = computeCheckInReward(nextStreak);

  const updatedProfile = saveLocalSessionProfile({
    ...current,
    diamonds: (current.diamonds || 0) + earned,
    continuousCheckInDays: nextStreak,
    lastCheckInDate: today,
  });

  return { earned, streak: nextStreak, updatedProfile };
}

export function getLocalBookshelf(uid: string): BookshelfItem[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_BOOKSHELF_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BookshelfItem[]) : [];
  } catch {
    return [];
  }
}

export function upsertLocalBookshelfItem(
  uid: string,
  item: Omit<BookshelfItem, 'id' | 'updatedAt'>
): BookshelfItem {
  const list = getLocalBookshelf(uid);
  const id = `${uid}_${item.bookId}`;
  const entry: BookshelfItem = {
    ...item,
    id,
    updatedAt: Date.now(),
  };
  const next = [entry, ...list.filter((existing) => existing.bookId !== item.bookId)];
  try {
    localStorage.setItem(`${LOCAL_BOOKSHELF_PREFIX}${uid}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return entry;
}

export function clearLocalSessionData(uid: string): void {
  try {
    localStorage.removeItem(`${LOCAL_PROFILE_PREFIX}${uid}`);
    localStorage.removeItem(`${LOCAL_BOOKSHELF_PREFIX}${uid}`);
  } catch {
    // Ignore
  }
}
