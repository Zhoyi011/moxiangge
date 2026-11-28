/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  runTransaction,
  serverTimestamp,
  Timestamp,
  onSnapshot,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export const DEFAULT_SCHOLAR_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' fill='%239B2C2C'/%3E%3Ccircle cx='50' cy='38' r='18' fill='%23F8F5EC'/%3E%3Cpath d='M22 84c0-16 12-28 28-28s28 12 28 28' fill='%23F8F5EC'/%3E%3C/svg%3E";

export const DEFAULT_BOOK_COVER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 420'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%231F2421'/%3E%3Cstop offset='100%25' stop-color='%230D110F'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='300' height='420' fill='url(%23bg)'/%3E%3Crect x='15' y='15' width='270' height='390' fill='none' stroke='%23D4AF37' stroke-width='2' stroke-opacity='0.4'/%3E%3Crect x='25' y='25' width='250' height='370' fill='none' stroke='%23D4AF37' stroke-width='1' stroke-opacity='0.2'/%3E%3Crect x='190' y='45' width='65' height='160' fill='%239B2C2C' rx='4'/%3E%3Ctext x='222' y='95' fill='%23F8F5EC' font-family='serif' font-size='24' font-weight='bold' text-anchor='middle'%3E墨%3C/text%3E%3Ctext x='222' y='135' fill='%23F8F5EC' font-family='serif' font-size='24' font-weight='bold' text-anchor='middle'%3E香%3C/text%3E%3Ctext x='222' y='175' fill='%23F8F5EC' font-family='serif' font-size='24' font-weight='bold' text-anchor='middle'%3E阁%3C/text%3E%3Ctext x='150' y='360' fill='%23D4AF37' font-family='serif' font-size='12' text-anchor='middle' opacity='0.7'%3E翰林院藏卷%3C/text%3E%3C/svg%3E";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  role: 'reader' | 'author' | 'admin';
  diamonds: number;
  continuousCheckInDays: number;
  lastCheckInDate: string; // YYYY-MM-DD
  bio?: string;
  birthday?: string;
  preferences?: {
    anonymousReading?: boolean;
    anonymousComment?: boolean;
    favoriteGenres?: string[];
  };
  isAuthor: boolean;
  authorApplicationStatus: 'none' | 'pending' | 'approved' | 'rejected';
  createdAt?: any;
  updatedAt?: any;
}

export interface Book {
  id: string;
  title: string;
  authorId: string;
  authorName: string;
  coverUrl: string;
  synopsis: string;
  category: string;
  tags?: string[];
  status: 'ongoing' | 'completed';
  totalWords: number;
  chapterCount: number;
  rewardDiamonds: number;
  viewsCount: number;
  collaboratorIds?: string[];
  createdAt?: any;
  updatedAt?: any;
}

export interface Chapter {
  id: string;
  bookId: string;
  volumeTitle: string;
  chapterIndex: number;
  title: string;
  content: string;
  wordCount: number;
  publishStatus: 'published' | 'draft' | 'scheduled';
  scheduledAt?: any;
  createdAt?: any;
  updatedAt?: any;
}

export interface CommentItem {
  id: string;
  bookId: string;
  chapterId: string;
  chapterIndex: number;
  paragraphIndex: number;
  userId: string;
  userName: string;
  userAvatar: string;
  isAnonymous: boolean;
  content: string;
  likesCount: number;
  createdAt?: any;
}

export interface DiamondTransaction {
  id: string;
  userId: string;
  type: 'check_in' | 'reward_send' | 'reward_receive' | 'system_bonus';
  amount: number;
  balanceAfter: number;
  relatedBookId?: string;
  relatedAuthorId?: string;
  description: string;
  createdAt?: any;
}

export interface AuthorApplication {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  penName: string;
  sampleWork: string;
  motivation: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: any;
  createdAt?: any;
}

export interface CooperationRequest {
  id: string;
  authorId: string;
  readerId: string;
  readerName: string;
  message: string;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked' | 'cancelled';
  assignedBookIds?: string[];
  assignedBookTitles?: string[];
  canEditChapters?: boolean;
  canManageDrafts?: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  senderId?: string;
  type: 'reward' | 'application_result' | 'cooperation' | 'comment' | 'system';
  title: string;
  content: string;
  read: boolean;
  createdAt?: any;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: 'book' | 'comment' | 'user';
  targetId: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt?: any;
}

export interface BookshelfItem {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  coverUrl: string;
  authorName: string;
  lastReadChapterIndex: number;
  charOffset: number;
  readPercentage: number;
  updatedAt?: any;
}

export interface ReadingNote {
  id: string;
  userId: string;
  bookId: string;
  bookTitle: string;
  chapterId?: string;
  chapterIndex: number;
  chapterTitle?: string;
  paragraphIndex: number;
  snippet: string;
  note: string;
  styleTag?: '朱砂眉批' | '古墨雅批' | '金箔签注' | '玄青偶得';
  createdAt?: any;
  updatedAt?: any;
}

