/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getQueuedTasks, processSyncQueue, enqueueTask, SyncTask } from '../utils/syncQueue';
import {
  executeCheckInTransaction,
  saveReadingBookmark,
  getReadingBookmark,
  toggleCommentLike,
  BookshelfItem,
} from '../services/db';
import { saveLocalProgress, getLocalProgress } from '../services/offlineStorage';
import { hasFirebaseAuthSession } from '../services/firebase';
import { isLocalDemoUid, upsertLocalBookshelfItem } from '../utils/localSessionStore';

interface SyncProgressPayload {
  userId: string;
  bookId: string;
  bookTitle?: string;
  coverUrl?: string;
  authorName?: string;
  chapterIndex: number;
  chapterTitle?: string;
  charOffset: number;
  percentage: number;
}

interface SyncContextType {
  isOnline: boolean;
  pendingSyncCount: number;
  triggerSync: () => Promise<void>;
  isSyncing: boolean;
  syncReadingProgress: (payload: SyncProgressPayload) => Promise<void>;
  restoreReadingProgress: (userId: string, bookId: string) => Promise<BookshelfItem | null>;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

function canSyncCloudForUser(uid?: string | null): boolean {
  if (!uid || isLocalDemoUid(uid)) return false;
  return hasFirebaseAuthSession(uid);
}

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getQueuedTasks().length);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const refreshCount = () => {
    setPendingSyncCount(getQueuedTasks().length);
  };

  const syncReadingProgress = async (payload: SyncProgressPayload) => {
    if (!payload.userId || !payload.bookId) return;

    // 1. Immediately store to local IndexedDB (zero latency, offline resilience)
    try {
      await saveLocalProgress({
        bookId: payload.bookId,
        bookTitle: payload.bookTitle || '墨香佳作',
        chapterId: payload.chapterTitle || `chap_${payload.chapterIndex}`,
        chapterIndex: payload.chapterIndex,
        chapterTitle: payload.chapterTitle || `第 ${payload.chapterIndex} 章`,
        charOffset: payload.charOffset,
        progressPercent: payload.percentage,
        updatedAt: Date.now(),
      });
    } catch (e) {
      console.warn('Local progress save warning:', e);
    }

    // 2. For local guest/demo sessions without Firebase Auth, store locally without hitting protected Firestore rules
    if (!canSyncCloudForUser(payload.userId)) {
      if (isLocalDemoUid(payload.userId)) {
        upsertLocalBookshelfItem(payload.userId, {
          userId: payload.userId,
          bookId: payload.bookId,
          bookTitle: payload.bookTitle || '墨香佳作',
          coverUrl: payload.coverUrl || '',
          authorName: payload.authorName || '青莲散人',
          lastReadChapterIndex: payload.chapterIndex,
          charOffset: payload.charOffset,
          readPercentage: payload.percentage,
        });
      }
      return;
    }

    // 3. Persist to Firestore for authenticated cloud users, or queue offline sync
    if (navigator.onLine) {
      try {
        await saveReadingBookmark({
          userId: payload.userId,
          bookId: payload.bookId,
          bookTitle: payload.bookTitle || '墨香佳作',
          coverUrl: payload.coverUrl || '',
          authorName: payload.authorName || '青莲散人',
          lastReadChapterIndex: payload.chapterIndex,
          charOffset: payload.charOffset,
          readPercentage: payload.percentage,
        });
      } catch (err) {
        console.warn('Direct Firestore bookmark sync failed, queueing offline task:', err);
        enqueueTask('reading_progress', {
          userId: payload.userId,
          bookId: payload.bookId,
          bookTitle: payload.bookTitle,
          coverUrl: payload.coverUrl,
          authorName: payload.authorName,
          chapterIndex: payload.chapterIndex,
          chapterTitle: payload.chapterTitle,
          charOffset: payload.charOffset,
          percentage: payload.percentage,
        });
        refreshCount();
      }
    } else {
      enqueueTask('reading_progress', {
        userId: payload.userId,
        bookId: payload.bookId,
        bookTitle: payload.bookTitle,
        coverUrl: payload.coverUrl,
        authorName: payload.authorName,
        chapterIndex: payload.chapterIndex,
        chapterTitle: payload.chapterTitle,
        charOffset: payload.charOffset,
        percentage: payload.percentage,
      });
      refreshCount();
    }
  };

  const restoreReadingProgress = async (userId: string, bookId: string): Promise<BookshelfItem | null> => {
    if (!userId || !bookId) return null;
    try {
      // Only query protected Firestore bookshelf collection when genuine Firebase Auth exists
      if (navigator.onLine && canSyncCloudForUser(userId)) {
        const cloudBookmark = await getReadingBookmark(userId, bookId);
        if (cloudBookmark) {
          await saveLocalProgress({
            bookId: cloudBookmark.bookId,
            bookTitle: cloudBookmark.bookTitle,
            chapterId: `chap_${cloudBookmark.lastReadChapterIndex}`,
            chapterIndex: cloudBookmark.lastReadChapterIndex,
            chapterTitle: `第 ${cloudBookmark.lastReadChapterIndex} 章`,
            charOffset: cloudBookmark.charOffset || 0,
            progressPercent: cloudBookmark.readPercentage || 0,
            updatedAt: Date.now(),
          });
          return cloudBookmark;
        }
      }

      const local = await getLocalProgress(bookId);
      if (local) {
        return {
          id: `${userId}_${bookId}`,
          userId,
          bookId,
          bookTitle: local.bookTitle,
          lastReadChapterIndex: local.chapterIndex,
          charOffset: local.charOffset,
          readPercentage: local.progressPercent,
        } as BookshelfItem;
      }
      return null;
    } catch (err) {
      console.warn('Restore reading progress error:', err);
      return null;
    }
  };

  const triggerSync = async () => {
    if (!navigator.onLine || isSyncing || !hasFirebaseAuthSession()) return;
    setIsSyncing(true);

    try {
      await processSyncQueue(async (task: SyncTask) => {
        try {
          if (task.type === 'check_in') {
            if (!canSyncCloudForUser(task.payload.userId)) return true;
            await executeCheckInTransaction(task.payload.userId);
            return true;
          }
          if (task.type === 'reading_progress') {
            if (!canSyncCloudForUser(task.payload.userId)) return true;
            await saveReadingBookmark({
              userId: task.payload.userId,
              bookId: task.payload.bookId,
              bookTitle: task.payload.bookTitle || '墨香佳作',
              coverUrl: task.payload.coverUrl || '',
              authorName: task.payload.authorName || '青莲散人',
              lastReadChapterIndex: task.payload.chapterIndex || 1,
              charOffset: task.payload.charOffset || 0,
              readPercentage: task.payload.percentage || 0,
            });
            return true;
          }
          if (task.type === 'like_comment') {
            if (!hasFirebaseAuthSession()) return false;
            await toggleCommentLike(task.payload.commentId, task.payload.increment || 1);
            return true;
          }
          return true;
        } catch (e) {
          console.error('Failed to sync item:', e);
          return false;
        }
      });
    } finally {
      refreshCount();
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void triggerSync();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
      void triggerSync();
    }

    const interval = setInterval(refreshCount, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        pendingSyncCount,
        triggerSync,
        isSyncing,
        syncReadingProgress,
        restoreReadingProgress,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
};

export function useSync() {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync must be used within SyncProvider');
  }
  return context;
}
