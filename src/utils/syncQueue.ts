/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SyncTask {
  id: string;
  type: 'check_in' | 'reading_progress' | 'like_comment' | 'bookshelf_update';
  payload: Record<string, any>;
  timestamp: number;
}

const STORAGE_KEY = '_mx_sync_queue_v1';

export function getQueuedTasks(): SyncTask[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveQueuedTasks(tasks: SyncTask[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    console.error('Failed to persist sync tasks:', e);
  }
}

export function enqueueTask(type: SyncTask['type'], payload: Record<string, any>): SyncTask {
  const tasks = getQueuedTasks();
  const newTask: SyncTask = {
    id: `sync_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    type,
    payload,
    timestamp: Date.now()
  };

  // Coalesce reading progress to only keep the latest for the same book
  if (type === 'reading_progress') {
    const filtered = tasks.filter(t => !(t.type === 'reading_progress' && t.payload.bookId === payload.bookId));
    filtered.push(newTask);
    saveQueuedTasks(filtered);
    return newTask;
  }

  tasks.push(newTask);
  saveQueuedTasks(tasks);
  return newTask;
}

export function removeTask(taskId: string): void {
  const tasks = getQueuedTasks();
  const remaining = tasks.filter(t => t.id !== taskId);
  saveQueuedTasks(remaining);
}

export async function processSyncQueue(
  executor: (task: SyncTask) => Promise<boolean>
): Promise<{ processed: number; failed: number }> {
  if (!navigator.onLine) {
    return { processed: 0, failed: 0 };
  }

  const tasks = getQueuedTasks();
  if (tasks.length === 0) return { processed: 0, failed: 0 };

  // Sort chronologically
  tasks.sort((a, b) => a.timestamp - b.timestamp);

  let processed = 0;
  let failed = 0;

  for (const task of tasks) {
    try {
      const success = await executor(task);
      if (success) {
        removeTask(task.id);
        processed++;
      } else {
        failed++;
      }
    } catch (err) {
      console.warn('Sync task execution encountered error, keeping in queue:', err);
      failed++;
    }
  }

  return { processed, failed };
}
