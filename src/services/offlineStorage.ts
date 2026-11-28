/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import localforage from 'localforage';
import { Book, Chapter } from './db';

// Configure LocalForage instances for dedicated domains
export const progressStore = localforage.createInstance({
  name: 'moxiangge_db',
  storeName: 'reading_progress_vault',
  description: 'IndexedDB persistent cache for character-level bookmarks and scroll positions',
});

export const offlineNovelsStore = localforage.createInstance({
  name: 'moxiangge_db',
  storeName: 'offline_novels_vault',
  description: 'IndexedDB storage for complete offline novel texts and chapters',
});

export const cachedShelfStore = localforage.createInstance({
  name: 'moxiangge_db',
  storeName: 'bookshelf_cache',
  description: 'IndexedDB cache for user shelf and offline state',
});

export interface LocalReadingProgress {
  bookId: string;
  bookTitle: string;
  chapterId: string;
  chapterIndex: number;
  chapterTitle: string;
  charOffset: number;
  progressPercent: number;
  updatedAt: number;
}

export interface OfflineNovelData {
  book: Book;
  chapters: Chapter[];
  downloadedAt: number;
  totalWords: number;
}

/**
 * Saves reading progress to IndexedDB with 0ms latency
 */
export async function saveLocalProgress(progress: LocalReadingProgress): Promise<void> {
  try {
    await progressStore.setItem(progress.bookId, {
      ...progress,
      updatedAt: Date.now(),
    });
  } catch (err) {
    console.warn('Failed to save local progress to IndexedDB:', err);
  }
}

/**
 * Retrieves reading progress for a specific book
 */
export async function getLocalProgress(bookId: string): Promise<LocalReadingProgress | null> {
  try {
    return await progressStore.getItem<LocalReadingProgress>(bookId);
  } catch (err) {
    console.warn('Failed to load local progress:', err);
    return null;
  }
}

/**
 * Retrieves all reading progress records (supports hundreds of books)
 */
export async function getAllLocalProgress(): Promise<LocalReadingProgress[]> {
  const results: LocalReadingProgress[] = [];
  try {
    await progressStore.iterate<LocalReadingProgress, void>((value) => {
      if (value) results.push(value);
    });
  } catch (err) {
    console.warn('Failed to iterate progress records:', err);
  }
  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Saves an entire novel (metadata + all chapters) to IndexedDB for true offline reading
 */
export async function saveNovelToOfflineVault(book: Book, chapters: Chapter[]): Promise<void> {
  const totalWords = chapters.reduce((acc, c) => acc + (c.content ? c.content.length : 0), 0);
  const data: OfflineNovelData = {
    book,
    chapters,
    downloadedAt: Date.now(),
    totalWords,
  };
  await offlineNovelsStore.setItem(book.id, data);
}

/**
 * Retrieves an offline novel from IndexedDB
 */
export async function getOfflineNovelFromVault(bookId: string): Promise<OfflineNovelData | null> {
  try {
    return await offlineNovelsStore.getItem<OfflineNovelData>(bookId);
  } catch (err) {
    console.warn('Failed to get offline novel:', err);
    return null;
  }
}

/**
 * Checks if a novel has been completely cached offline
 */
export async function isNovelDownloaded(bookId: string): Promise<boolean> {
  try {
    const item = await offlineNovelsStore.getItem(bookId);
    return item !== null;
  } catch (err) {
    return false;
  }
}

/**
 * Lists all offline novels stored in IndexedDB
 */
export async function getAllOfflineNovels(): Promise<OfflineNovelData[]> {
  const list: OfflineNovelData[] = [];
  try {
    await offlineNovelsStore.iterate<OfflineNovelData, void>((value) => {
      if (value) list.push(value);
    });
  } catch (err) {
    console.warn('Failed to iterate offline novels:', err);
  }
  return list;
}

/**
 * Removes an offline novel from the vault
 */
export async function removeOfflineNovel(bookId: string): Promise<void> {
  await offlineNovelsStore.removeItem(bookId);
}

/**
 * Estimates actual storage used by IndexedDB in MB
 */
export async function estimateIndexedDBUsage(): Promise<{ usedMB: number; totalMB?: number; novelCount: number; progressCount: number }> {
  let novelCount = 0;
  let progressCount = 0;

  try {
    novelCount = await offlineNovelsStore.length();
    progressCount = await progressStore.length();
  } catch (e) {
    // ignore
  }

  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      const usedMB = estimate.usage ? Math.round((estimate.usage / (1024 * 1024)) * 100) / 100 : 0;
      const totalMB = estimate.quota ? Math.round((estimate.quota / (1024 * 1024)) * 100) / 100 : undefined;
      return { usedMB, totalMB, novelCount, progressCount };
    } catch (err) {
      console.warn('Storage estimate failed:', err);
    }
  }

  return { usedMB: 0, novelCount, progressCount };
}

/**
 * Clears all local IndexedDB storage
 */
export async function clearAllLocalForageStores(): Promise<void> {
  await progressStore.clear();
  await offlineNovelsStore.clear();
  await cachedShelfStore.clear();
}