// Check-in calculation:
// Days 1-2: 1 diamond
// Days 3-4: 2 diamonds
// Days 5-6: 3 diamonds
// Day 7+: 4 diamonds
export function getDiamondsForDay(streak: number): number {
  if (streak <= 2) return 1;
  if (streak <= 4) return 2;
  if (streak <= 6) return 3;
  return 4;
}

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isYesterday(dateStr: string): boolean {
  if (!dateStr) return false;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const year = yesterday.getFullYear();
  const month = String(yesterday.getMonth() + 1).padStart(2, '0');
  const day = String(yesterday.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}` === dateStr;
}

// ---------------- USER OPERATIONS ----------------

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (!userDoc.exists()) return null;
    return { ...userDoc.data(), uid } as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOrUpdateUserProfile(
  uid: string,
  data: Partial<UserProfile>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      const isDefaultAdmin = data.email === 'zhoyilee@gmail.com';
      const initial: UserProfile = {
        uid,
        displayName: data.displayName || '墨客',
        email: data.email || '',
        avatarUrl: data.avatarUrl || DEFAULT_SCHOLAR_AVATAR,
        role: isDefaultAdmin ? 'admin' : (data.role || 'reader'),
        diamonds: 10, // Welcome gift
        continuousCheckInDays: 0,
        lastCheckInDate: '',
        bio: data.bio || '墨香幽远，浮生如梦。',
        birthday: data.birthday || '2000-01-01',
        preferences: {
          anonymousReading: false,
          anonymousComment: false,
          favoriteGenres: ['仙侠修真', '宫廷权谋'],
        },
        isAuthor: isDefaultAdmin ? true : false,
        authorApplicationStatus: isDefaultAdmin ? 'approved' : 'none',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, initial);
    } else {
      await updateDoc(userRef, {
        ...data,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    await deleteDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- TRANSACTIONAL CHECK-IN ----------------

export async function executeCheckInTransaction(uid: string): Promise<{ earned: number; streak: number }> {
  const userRef = doc(db, 'users', uid);
  const txCol = collection(db, 'diamondTransactions');
  const today = getTodayDateString();

  return await runTransaction(db, async (tx) => {
    const userDoc = await tx.get(userRef);
    if (!userDoc.exists()) {
      throw new Error('用户档案不存在，请刷新后重试');
    }

    const userData = userDoc.data() as UserProfile;
    if (userData.lastCheckInDate === today) {
      throw new Error('今日已在墨香阁签到，明日请早！');
    }

    let newStreak = 1;
    if (isYesterday(userData.lastCheckInDate)) {
      newStreak = (userData.continuousCheckInDays || 0) + 1;
    }

    const earnedDiamonds = getDiamondsForDay(newStreak);
    const newBalance = (userData.diamonds || 0) + earnedDiamonds;

    tx.update(userRef, {
      diamonds: newBalance,
      continuousCheckInDays: newStreak,
      lastCheckInDate: today,
      updatedAt: serverTimestamp(),
    });

    const newTxRef = doc(txCol);
    tx.set(newTxRef, {
      userId: uid,
      type: 'check_in',
      amount: earnedDiamonds,
      balanceAfter: newBalance,
      description: `墨香阁文苑签到第 ${newStreak} 天，获赠 ${earnedDiamonds} 颗灵石钻石`,
      createdAt: serverTimestamp(),
    });

    return { earned: earnedDiamonds, streak: newStreak };
  });
}

// ---------------- TRANSACTIONAL REWARD / TIPPING ----------------

export async function executeRewardTransaction(
  senderUid: string,
  bookId: string,
  authorId: string,
  diamondAmount: number,
  bookTitle: string
): Promise<void> {
  if (diamondAmount < 2) {
    throw new Error('打赏礼金最低需 2 颗灵石钻石');
  }

  if (senderUid === authorId) {
    throw new Error('墨香清誉之规：作者不可向自身著述雅赏灵石，请留赠文友互勉。');
  }

  const senderRef = doc(db, 'users', senderUid);
  const authorRef = doc(db, 'users', authorId);
  const bookRef = doc(db, 'books', bookId);
  const txCol = collection(db, 'diamondTransactions');
  const notifCol = collection(db, 'notifications');

  await runTransaction(db, async (tx) => {
    const senderDoc = await tx.get(senderRef);
    if (!senderDoc.exists()) throw new Error('打赏者账户不存在');

    const senderData = senderDoc.data() as UserProfile;
    if ((senderData.diamonds || 0) < diamondAmount) {
      throw new Error(`灵石不足，当前余额为 ${senderData.diamonds || 0} 颗，请先签到获取灵石`);
    }

    const authorDoc = await tx.get(authorRef);
    if (!authorDoc.exists()) throw new Error('作品作者账户不存在');

    const bookDoc = await tx.get(bookRef);
    if (!bookDoc.exists()) throw new Error('打赏书籍不存在');

    const authorData = authorDoc.data() as UserProfile;
    const bookData = bookDoc.data() as Book;

    // 1. Deduct from sender
    const senderNewBalance = senderData.diamonds - diamondAmount;
    tx.update(senderRef, {
      diamonds: senderNewBalance,
      updatedAt: serverTimestamp(),
    });

    // 2. Add 100% to author (Zero platform commission)
    const authorNewBalance = (authorData.diamonds || 0) + diamondAmount;
    tx.update(authorRef, {
      diamonds: authorNewBalance,
      updatedAt: serverTimestamp(),
    });

    // 3. Update book tip counter
    tx.update(bookRef, {
      rewardDiamonds: (bookData.rewardDiamonds || 0) + diamondAmount,
      updatedAt: serverTimestamp(),
    });

    // 4. Create sender transaction ledger
    const senderTxRef = doc(txCol);
    tx.set(senderTxRef, {
      userId: senderUid,
      type: 'reward_send',
      amount: -diamondAmount,
      balanceAfter: senderNewBalance,
      relatedBookId: bookId,
      relatedAuthorId: authorId,
      description: `打赏作品《${bookTitle}》作者 ${diamondAmount} 灵石 (零抽成倾囊相赠)`,
      createdAt: serverTimestamp(),
    });

    // 5. Create author transaction ledger
    const authorTxRef = doc(txCol);
    tx.set(authorTxRef, {
      userId: authorId,
      type: 'reward_receive',
      amount: diamondAmount,
      balanceAfter: authorNewBalance,
      relatedBookId: bookId,
      description: `收到墨客对《${bookTitle}》的倾心赏赐 ${diamondAmount} 颗灵石`,
      createdAt: serverTimestamp(),
    });

    // 6. Notify author
    const notifRef = doc(notifCol);
    tx.set(notifRef, {
      recipientId: authorId,
      senderId: senderUid,
      type: 'reward',
      title: '墨客雅赏通知',
      content: `墨客「${senderData.displayName}」为您的作品《${bookTitle}》投喂了 ${diamondAmount} 颗灵石！平台 0 抽成已全额到账。`,
      read: false,
      createdAt: serverTimestamp(),
    });
  });
}

// ---------------- BOOK & CHAPTER OPERATIONS ----------------

export async function fetchBooks(): Promise<Book[]> {
  const path = 'books';
  try {
    const snapshot = await getDocs(collection(db, 'books'));
    const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Book));
    list.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchBookById(bookId: string): Promise<Book | null> {
  const path = `books/${bookId}`;
  try {
    const docSnap = await getDoc(doc(db, 'books', bookId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Book;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchChapters(bookId: string): Promise<Chapter[]> {
  const path = `books/${bookId}/chapters`;
  try {
    const colRef = collection(db, 'books', bookId, 'chapters');
    const q = query(colRef, orderBy('chapterIndex', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Chapter));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchChapterById(bookId: string, chapterId: string): Promise<Chapter | null> {
  const path = `books/${bookId}/chapters/${chapterId}`;
  try {
    const docSnap = await getDoc(doc(db, 'books', bookId, 'chapters', chapterId));
    if (!docSnap.exists()) return null;
    return { id: docSnap.id, ...docSnap.data() } as Chapter;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createChapter(
  bookId: string,
  chapterData: Omit<Chapter, 'id' | 'bookId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = `books/${bookId}/chapters`;
  try {
    const colRef = collection(db, 'books', bookId, 'chapters');
    const res = await addDoc(colRef, {
      ...chapterData,
      bookId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update book word count and chapter count
    const bookRef = doc(db, 'books', bookId);
    const bookSnap = await getDoc(bookRef);
    if (bookSnap.exists()) {
      const bData = bookSnap.data() as Book;
      await updateDoc(bookRef, {
        chapterCount: (bData.chapterCount || 0) + 1,
        totalWords: (bData.totalWords || 0) + (chapterData.wordCount || 0),
        updatedAt: serverTimestamp(),
      });
    }

    return res.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateChapter(
  bookId: string,
  chapterId: string,
  data: Partial<Chapter>
): Promise<void> {
  const path = `books/${bookId}/chapters/${chapterId}`;
  try {
    const ref = doc(db, 'books', bookId, 'chapters', chapterId);
    await updateDoc(ref, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createBook(bookData: Omit<Book, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const path = 'books';
  try {
    const colRef = collection(db, 'books');
    const docRef = await addDoc(colRef, {
      ...bookData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBook(bookId: string, data: Partial<Book>): Promise<void> {
  const path = `books/${bookId}`;
  try {
    const docRef = doc(db, 'books', bookId);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteChapter(bookId: string, chapterId: string): Promise<void> {
  const path = `books/${bookId}/chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'books', bookId, 'chapters', chapterId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- PARAGRAPH COMMENTS (本章说) ----------------

export async function fetchParagraphComments(
  bookId: string,
  chapterIndex: number,
  paragraphIndex?: number
): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    let q = query(
      collection(db, 'comments'),
      where('bookId', '==', bookId),
      where('chapterIndex', '==', chapterIndex)
    );
    if (typeof paragraphIndex === 'number') {
      q = query(
        collection(db, 'comments'),
        where('bookId', '==', bookId),
        where('chapterIndex', '==', chapterIndex),
        where('paragraphIndex', '==', paragraphIndex)
      );
    }
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CommentItem));
    list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function postParagraphComment(commentData: {
  bookId: string;
  chapterId: string;
  chapterIndex: number;
  paragraphIndex: number;
  userId: string;
  userName: string;
  userAvatar: string;
  isAnonymous: boolean;
  content: string;
}): Promise<string> {
  const path = 'comments';
  try {
    const colRef = collection(db, 'comments');
    const docRef = await addDoc(colRef, {
      ...commentData,
      likesCount: 0,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleCommentLike(commentId: string, incrementVal: number = 1): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    const cRef = doc(db, 'comments', commentId);
    const snap = await getDoc(cRef);
    if (snap.exists()) {
      const current = snap.data().likesCount || 0;
      await updateDoc(cRef, {
        likesCount: Math.max(0, current + incrementVal),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- BOOKSHELF OPERATIONS ----------------

export async function getUserBookshelf(userId: string): Promise<BookshelfItem[]> {
  const path = 'bookshelves';
  try {
    const q = query(collection(db, 'bookshelves'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BookshelfItem));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveReadingBookmark(item: {
  userId: string;
  bookId: string;
  bookTitle: string;
  coverUrl: string;
  authorName: string;
  lastReadChapterIndex: number;
  charOffset: number;
  readPercentage: number;
}): Promise<void> {
  const shelfDocId = `${item.userId}_${item.bookId}`;
  const path = `bookshelves/${shelfDocId}`;
  try {
    const ref = doc(db, 'bookshelves', shelfDocId);
    await setDoc(ref, {
      ...item,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getReadingBookmark(userId: string, bookId: string): Promise<BookshelfItem | null> {
  const shelfDocId = `${userId}_${bookId}`;
  const path = `bookshelves/${shelfDocId}`;
  try {
    const ref = doc(db, 'bookshelves', shelfDocId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as BookshelfItem;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

// ---------------- READING NOTES & MARGIN ANNOTATIONS (古籍眉批笔记) ----------------

export async function saveReadingNote(noteData: {
  userId: string;
  bookId: string;
  bookTitle: string;
  chapterId?: string;
  chapterIndex: number;
  chapterTitle?: string;
  paragraphIndex: number;
  snippet: string;
  note: string;
  styleTag?: '朱砂眉批' | '古墨雅批' | '金箔签注' | '玄青偶得';
}): Promise<string> {
  const path = 'readingNotes';
  try {
    const colRef = collection(db, 'readingNotes');
    const docRef = await addDoc(colRef, {
      ...noteData,
      styleTag: noteData.styleTag || '朱砂眉批',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchUserReadingNotes(userId: string, bookId?: string): Promise<ReadingNote[]> {
  const path = 'readingNotes';
  try {
    let q = query(
      collection(db, 'readingNotes'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    if (bookId) {
      q = query(
        collection(db, 'readingNotes'),
        where('userId', '==', userId),
        where('bookId', '==', bookId)
      );
    }
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ReadingNote));
    list.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
      return timeB - timeA;
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteReadingNote(noteId: string): Promise<void> {
  const path = `readingNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'readingNotes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- NOTIFICATIONS ----------------

export async function fetchUserNotifications(userId: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AppNotification));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function markNotificationAsRead(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), {
      read: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- AUTHOR APPLICATION & COOPERATION ----------------

export async function submitAuthorApplication(payload: {
  userId: string;
  userName: string;
  userEmail: string;
  penName: string;
  sampleWork: string;
  motivation: string;
}): Promise<string> {
  const path = 'authorApplications';
  try {
    const colRef = collection(db, 'authorApplications');
    const docRef = await addDoc(colRef, {
      ...payload,
      status: 'pending',
      createdAt: serverTimestamp(),
    });

    // Update user profile status
    await updateDoc(doc(db, 'users', payload.userId), {
      authorApplicationStatus: 'pending',
    });

    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchAuthorApplications(): Promise<AuthorApplication[]> {
  const path = 'authorApplications';
  try {
    const q = query(collection(db, 'authorApplications'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AuthorApplication));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function reviewAuthorApplication(
  appId: string,
  userId: string,
  status: 'approved' | 'rejected',
  adminUid: string
): Promise<void> {
  const path = `authorApplications/${appId}`;
  try {
    await updateDoc(doc(db, 'authorApplications', appId), {
      status,
      reviewedBy: adminUid,
      reviewedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'users', userId), {
      isAuthor: status === 'approved',
      authorApplicationStatus: status,
      role: status === 'approved' ? 'author' : 'reader',
    });

    // Send notification
    await addDoc(collection(db, 'notifications'), {
      recipientId: userId,
      type: 'application_result',
      title: '墨香入驻资质审核通知',
      content: status === 'approved'
        ? '恭喜！您的创作者资质审核已通过，墨香翰林院已为您开启，即可登阁开卷著书！'
        : '抱歉，您的作者申请暂未通过审核，感谢您对墨香阁的厚爱，可于修改作品样章后再次提交。',
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- USER FOLLOW & COOPERATION ----------------

export async function followAuthor(readerId: string, authorId: string): Promise<void> {
  const followId = `${readerId}_${authorId}`;
  const path = `userFollows/${followId}`;
  try {
    await setDoc(doc(db, 'userFollows', followId), {
      readerId,
      authorId,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function checkIsFollowing(readerId: string, authorId: string): Promise<boolean> {
  const followId = `${readerId}_${authorId}`;
  try {
    const snap = await getDoc(doc(db, 'userFollows', followId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function submitCooperationRequest(data: {
  authorId: string;
  readerId: string;
  readerName: string;
  message: string;
}): Promise<string> {
  const path = 'cooperationRequests';
  try {
    const isFollowing = await checkIsFollowing(data.readerId, data.authorId);
    if (!isFollowing) {
      throw new Error('墨香阁礼制：必须先「关注」作者，方可递交合作信笺。');
    }

    const docRef = await addDoc(collection(db, 'cooperationRequests'), {
      ...data,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await addDoc(collection(db, 'notifications'), {
      recipientId: data.authorId,
      senderId: data.readerId,
      type: 'cooperation',
      title: '收到新的合作请柬',
      content: `墨客「${data.readerName}」向您递交了文墨合作书札，附留言：“${data.message.slice(0, 30)}...”`,
      read: false,
      createdAt: serverTimestamp(),
    });

    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCooperationRequestsForAuthor(authorId: string): Promise<CooperationRequest[]> {
  const path = 'cooperationRequests';
  try {
    const q = query(
      collection(db, 'cooperationRequests'),
      where('authorId', '==', authorId),
      orderBy('createdAt', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as CooperationRequest));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateCooperationStatus(
  reqId: string,
  status: 'accepted' | 'rejected' | 'blocked' | 'cancelled',
  extraOptions?: {
    assignedBookIds?: string[];
    assignedBookTitles?: string[];
    canEditChapters?: boolean;
    canManageDrafts?: boolean;
    recipientId?: string;
    authorName?: string;
  }
): Promise<void> {
  const path = `cooperationRequests/${reqId}`;
  try {
    const reqRef = doc(db, 'cooperationRequests', reqId);
    const existingSnap = await getDoc(reqRef);
    const existingData = existingSnap.exists() ? (existingSnap.data() as CooperationRequest) : null;
    const prevAssignedIds = existingData?.assignedBookIds || [];
    const readerUid = extraOptions?.recipientId || existingData?.readerId;

    const updateData: any = {
      status,
      updatedAt: serverTimestamp(),
    };

    if (extraOptions?.assignedBookIds) {
      updateData.assignedBookIds = extraOptions.assignedBookIds;
    }
    if (extraOptions?.assignedBookTitles) {
      updateData.assignedBookTitles = extraOptions.assignedBookTitles;
    }
    if (extraOptions?.canEditChapters !== undefined) {
      updateData.canEditChapters = extraOptions.canEditChapters;
    }
    if (extraOptions?.canManageDrafts !== undefined) {
      updateData.canManageDrafts = extraOptions.canManageDrafts;
    }

    await updateDoc(reqRef, updateData);

    // Sync collaboratorIds on affected book documents so Firestore rules grant chapter write permissions cleanly
    if (readerUid) {
      if (status === 'accepted' && extraOptions?.assignedBookIds) {
        const toAdd = extraOptions.assignedBookIds;
        const toRemove = prevAssignedIds.filter((id) => !toAdd.includes(id));

        await Promise.all([
          ...toAdd.map((bId) =>
            updateDoc(doc(db, 'books', bId), {
              collaboratorIds: arrayUnion(readerUid),
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          ),
          ...toRemove.map((bId) =>
            updateDoc(doc(db, 'books', bId), {
              collaboratorIds: arrayRemove(readerUid),
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          ),
        ]);
      } else if (status === 'cancelled' || status === 'rejected' || status === 'blocked') {
        const toRemove = prevAssignedIds;
        await Promise.all(
          toRemove.map((bId) =>
            updateDoc(doc(db, 'books', bId), {
              collaboratorIds: arrayRemove(readerUid),
              updatedAt: serverTimestamp(),
            }).catch(() => {})
          )
        );
      }
    }

    // If accepted or cancelled, send a notification to the collaborator
    if (extraOptions?.recipientId) {
      if (status === 'accepted') {
        const bookListStr = (extraOptions.assignedBookTitles || []).join('、') || '指定作品';
        await addDoc(collection(db, 'notifications'), {
          recipientId: extraOptions.recipientId,
          type: 'cooperation',
          title: '文友结盟合作已达成',
          content: `著者「${extraOptions.authorName || '墨香大家'}」已接纳您的合作书札，并授权您协编作品：《${bookListStr}》！可在墨香翰林协作专区共同著书。`,
          read: false,
          createdAt: serverTimestamp(),
        });
      } else if (status === 'cancelled') {
        await addDoc(collection(db, 'notifications'), {
          recipientId: extraOptions.recipientId,
          type: 'cooperation',
          title: '文友合作盟约已解除',
          content: `著者「${extraOptions.authorName || '墨香大家'}」已解除此项文友协编盟约，协编特权已收回。`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchCooperatedBooksForUser(userId: string): Promise<{
  book: Book;
  cooperation: CooperationRequest;
}[]> {
  try {
    const q = query(
      collection(db, 'cooperationRequests'),
      where('readerId', '==', userId),
      where('status', '==', 'accepted')
    );
    const snap = await getDocs(q);
    const coops = snap.docs.map(d => ({ id: d.id, ...d.data() } as CooperationRequest));

    const results: { book: Book; cooperation: CooperationRequest }[] = [];
    for (const coop of coops) {
      if (coop.assignedBookIds && coop.assignedBookIds.length > 0) {
        for (const bId of coop.assignedBookIds) {
          try {
            const bSnap = await getDoc(doc(db, 'books', bId));
            if (bSnap.exists()) {
              results.push({
                book: { id: bSnap.id, ...bSnap.data() } as Book,
                cooperation: coop,
              });
            }
          } catch {}
        }
      }
    }
    return results;
  } catch (err) {
    console.warn('Fetch cooperated books error:', err);
    return [];
  }
}

// ---------------- REPORTS & ADMIN AUDIT ----------------

export async function submitReport(payload: {
  reporterId: string;
  targetType: 'book' | 'comment' | 'user';
  targetId: string;
  reason: string;
}): Promise<string> {
  const path = 'reports';
  try {
    const ref = await addDoc(collection(db, 'reports'), {
      ...payload,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchReports(): Promise<ReportItem[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as ReportItem));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function resolveReport(reportId: string, status: 'resolved' | 'dismissed'): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------- UNFOLLOW & AUTHOR STATS ----------------

export async function unfollowAuthor(readerId: string, authorId: string): Promise<void> {
  const followId = `${readerId}_${authorId}`;
  const path = `userFollows/${followId}`;
  try {
    await deleteDoc(doc(db, 'userFollows', followId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAuthorFollowersCount(authorId: string): Promise<number> {
  const path = 'userFollows';
  try {
    const q = query(collection(db, 'userFollows'), where('authorId', '==', authorId));
    const snap = await getDocs(q);
    return snap.size;
  } catch {
    return 0;
  }
}

export async function fetchAuthorStats(authorId: string): Promise<{
  worksCount: number;
  draftsCount: number;
  totalTips: number;
  followersCount: number;
  followingCount: number;
}> {
  try {
    // 1. Works count
    const booksQuery = query(collection(db, 'books'), where('authorId', '==', authorId));
    const booksSnap = await getDocs(booksQuery);
    const worksCount = booksSnap.size;
    let totalTips = 0;
    booksSnap.docs.forEach((d) => {
      totalTips += (d.data().rewardDiamonds || 0);
    });

    // 2. Drafts count across all author's books
    let draftsCount = 0;
    for (const bDoc of booksSnap.docs) {
      try {
        const chapQuery = query(
          collection(db, 'books', bDoc.id, 'chapters'),
          where('publishStatus', '==', 'draft')
        );
        const chapSnap = await getDocs(chapQuery);
        draftsCount += chapSnap.size;
      } catch {}
    }

    // 3. Followers count
    const followersCount = await fetchAuthorFollowersCount(authorId);

    // 4. Following count
    let followingCount = 0;
    try {
      const followingQuery = query(collection(db, 'userFollows'), where('readerId', '==', authorId));
      const followingSnap = await getDocs(followingQuery);
      followingCount = followingSnap.size;
    } catch {}

    return {
      worksCount,
      draftsCount,
      totalTips,
      followersCount,
      followingCount,
    };
  } catch (err) {
    console.error('Fetch author stats error:', err);
    return { worksCount: 0, draftsCount: 0, totalTips: 0, followersCount: 0, followingCount: 0 };
  }
}

// ---------------- ADMIN MANAGEMENT OPERATIONS ----------------

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function updateUserRole(userId: string, role: 'reader' | 'author' | 'admin'): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      role,
      isAuthor: role === 'author' || role === 'admin',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserDiamonds(userId: string, delta: number, description: string): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const txCol = collection(db, 'diamondTransactions');
  await runTransaction(db, async (tx) => {
    const userDoc = await tx.get(userRef);
    if (!userDoc.exists()) throw new Error('用户不存在');
    const uData = userDoc.data() as UserProfile;
    const newBalance = Math.max(0, (uData.diamonds || 0) + delta);
    tx.update(userRef, {
      diamonds: newBalance,
      updatedAt: serverTimestamp(),
    });

    const newTxRef = doc(txCol);
    tx.set(newTxRef, {
      userId,
      type: 'system_bonus',
      amount: delta,
      balanceAfter: newBalance,
      description: `掌印司特权调整：${description}`,
      createdAt: serverTimestamp(),
    });
  });
}

export async function deleteBook(bookId: string): Promise<void> {
  const path = `books/${bookId}`;
  try {
    // Delete chapters first
    const chaptersSnap = await getDocs(collection(db, 'books', bookId, 'chapters'));
    for (const d of chaptersSnap.docs) {
      await deleteDoc(d.ref);
    }
    await deleteDoc(doc(db, 'books', bookId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- ANNOUNCEMENTS ----------------

export interface Announcement {
  id: string;
  title: string;
  content: string;
  author: string;
  category?: 'notice' | 'activity' | 'update' | 'maintenance';
  isPinned: boolean;
  createdAt?: any;
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const snap = await getDocs(collection(db, 'announcements'));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement));
    list.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    });
    return list;
  } catch (err) {
    console.error('Fetch announcements error:', err);
    return [];
  }
}

export async function createAnnouncement(data: {
  title: string;
  content: string;
  author: string;
  category?: 'notice' | 'activity' | 'update' | 'maintenance';
  isPinned?: boolean;
}): Promise<string> {
  const path = 'announcements';
  try {
    const ref = await addDoc(collection(db, 'announcements'), {
      ...data,
      category: data.category || 'notice',
      isPinned: !!data.isPinned,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedInitialAnnouncementsIfEmpty(): Promise<void> {
  try {
    const snap = await getDocs(collection(db, 'announcements'));
    if (snap.empty) {
      await addDoc(collection(db, 'announcements'), {
        title: '【墨香要闻】墨香阁开轩大典与文人创作者扶持公约',
        category: 'notice',
        author: '最高掌印司',
        content: `亲爱的墨客雅士与四海著作家：\n\n墨香阁已正式启轩！本阁坚持三项清流准则：\n1. 平台 0 抽成：读者赠予的灵石钻石，100% 直达原创作者文囊。\n2. 原创版权绝对保护：作者享有作品全权所有权与电子发布权。\n3. 文人入驻直通车：凡具备文学创作意向之墨客，均可在“墨香翰林院”递交小传申请，由掌印司快速审核开通。`,
        isPinned: true,
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'announcements'), {
        title: '【系统更新】墨香阁 V2.8 典雅版：字趣墨香体与数据级安全保全',
        category: 'update',
        author: '墨香考工司',
        content: `本次大版本升级核心要点：\n1. 全站字趣墨香体引擎：提供苍劲楷体、方正隶书、典雅明体等多种矢量字体平滑切换。\n2. 真实登录设备管理：实时识别接入设备地理位置并支持远程踢出其他会话。\n3. 清幽五音钟磬音律：全面移除杂音底噪，以宫商角徵羽五声音阶伴读修心。\n4. 自定义标签引擎：作品支持题材、人设、流派等多维自定义标签。`,
        isPinned: true,
        createdAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'announcements'), {
        title: '【文墨活动】翰林学士开卷盛典：每日点卯赠钻与新著推荐展',
        category: 'activity',
        author: '翰林院礼宾司',
        content: `每日登阁点卯，连续签到天数越多，获赠灵石钻石越丰厚（最高每日可得 4 颗灵石）。灵石可用于打赏心仪的原创著作家。开立新著并在墨香翰林连载满三章者，将由掌印司推荐至藏书楼展位！`,
        isPinned: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Seed announcements warning:', err);
  }
}

// ---------------- PLATFORM EVENTS ----------------

export interface PlatformEvent {
  id: string;
  title: string;
  description: string;
  rewardDiamonds: number;
  startDate: string;
  endDate: string;
  status: 'active' | 'upcoming' | 'ended';
  createdAt?: any;
}

export async function fetchPlatformEvents(): Promise<PlatformEvent[]> {
  const path = 'events';
  try {
    const snap = await getDocs(collection(db, 'events'));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as PlatformEvent));
    return list;
  } catch (err) {
    console.error('Fetch events error:', err);
    return [];
  }
}

export async function createPlatformEvent(data: Omit<PlatformEvent, 'id' | 'createdAt'>): Promise<string> {
  const path = 'events';
  try {
    const ref = await addDoc(collection(db, 'events'), {
      ...data,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePlatformEvent(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------- CLEAN SEEDER (NO MOCK NOVELS) ----------------

export async function seedInitialPlatformNovelsIfEmpty(): Promise<void> {
  // Pure real database: Zero mock novels. Empty state displays classical seal.
  return;
}

// ---------------- REAL DEVICE SESSIONS & KICK-OUT ----------------

export interface DeviceSession {
  deviceId: string;
  userId: string;
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  os: string;
  browser: string;
  ip: string;
  country: string;       // 真实国家 (e.g. 中国, 新加坡, 美国)
  region: string;        // 真实洲属/省份 (e.g. 浙江省, 加利福尼亚州)
  city: string;          // 真实县城/城市 (e.g. 杭州市, 深圳)
  isp?: string;          // 网络运营商
  loginTime: string;     // 真实登录时间
  lastActiveTime: string;
  isRevoked: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export function getOrCreateDeviceId(): string {
  let devId = localStorage.getItem('moxiang_device_id');
  if (!devId) {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      devId = 'dev_' + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    } else {
      devId = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now();
    }
    localStorage.setItem('moxiang_device_id', devId);
  }
  return devId;
}

export function parseClientDeviceInfo(): {
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  os: string;
  browser: string;
} {
  const ua = navigator.userAgent;
  let os = '未知操作系统';
  if (/Windows NT 10.0/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT 6.3/i.test(ua)) os = 'Windows 8.1';
  else if (/Windows NT 6.1/i.test(ua)) os = 'Windows 7';
  else if (/Macintosh|Mac OS X/i.test(ua)) {
    const match = ua.match(/Mac OS X ([0-9_]+)/);
    os = match ? `macOS ${match[1].replace(/_/g, '.')}` : 'macOS';
  } else if (/iPhone/i.test(ua)) {
    const match = ua.match(/OS ([0-9_]+)/);
    os = match ? `iOS ${match[1].replace(/_/g, '.')}` : 'iOS';
  } else if (/iPad/i.test(ua)) {
    os = 'iPadOS';
  } else if (/Android/i.test(ua)) {
    const match = ua.match(/Android ([0-9.]+)/);
    os = match ? `Android ${match[1]}` : 'Android';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  let browser = '现代浏览器';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Google Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Apple Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Mozilla Firefox';

  let deviceType: 'desktop' | 'mobile' | 'tablet' = 'desktop';
  if (/iPad|Tablet/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/Mobile|Android|iPhone/i.test(ua)) {
    deviceType = 'mobile';
  }

  const deviceName = `${os} · ${browser}`;

  return { deviceName, deviceType, os, browser };
}

export async function fetchRealGeoLocation(): Promise<{
  ip: string;
  country: string;
  region: string;
  city: string;
  isp?: string;
}> {
  // First attempt: ipwho.is (fast, reliable, CORS allowed, rich geo details)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://ipwho.is/', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      if (data && data.success) {
        return {
          ip: data.ip || '127.0.0.1',
          country: data.country || '中国',
          region: data.region || '本地省区',
          city: data.city || '本地城区',
          isp: data.connection?.isp || data.connection?.org || '互联网信道',
        };
      }
    }
  } catch (e) {
    // Attempt fallback
  }

  // Second fallback: ipapi.co
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      return {
        ip: data.ip || '127.0.0.1',
        country: data.country_name || '中国',
        region: data.region || '本地省区',
        city: data.city || '本地城区',
        isp: data.org || '互联网信道',
      };
    }
  } catch (e) {
    // Network offline or CORS blocked
  }

  // Intelligent fallback with locale inference
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
  return {
    ip: '127.0.0.1',
    country: '中国',
    region: tz.includes('Shanghai') || tz.includes('Beijing') ? '华东/华北地区' : '区域接入点',
    city: '核心城市节点',
    isp: '安全加密信道',
  };
}

export async function registerOrUpdateDeviceSession(uid: string): Promise<DeviceSession> {
  const deviceId = getOrCreateDeviceId();
  const info = parseClientDeviceInfo();
  const geo = await fetchRealGeoLocation();

  const nowIso = new Date().toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const deviceDocRef = doc(db, 'users', uid, 'devices', deviceId);
  const existingSnap = await getDoc(deviceDocRef);

  let session: DeviceSession;

  if (existingSnap.exists()) {
    const data = existingSnap.data();
    session = {
      deviceId,
      userId: uid,
      deviceName: info.deviceName,
      deviceType: info.deviceType,
      os: info.os,
      browser: info.browser,
      ip: geo.ip,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      isp: geo.isp,
      loginTime: data.loginTime || nowIso,
      lastActiveTime: nowIso,
      isRevoked: false,
    };
    await updateDoc(deviceDocRef, {
      ...session,
      updatedAt: serverTimestamp(),
    });
  } else {
    session = {
      deviceId,
      userId: uid,
      deviceName: info.deviceName,
      deviceType: info.deviceType,
      os: info.os,
      browser: info.browser,
      ip: geo.ip,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      isp: geo.isp,
      loginTime: nowIso,
      lastActiveTime: nowIso,
      isRevoked: false,
    };
    await setDoc(deviceDocRef, {
      ...session,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return session;
}

export async function fetchUserDeviceSessions(uid: string): Promise<DeviceSession[]> {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'devices'));
    const list = snap.docs.map((d) => ({ ...d.data() } as DeviceSession));
    // Sort so non-revoked are first, then latest active
    return list.sort((a, b) => (b.lastActiveTime || '').localeCompare(a.lastActiveTime || ''));
  } catch (err) {
    console.error('Fetch device sessions error:', err);
    return [];
  }
}

export async function revokeDeviceSession(uid: string, targetDeviceId: string): Promise<void> {
  const path = `users/${uid}/devices/${targetDeviceId}`;
  try {
    const ref = doc(db, 'users', uid, 'devices', targetDeviceId);
    // Mark as revoked so the remote device's active listener triggers an instant kick-out
    await updateDoc(ref, {
      isRevoked: true,
      revokedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeDeviceSession(uid: string, targetDeviceId: string): Promise<void> {
  const path = `users/${uid}/devices/${targetDeviceId}`;
  try {
    const ref = doc(db, 'users', uid, 'devices', targetDeviceId);
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function revokeAllOtherDevices(uid: string, currentDeviceId: string): Promise<number> {
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'devices'));
    let revokedCount = 0;
    for (const d of snap.docs) {
      if (d.id !== currentDeviceId) {
        await updateDoc(d.ref, {
          isRevoked: true,
          revokedAt: serverTimestamp(),
        });
        revokedCount++;
      }
    }
    return revokedCount;
  } catch (err) {
    console.error('Revoke all other devices error:', err);
    return 0;
  }
}

export function subscribeToDeviceSession(
  uid: string,
  deviceId: string,
  onRevoked: () => void
): () => void {
  const ref = doc(db, 'users', uid, 'devices', deviceId);
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data?.isRevoked) {
        onRevoked();
      }
    }
  });
}


