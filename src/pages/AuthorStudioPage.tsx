/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useReader } from '../context/ReaderContext';
import {
  Book,
  Chapter,
  CooperationRequest,
  fetchBooks,
  fetchChapters,
  createBook,
  updateBook,
  deleteBook,
  createChapter,
  updateChapter,
  deleteChapter,
  fetchCooperationRequestsForAuthor,
  updateCooperationStatus,
  fetchCooperatedBooksForUser,
  submitAuthorApplication,
  DEFAULT_BOOK_COVER,
} from '../services/db';
import { inspectImageSafety } from '../services/imageModeration';
import { filterContent } from '../services/contentFilter';
import { useLanguage } from '../context/LanguageContext';
import {
  AuthorEditorContextMenu,
  ContextMenuPosition,
  QuickAiRequest,
  copyTextWithFallback,
} from '../components/AuthorEditorContextMenu';
import { CooperationConfigModal } from '../components/CooperationConfigModal';
import {
  Feather,
  Plus,
  BookOpen,
  Save,
  Download,
  History,
  Clock,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Send,
  Gem,
  AlertCircle,
  Eye,
  FileText,
  Lock,
  Edit3,
  Trash2,
  Sparkles,
  Maximize2,
  Minimize2,
  Tag,
  Target,
  X,
  Check,
  Upload,
  Loader2,
  Users,
} from 'lucide-react';

export const AuthorStudioPage: React.FC = () => {
  const { user, userProfile, isAuthor, isCloudAuthenticated, refreshProfile } = useAuth();
  const { showToast, showConfirm } = useToast();

  const { openReader } = useReader();

  const PRESET_TAGS = [
    '凡人流', '无敌流', '杀伐果断', '剑修', '宗门种田', '穿越',
    '苟道长生', '气运流', '幕后黑手', '群像', '轻松幽默', '慢热沉浸',
    '权谋智斗', '志怪玄奇', '逆袭修真', '传统武侠', '系统', '仙侠修真'
  ];

  // Non-author application states
  const [penName, setPenName] = useState('');
  const [sampleWork, setSampleWork] = useState('');
  const [motivation, setMotivation] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);
  const [appFeedback, setAppFeedback] = useState<string | null>(null);

  // Author Studio states
  const [authorBooks, setAuthorBooks] = useState<Book[]>([]);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'cooperation' | 'earnings'>('editor');

  // Editor states
  const [chapterTitle, setChapterTitle] = useState('');
  const [content, setContent] = useState('');
  const [publishStatus, setPublishStatus] = useState<'published' | 'draft' | 'scheduled'>('published');
  const [saving, setSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [versionHistory, setVersionHistory] = useState<{ timestamp: number; content: string; wordCount: number }[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Zen Mode & Word Goal
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [targetWordCount, setTargetWordCount] = useState<number>(4000);

  // Create Book Modal
  const [showCreateBookModal, setShowCreateBookModal] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [newBookSynopsis, setNewBookSynopsis] = useState('');
  const [newBookCover, setNewBookCover] = useState(DEFAULT_BOOK_COVER);
  const [newBookTags, setNewBookTags] = useState<string[]>([]);
  const [newCustomTagInput, setNewCustomTagInput] = useState('');
  const [uploadingNewCover, setUploadingNewCover] = useState(false);

  // Edit Book Modal
  const [showEditBookModal, setShowEditBookModal] = useState(false);
  const [editBookTitle, setEditBookTitle] = useState('');
  const [editBookSynopsis, setEditBookSynopsis] = useState('');
  const [editBookStatus, setEditBookStatus] = useState<'ongoing' | 'completed'>('ongoing');
  const [editBookCover, setEditBookCover] = useState(DEFAULT_BOOK_COVER);
  const [editBookTags, setEditBookTags] = useState<string[]>([]);
  const [editCustomTagInput, setEditCustomTagInput] = useState('');
  const [uploadingEditCover, setUploadingEditCover] = useState(false);

  // Delete Confirmations
  const [showDeleteBookConfirm, setShowDeleteBookConfirm] = useState(false);
  const [showDeleteChapterConfirm, setShowDeleteChapterConfirm] = useState(false);
  const [creatingBook, setCreatingBook] = useState(false);
  const [editingBook, setEditingBook] = useState(false);
  const [deletingBook, setDeletingBook] = useState(false);
  const [deletingChapter, setDeletingChapter] = useState(false);

  // Cooperation requests & Collaborator Works
  const [coopRequests, setCoopRequests] = useState<CooperationRequest[]>([]);
  const [configCoopRequest, setConfigCoopRequest] = useState<CooperationRequest | null>(null);
  const [cooperatedWorks, setCooperatedWorks] = useState<{ book: Book; cooperation: CooperationRequest }[]>([]);

  // Right-Click Context Menu, Touch Selection Bar & AI Polish states
  const editorTextareaRef = useRef<HTMLTextAreaElement>(null);
  const zenTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [contextMenuPos, setContextMenuPos] = useState<ContextMenuPosition | null>(null);
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [quickAiRequest, setQuickAiRequest] = useState<QuickAiRequest | null>(null);

  const syncEditorSelection = (textarea: HTMLTextAreaElement) => {
    const start = textarea.selectionStart ?? 0;
    const end = textarea.selectionEnd ?? 0;
    const text = textarea.value.substring(start, end);
    setSelectionRange({ start, end });
    setSelectedText(text);
  };

  const triggerQuickAi = (promptType: string, typeLabel: string) => {
    if (!selectedText.trim()) {
      showToast('请先选中要润色或校对的正文文字', 'warning');
      return;
    }
    setQuickAiRequest({
      promptType,
      typeLabel,
      text: selectedText,
      requestId: Date.now(),
    });
  };

  const handleOpenMenuFromSelection = () => {
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 375;
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 667;
    setContextMenuPos({
      x: Math.max(12, Math.round((viewportW - 240) / 2)),
      y: Math.max(16, Math.round(viewportH * 0.2)),
    });
  };

  const handleEditorContextMenu = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const textarea = e.currentTarget;
    syncEditorSelection(textarea);
    e.preventDefault();
    setContextMenuPos({ x: e.clientX, y: e.clientY });
  };

  const handleApplyMarkdown = (prefix: string, suffix: string = '') => {
    const start = selectionRange.start;
    const end = selectionRange.end;
    const before = content.substring(0, start);
    const middle = content.substring(start, end) || '文字';
    const after = content.substring(end);

    const newContent = `${before}${prefix}${middle}${suffix}${after}`;
    setContent(newContent);
    setSelectedText('');
    showToast(`已应用 Markdown 格式标记：${prefix}...${suffix}`, 'info');
  };

  const handleReplaceSelectedText = (newText: string) => {
    const start = selectionRange.start;
    const end = selectionRange.end;
    const before = content.substring(0, start);
    const after = content.substring(end);

    const newContent = `${before}${newText}${after}`;
    setContent(newContent);
    setSelectedText('');
  };

  const handleSelectAllText = () => {
    const textarea = zenMode ? zenTextareaRef.current : editorTextareaRef.current;
    if (textarea) {
      textarea.focus();
      textarea.select();
      syncEditorSelection(textarea);
    }
  };

  // Load books where current user is authorized as a collaborator
  const loadCooperatedWorks = async () => {
    if (!user || !isCloudAuthenticated) {
      setCooperatedWorks([]);
      return;
    }
    try {
      const list = await fetchCooperatedBooksForUser(user.uid);
      setCooperatedWorks(list);
    } catch (e) {
      console.warn('Load collaborated books warning:', e);
    }
  };

  useEffect(() => {
    loadCooperatedWorks();
  }, [user, isCloudAuthenticated]);

  // Load books for author
  const loadAuthorWorks = async () => {
    if (!user) return;
    try {
      const all = await fetchBooks();
      const mine = all.filter(b => b.authorId === user.uid);
      setAuthorBooks(mine);
      if (mine.length > 0 && !selectedBook) {
        setSelectedBook(mine[0]);
      }
    } catch (e) {
      console.error('Failed to load author books:', e);
    }
  };

  useEffect(() => {
    if (isAuthor) {
      loadAuthorWorks();
    }
  }, [isAuthor, user]);

  // Load chapters when book changes
  useEffect(() => {
    if (selectedBook) {
      fetchChapters(selectedBook.id).then(chs => {
        setChapters(chs);
        if (chs.length > 0 && !selectedChapter) {
          loadChapterIntoEditor(chs[0]);
        }
      });
      // Load cooperation requests
      fetchCooperationRequestsForAuthor(selectedBook.authorId).then(setCoopRequests);
    }
  }, [selectedBook]);

  // Cover Image Processing Helper (Compression + NSFW Safety Inspection)
  const processCoverFile = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith('image/')) {
      showToast('请上传有效的画卷图像文件（JPG、PNG、WebP等）', 'error');
      return null;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('画卷图像过大，请选取8MB以内的画作', 'error');
      return null;
    }

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const rawSrc = e.target?.result as string;
        if (!rawSrc) {
          resolve(null);
          return;
        }

        const img = new Image();
        img.onload = async () => {
          try {
            // Compress to standard 3:4 novel cover canvas (480 x 640)
            const canvas = document.createElement('canvas');
            canvas.width = 480;
            canvas.height = 640;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(rawSrc);
              return;
            }

            // Cover aspect crop
            const targetRatio = 480 / 640;
            const sourceRatio = img.width / img.height;
            let sx = 0;
            let sy = 0;
            let sWidth = img.width;
            let sHeight = img.height;

            if (sourceRatio > targetRatio) {
              sWidth = img.height * targetRatio;
              sx = (img.width - sWidth) / 2;
            } else {
              sHeight = img.width / targetRatio;
              sy = (img.height - sHeight) / 2;
            }

            ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, 480, 640);
            const compressedWebP = canvas.toDataURL('image/webp', 0.85);

            // NSFW inspection
            const safety = await inspectImageSafety(compressedWebP);
            if (!safety.isSafe) {
              showToast(safety.reason || '画卷涉嫌不雅违规，未予通过，请更换封面！', 'error');
              resolve(null);
              return;
            }
            if (safety.skipped && safety.notice) {
              showToast(safety.notice, 'warning');
            }

            resolve(compressedWebP);
          } catch (err: any) {
            console.error('Failed to process cover image:', err);
            showToast('画卷解析失败，请重试', 'error');
            resolve(null);
          }
        };
        img.onerror = () => {
          showToast('画卷加载失败，请更换其他图片', 'error');
          resolve(null);
        };
        img.src = rawSrc;
      };
      reader.onerror = () => {
        showToast('画卷读取失败', 'error');
        resolve(null);
      };
      reader.readAsDataURL(file);
    });
  };

  // 5-second Silent Auto-Save to LocalStorage
  useEffect(() => {
    if (!selectedChapter || !content) return;
    const interval = setInterval(() => {
      const draftKey = `moxiang_draft_${selectedChapter.id}`;
      localStorage.setItem(draftKey, JSON.stringify({
        title: chapterTitle,
        content,
        timestamp: Date.now(),
      }));
      setLastSavedTime(new Date().toLocaleTimeString());
    }, 5000);

    return () => clearInterval(interval);
  }, [selectedChapter, chapterTitle, content]);

  const loadChapterIntoEditor = (ch: Chapter) => {
    setSelectedChapter(ch);
    setChapterTitle(ch.title);
    setContent(ch.content);
    setPublishStatus(ch.publishStatus);

    // Check if local recovery draft exists
    const draftKey = `moxiang_draft_${ch.id}`;
    const local = localStorage.getItem(draftKey);
    if (local) {
      try {
        const parsed = JSON.parse(local);
        if (parsed.timestamp && parsed.content && parsed.content !== ch.content) {
          // Add to version history
          setVersionHistory([
            { timestamp: parsed.timestamp, content: parsed.content, wordCount: parsed.content.length },
            { timestamp: Date.now() - 3600000, content: ch.content, wordCount: ch.content.length }
          ]);
        }
      } catch {}
    }
  };

  const handleSaveChapter = async () => {
    if (!selectedBook || !chapterTitle.trim() || !content.trim()) return;
    if (!isCloudAuthenticated) {
      showToast('本地预览模式不可向云端写入章节，请使用 Google 官方账号登录后保存发布。', 'warning');
      return;
    }

    // Profanity filtering via mint-filter and bad-words
    const titleFilter = filterContent(chapterTitle.trim());
    const contentFilterRes = filterContent(content);
    if (!titleFilter.isClean || !contentFilterRes.isClean) {
      const allFlagged = [...titleFilter.flaggedWords, ...contentFilterRes.flaggedWords];
      showToast(`检测到不当粗口或敏感词【${allFlagged.slice(0, 3).join('、')}】，已自动脱敏净化入卷！`, 'warning');
    }
    const cleanTitle = titleFilter.cleanText;
    const cleanContent = contentFilterRes.cleanText;

    setSaving(true);
    try {
      if (selectedChapter) {
        // Record current into version history before overwriting
        setVersionHistory(prev => [
          { timestamp: Date.now(), content: selectedChapter.content, wordCount: selectedChapter.content.length },
          ...prev.slice(0, 8),
        ]);

        await updateChapter(selectedBook.id, selectedChapter.id, {
          title: cleanTitle,
          volumeTitle: '',
          content: cleanContent,
          wordCount: cleanContent.length,
          publishStatus,
        });
      } else {
        // Create new chapter
        const newId = await createChapter(selectedBook.id, {
          chapterIndex: chapters.length + 1,
          volumeTitle: '',
          title: cleanTitle,
          content: cleanContent,
          wordCount: cleanContent.length,
          publishStatus,
        });
        setSelectedChapter({
          id: newId,
          bookId: selectedBook.id,
          volumeTitle: '',
          chapterIndex: chapters.length + 1,
          title: cleanTitle,
          content: cleanContent,
          wordCount: cleanContent.length,
          publishStatus,
        });
      }
      const chs = await fetchChapters(selectedBook.id);
      setChapters(chs);
      setLastSavedTime(new Date().toLocaleTimeString());
      showToast('章节已成功落笔保存至云端典籍！', 'success');
    } catch (err: any) {
      showToast('保存失败：' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRollbackVersion = (ver: { content: string }) => {
    setContent(ver.content);
    setShowHistoryModal(false);
    showToast('已成功回滚至该历史版本内容！', 'success');
  };

  // Data Export as .txt (Cross-platform: Capacitor Native Filesystem+Share, Desktop File Picker, Web Blob fallback)
  const handleExportTxt = async (type: 'chapter' | 'book') => {
    if (!selectedBook) {
      showToast('请先选择要导出的作品', 'info');
      return;
    }

    let textData = '';
    let rawFilename = '';

    if (type === 'chapter') {
      const chTitle = selectedChapter?.title || chapterTitle || '未命名章节';
      if (!content.trim() && !selectedChapter) {
        showToast('当前章节暂无可导出的正文内容', 'warning');
        return;
      }
      textData = `${selectedBook.title}\n${chTitle}\n\n${content}`;
      rawFilename = `${selectedBook.title}_${chTitle}.txt`;
    } else {
      if (chapters.length === 0 && !content.trim()) {
        showToast('当前作品暂无章节可导出', 'warning');
        return;
      }
      textData = `《${selectedBook.title}》\n作者：${selectedBook.authorName}\n标签：${(selectedBook.tags || []).join('、')}\n\n简介：\n${selectedBook.synopsis}\n\n`;
      chapters.forEach(ch => {
        textData += `\n\n====================\n${ch.title}\n====================\n\n${ch.content}\n`;
      });
      rawFilename = `《${selectedBook.title}》全书典籍.txt`;
    }

    const filename = rawFilename.replace(/[\\/:*?"<>|]/g, '_');

    // 1. Capacitor Native (Android / iOS): Write UTF-8 .txt into native storage and invoke system Share/Save sheet
    if (Capacitor.isNativePlatform()) {
      try {
        const writeRes = await Filesystem.writeFile({
          path: filename,
          data: textData,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        });

        try {
          await Filesystem.writeFile({
            path: `moxiangge_exports/${filename}`,
            data: textData,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
            recursive: true,
          });
        } catch {
          // App sandbox mirror backup is optional
        }

        try {
          await Share.share({
            title: filename,
            files: [writeRes.uri],
            dialogTitle: '导出或保存文稿 (.txt)',
          });
          showToast(`已备好《${filename}》，请在系统面板中选择保存位置或分享应用`, 'success');
        } catch (shareErr: unknown) {
          const shareMsg = String((shareErr as { message?: string })?.message || '').toLowerCase();
          if (shareMsg.includes('cancel') || shareMsg.includes('dismiss')) {
            showToast(`已取消分享，文稿副本已暂存应用目录：${filename}`, 'info');
          } else {
            showToast(`文稿已写入设备缓存：${filename}`, 'success');
          }
        }
      } catch (nativeErr: unknown) {
        console.error('Native txt export error:', nativeErr);
        showToast(
          `移动端导出失败：${(nativeErr as { message?: string })?.message || '文件系统权限异常'}`,
          'error'
        );
      }
      return;
    }

    // 2. Desktop / Chromium browsers supporting File System Access API (Save As dialog)
    const winWithPicker = window as unknown as {
      showSaveFilePicker?: (opts: {
        suggestedName: string;
        types: { description: string; accept: Record<string, string[]> }[];
      }) => Promise<{
        createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
      }>;
    };
    const blob = new Blob([textData], { type: 'text/plain;charset=utf-8' });

    if (typeof winWithPicker.showSaveFilePicker === 'function') {
      try {
        const handle = await winWithPicker.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: '纯文本书稿 (.txt)', accept: { 'text/plain': ['.txt'] } }],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        showToast(`已成功保存至本地文件：${filename}`, 'success');
        return;
      } catch (pickerErr: unknown) {
        if ((pickerErr as { name?: string })?.name === 'AbortError') {
          showToast('已取消保存', 'info');
          return;
        }
        // Fall through to Blob anchor download on unsupported/blocked picker contexts
      }
    }

    // 3. Universal Web / PWA / Desktop WebView Blob download fallback (delayed revoke prevents WebKit abort)
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`已导出《${filename}》`, 'success');
    } catch (dlErr: unknown) {
      showToast(`导出失败：${(dlErr as { message?: string })?.message || '请稍后重试'}`, 'error');
    }
  };

  // Handle Author Application (for non-authors)
  const handleApplyAuthor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isCloudAuthenticated) {
      setAppFeedback('本地体验模式暂不可递交作者入驻申请，请使用 Google 官方账号登录后提交。');
      return;
    }
    setSubmittingApp(true);
    setAppFeedback(null);
    try {
      await submitAuthorApplication({
        userId: user.uid,
        userName: userProfile?.displayName || user.displayName || '文雅客',
        userEmail: user.email || '',
        penName: penName.trim(),
        sampleWork: sampleWork.trim(),
        motivation: motivation.trim(),
      });
      await refreshProfile();
      setAppFeedback('申请已递交掌印司！最高管理员 zhoyilee@gmail.com 将在后台审核。');
    } catch (err: any) {
      setAppFeedback('递交失败：' + err.message);
    } finally {
      setSubmittingApp(false);
    }
  };

  // Auto-Format Chinese Text
  const handleAutoFormat = () => {
    if (!content.trim()) {
      showToast('当前草稿无内容可规整', 'info');
      return;
    }
    const formatted = content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => '\u3000\u3000' + line.replace(/^[ \t\u3000]+/, ''))
      .join('\n\n')
      .replace(/"([^"]*)"/g, '“$1”')
      .replace(/'([^']*)'/g, '‘$1’')
      .replace(/\.{3,}/g, '……');
    setContent(formatted);
    showToast('已完成古风智能排版与首行全角缩进！', 'success');
  };

  // Preview Chapter in Immersive Reader
  const handlePreviewInReader = () => {
    if (!selectedBook) {
      showToast('请先选择要预览的作品', 'info');
      return;
    }
    const previewChapter: Chapter = selectedChapter || {
      id: 'preview_' + Date.now(),
      bookId: selectedBook.id,
      volumeTitle: '',
      chapterIndex: chapters.length + 1,
      title: chapterTitle || '未命名初稿',
      content: content || '（暂无正文内容）',
      wordCount: content.length,
      publishStatus,
    };
    openReader(selectedBook, previewChapter);
  };

  // Open Edit Book Modal
  const handleOpenEditBookModal = () => {
    if (!selectedBook) return;
    setEditBookTitle(selectedBook.title);
    setEditBookSynopsis(selectedBook.synopsis);
    setEditBookStatus(selectedBook.status);
    setEditBookCover(selectedBook.coverUrl || DEFAULT_BOOK_COVER);
    setEditBookTags(selectedBook.tags || []);
    setEditCustomTagInput('');
    setShowEditBookModal(true);
  };

  // Save Edited Book
  const handleSaveEditBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook || !editBookTitle.trim() || editingBook) return;

    // 1. Image moderation (NSFW check on cover)
    if (editBookCover && editBookCover !== DEFAULT_BOOK_COVER && editBookCover.startsWith('data:image')) {
      const safety = await inspectImageSafety(editBookCover);
      if (!safety.isSafe) {
        showToast(safety.reason || '画卷涉嫌不雅违规，未予通过，请更换封面！', 'error');
        return;
      }
      if (safety.skipped && safety.notice) {
        showToast(safety.notice, 'warning');
      }
    }

    // 2. Content moderation
    const titleRes = filterContent(editBookTitle.trim());
    const synopsisRes = filterContent(editBookSynopsis.trim());
    if (!titleRes.isClean || !synopsisRes.isClean) {
      showToast('书名或简介含有不当词汇，已自动脱敏净化！', 'warning');
    }

    const resolvedCategory = editBookTags.length > 0 ? editBookTags[0] : (selectedBook.category || '原创小说');

    setEditingBook(true);
    try {
      await updateBook(selectedBook.id, {
        title: titleRes.cleanText,
        category: resolvedCategory,
        synopsis: synopsisRes.cleanText,
        coverUrl: editBookCover || DEFAULT_BOOK_COVER,
        status: editBookStatus,
        tags: editBookTags,
      });
      setShowEditBookModal(false);
      showToast('作品信息已成功修卷更迭！', 'success');
      setSelectedBook((prev) =>
        prev
          ? {
              ...prev,
              title: editBookTitle.trim(),
              category: resolvedCategory,
              synopsis: editBookSynopsis.trim(),
              coverUrl: editBookCover || DEFAULT_BOOK_COVER,
              status: editBookStatus,
              tags: editBookTags,
            }
          : null
      );
      await loadAuthorWorks();
    } catch (err: any) {
      showToast('修卷更迭失败：' + err.message, 'error');
    } finally {
      setEditingBook(false);
    }
  };

  // Delete Book Action
  const handleDeleteBook = async () => {
    if (!selectedBook || deletingBook) return;
    setDeletingBook(true);
    try {
      await deleteBook(selectedBook.id);
      showToast(`已删除作品《${selectedBook.title}》`, 'info');
      setShowDeleteBookConfirm(false);
      setSelectedBook(null);
      setSelectedChapter(null);
      await loadAuthorWorks();
    } catch (e: any) {
      showToast('删除作品失败：' + e.message, 'error');
    } finally {
      setDeletingBook(false);
    }
  };

  // Delete Chapter Action
  const handleDeleteChapter = async () => {
    if (!selectedBook || !selectedChapter || deletingChapter) return;
    setDeletingChapter(true);
    try {
      await deleteChapter(selectedBook.id, selectedChapter.id);
      showToast(`已废弃章节「${selectedChapter.title}」`, 'info');
      setShowDeleteChapterConfirm(false);
      setSelectedChapter(null);
      setChapterTitle('');
      setContent('');
      const chs = await fetchChapters(selectedBook.id);
      setChapters(chs);
      if (chs.length > 0) {
        loadChapterIntoEditor(chs[0]);
      }
    } catch (e: any) {
      showToast('废弃章节失败：' + e.message, 'error');
    } finally {
      setDeletingChapter(false);
    }
  };

  // Create Book
  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || creatingBook) return;
    if (!isCloudAuthenticated) {
      showToast('本地预览模式不可向云端开卷建书，请使用 Google 官方账号登录后创建作品。', 'warning');
      return;
    }

    // 1. Image moderation (NSFW check on cover)
    if (newBookCover && newBookCover !== DEFAULT_BOOK_COVER && newBookCover.startsWith('data:image')) {
      const safety = await inspectImageSafety(newBookCover);
      if (!safety.isSafe) {
        showToast(safety.reason || '画卷涉嫌不雅违规，未予通过，请更换封面！', 'error');
        return;
      }
      if (safety.skipped && safety.notice) {
        showToast(safety.notice, 'warning');
      }
    }

    // 2. Content moderation
    const titleRes = filterContent(newBookTitle.trim());
    const synopsisRes = filterContent(newBookSynopsis.trim());
    if (!titleRes.isClean || !synopsisRes.isClean) {
      showToast('书名或简介含有不当词汇，已自动脱敏净化！', 'warning');
    }

    const resolvedCategory = newBookTags.length > 0 ? newBookTags[0] : '原创小说';

    setCreatingBook(true);
    try {
      await createBook({
        title: titleRes.cleanText,
        authorId: user.uid,
        authorName: userProfile?.displayName || user.displayName || '文人墨客',
        coverUrl: newBookCover,
        synopsis: synopsisRes.cleanText,
        category: resolvedCategory,
        status: 'ongoing',
        totalWords: 0,
        chapterCount: 0,
        rewardDiamonds: 0,
        viewsCount: 1,
        tags: newBookTags,
      });
      setShowCreateBookModal(false);
      setNewBookTitle('');
      setNewBookSynopsis('');
      setNewBookCover(DEFAULT_BOOK_COVER);
      setNewBookTags([]);
      await loadAuthorWorks();
      showToast('新著开卷成功！', 'success');
    } catch (e: any) {
      showToast('开卷失败：' + e.message, 'error');
    } finally {
      setCreatingBook(false);
    }
  };

  // If user is not yet an author
  if (!isAuthor) {
    const status = userProfile?.authorApplicationStatus || 'none';
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] mx-auto flex items-center justify-center border border-[#9B2C2C]/30 shadow-sm">
            <Feather className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-bold font-serif tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
            墨香翰林院 · 著作者入驻
          </h1>
          <p className="text-xs sm:text-sm text-[#6B655C] dark:text-[#9BA2AA] max-w-lg mx-auto">
            笔染千重雪，文惊十万仙。入驻翰林学士，享专属分卷编辑器、0 抽成读者打赏倾囊收益及文墨私信合作。
          </p>
        </div>

        {status === 'pending' ? (
          <div className="p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#D4AF37] text-center space-y-4 shadow-md">
            <Clock className="w-12 h-12 text-[#D4AF37] mx-auto animate-spin" />
            <h3 className="text-lg font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
              资质审核呈批中
            </h3>
            <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] max-w-md mx-auto leading-relaxed">
              您的文人入驻申请已递呈最高掌印司（zhoyilee@gmail.com）。审核通过后，全站创作权限将自动为您解封！
            </p>
          </div>
        ) : (
          <div className="p-6 sm:p-8 rounded-2xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] shadow-md">
            <form onSubmit={handleApplyAuthor} className="space-y-5">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  著作家笔名 / 雅号：
                </label>
                <input
                  type="text"
                  required
                  placeholder="如：青莲散人、折扇居士..."
                  value={penName}
                  onChange={(e) => setPenName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  创作初衷与门类构想：
                </label>
                <input
                  type="text"
                  required
                  placeholder="如：专注宏大修真神魔谱系与江南权谋..."
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  原创作品样章试读 (300字以上)：
                </label>
                <textarea
                  rows={6}
                  required
                  minLength={100}
                  placeholder="请输入您的精彩章节片段或开头试读..."
                  value={sampleWork}
                  onChange={(e) => setSampleWork(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] leading-relaxed"
                />
              </div>

              {appFeedback && (
                <div className="p-3 rounded bg-blue-50 dark:bg-blue-950/40 border border-blue-300 text-xs text-blue-700 dark:text-blue-300">
                  {appFeedback}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingApp}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-[#9B2C2C] to-[#B83A3A] hover:brightness-110 text-white font-serif text-sm tracking-widest shadow-md transition-all cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-60"
              >
                {submittingApp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span>呈送卷宗中，请稍候...</span>
                  </>
                ) : (
                  <span>提交入驻申请 · 待掌印司审核</span>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Author Studio Dashboard
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Banner & Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E2DDD0] dark:border-[#2E343B]">
        <div>
          <div className="flex items-center space-x-2">
            <Feather className="w-6 h-6 text-[#9B2C2C] dark:text-[#E05D5D]" />
            <h1 className="text-2xl font-bold font-serif tracking-wider text-[#2C2C2C] dark:text-[#E2DFD8]">
              墨香翰林院 · 著笔轩
            </h1>
          </div>
          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 font-serif">
            5秒静默防丢 · 云端版本回滚 · 平台 0 抽成灵石收益
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('editor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-serif transition-colors cursor-pointer ${
              activeTab === 'editor'
                ? 'bg-[#9B2C2C] text-white shadow-xs'
                : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA]'
            }`}
          >
            著书编辑室
          </button>
          <button
            onClick={() => setActiveTab('cooperation')}
            className={`px-3 py-1.5 rounded-lg text-xs font-serif transition-colors cursor-pointer flex items-center space-x-1 ${
              activeTab === 'cooperation'
                ? 'bg-[#9B2C2C] text-white shadow-xs'
                : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA]'
            }`}
          >
            <span>读者合作信笺</span>
            {coopRequests.length > 0 && (
              <span className="text-[10px] bg-white text-[#9B2C2C] px-1 rounded-full">
                {coopRequests.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('earnings')}
            className={`px-3 py-1.5 rounded-lg text-xs font-serif transition-colors cursor-pointer ${
              activeTab === 'earnings'
                ? 'bg-[#9B2C2C] text-white shadow-xs'
                : 'bg-[#F2EFE5] dark:bg-[#1D2126] text-[#6B655C] dark:text-[#9BA2AA]'
            }`}
          >
            灵石流水明细
          </button>
        </div>
      </div>

      {activeTab === 'editor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Column: Book & Chapter List */}
          <div className="lg:col-span-1 space-y-4">
            {/* Book Selector */}
            <div className="p-4 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold font-serif">当前卷著：</span>
                <button
                  onClick={() => setShowCreateBookModal(true)}
                  className="text-[11px] text-[#9B2C2C] dark:text-[#E05D5D] hover:underline flex items-center space-x-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>开新著</span>
                </button>
              </div>

              <select
                value={selectedBook?.id || ''}
                onChange={(e) => {
                  const b = authorBooks.find((item) => item.id === e.target.value) ||
                    cooperatedWorks.map((cw) => cw.book).find((item) => item.id === e.target.value);
                  if (b) setSelectedBook(b);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif focus:outline-none focus:border-[#9B2C2C]"
              >
                {authorBooks.length > 0 && (
                  <optgroup label="—— 吾之原创著述 ——">
                    {authorBooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        《{b.title}》 ({b.category})
                      </option>
                    ))}
                  </optgroup>
                )}

                {cooperatedWorks.length > 0 && (
                  <optgroup label="—— 🤝 文友盟约 · 协编书目 ——">
                    {cooperatedWorks.map(({ book: b }) => (
                      <option key={b.id} value={b.id}>
                        《{b.title}》· 著：{b.authorName} (协编)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              {/* Status & Tag chips of selected book */}
              {selectedBook && (
                <div className="space-y-2 pt-1 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B655C] dark:text-[#9BA2AA] font-serif">作品状态：</span>
                    <span className="px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif font-bold">
                      {selectedBook.status === 'ongoing' ? '连载中' : '全本完结'}
                    </span>
                  </div>

                  {selectedBook.tags && selectedBook.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {selectedBook.tags.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] font-serif"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Actions for current book */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      onClick={handleOpenEditBookModal}
                      className="py-1 px-2 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center space-x-1 cursor-pointer font-serif"
                    >
                      <Edit3 className="w-3 h-3 text-[#9B2C2C]" />
                      <span>修卷编辑</span>
                    </button>
                    <button
                      onClick={() => setShowDeleteBookConfirm(true)}
                      className="py-1 px-2 rounded border border-red-200 dark:border-red-900/50 text-[11px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center justify-center space-x-1 cursor-pointer font-serif"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>废弃删卷</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Book export actions */}
              <button
                onClick={() => handleExportTxt('book')}
                className="w-full py-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center justify-center space-x-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>一键导出整书 (.txt)</span>
              </button>
            </div>

            {/* Chapters List */}
            <div className="p-4 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold font-serif">全部章节 ({chapters.length})</span>
                <button
                  onClick={() => {
                    setSelectedChapter(null);
                    setChapterTitle(`第 ${chapters.length + 1} 章 `);
                    setContent('');
                  }}
                  className="text-[11px] text-[#9B2C2C] dark:text-[#E05D5D] flex items-center space-x-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>新建章节</span>
                </button>
              </div>

              <div className="max-h-96 overflow-y-auto space-y-1">
                {chapters.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => loadChapterIntoEditor(ch)}
                    className={`w-full text-left px-2.5 py-2 rounded text-xs transition-colors flex items-center justify-between cursor-pointer ${
                      selectedChapter?.id === ch.id
                        ? 'bg-[#9B2C2C] text-white font-bold'
                        : 'hover:bg-black/5 dark:hover:bg-white/5 text-[#2C2C2C] dark:text-[#E2DFD8]'
                    }`}
                  >
                    <span className="truncate">{ch.title}</span>
                    <span className="text-[10px] opacity-75">{ch.wordCount}字</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Rich Markdown Editor */}
          <div className="lg:col-span-3 space-y-4">
            <div className="p-6 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-4 shadow-sm">
              {/* Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-1 text-xs rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif font-bold">
                    第 {selectedChapter ? selectedChapter.chapterIndex : chapters.length + 1} 章
                  </span>
                  <select
                    value={publishStatus}
                    onChange={(e) => setPublishStatus(e.target.value as any)}
                    className="px-2 py-1 text-xs rounded bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] font-serif"
                  >
                    <option value="published">即刻发表</option>
                    <option value="draft">草稿箱</option>
                    <option value="scheduled">定时发布</option>
                  </select>
                </div>

                <div className="flex items-center space-x-1.5 flex-wrap">
                  {lastSavedTime && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center space-x-1 mr-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>已静默存盘 {lastSavedTime}</span>
                    </span>
                  )}

                  {/* Auto-Format */}
                  <button
                    onClick={handleAutoFormat}
                    className="px-2.5 py-1 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer flex items-center space-x-1 font-serif"
                    title="一键古风智能排版 (全角缩进与中文标点)"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>智能排版</span>
                  </button>

                  {/* Preview in Reader */}
                  <button
                    onClick={handlePreviewInReader}
                    className="px-2.5 py-1 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#2C2C2C] dark:text-[#E2DFD8] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer flex items-center space-x-1 font-serif"
                    title="立即在沉浸阅读器中开卷预览"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#9B2C2C]" />
                    <span>预览品卷</span>
                  </button>

                  {/* Zen Mode */}
                  <button
                    onClick={() => setZenMode(true)}
                    className="p-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    title="开启全屏闭关禅境码字"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>

                  {/* Version Rollback Button */}
                  <button
                    onClick={() => setShowHistoryModal(true)}
                    className="p-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    title="云端版本历史与回滚"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  {/* Export Single Chapter */}
                  <button
                    onClick={() => handleExportTxt('chapter')}
                    className="p-1.5 rounded border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    title="导出本章为 .txt"
                  >
                    <Download className="w-4 h-4" />
                  </button>

                  {/* Delete Chapter Button */}
                  {selectedChapter && (
                    <button
                      onClick={() => setShowDeleteChapterConfirm(true)}
                      className="p-1.5 rounded border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 cursor-pointer"
                      title="废弃此章节"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    onClick={handleSaveChapter}
                    disabled={saving}
                    className="px-4 py-1.5 rounded bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-xs flex items-center space-x-1.5 cursor-pointer ml-1 disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                        <span>存墨入典中...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>落笔存盘</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Title input */}
              <input
                type="text"
                placeholder="章节标题（如：第一章 破庙残碑墨气生）"
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                className="w-full px-4 py-2 text-base font-bold font-serif rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] focus:outline-none focus:border-[#9B2C2C]"
              />

              {/* Touch / Selection Floating Assistant Bar (prevents OS long-press menu overlap) */}
              {selectedText.trim().length > 0 && !zenMode && !contextMenuPos && (
                <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-[#F8F5EC] dark:bg-[#141619] border border-[#D4AF37]/60 shadow-sm text-xs font-serif">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold text-[11px]">
                      已选 {selectedText.length} 字
                    </span>
                    <button
                      type="button"
                      onClick={() => triggerQuickAi('polish', '文风润色雕琢')}
                      className="px-2.5 py-1 rounded-lg bg-[#9B2C2C] text-white hover:bg-[#822020] cursor-pointer flex items-center gap-1 text-[11px]"
                    >
                      <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                      <span>润色</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerQuickAi('grammar', '错别字语病纠谬')}
                      className="px-2.5 py-1 rounded-lg border border-[#9B2C2C]/40 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10 cursor-pointer text-[11px]"
                    >
                      纠错
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerQuickAi('expand', '段落意境深化扩写')}
                      className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/50 text-[#7C5A14] dark:text-[#F3E5AB] hover:bg-[#D4AF37]/10 cursor-pointer text-[11px]"
                    >
                      扩写
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyMarkdown('**', '**')}
                      className="px-2 py-1 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-bold text-[11px]"
                      title="加粗 Markdown"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyMarkdown('### ')}
                      className="px-2 py-1 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-[11px]"
                      title="章回小节标头"
                    >
                      H3
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextWithFallback(selectedText);
                        showToast(
                          ok ? '已复制选中文本' : '剪贴板写入受限，请使用系统长按复制',
                          ok ? 'success' : 'warning'
                        );
                      }}
                      className="px-2 py-1 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-[11px]"
                    >
                      拷贝
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenMenuFromSelection}
                      className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 cursor-pointer text-[11px]"
                    >
                      更多功能
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedText('')}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 text-[#6B655C] cursor-pointer"
                    title="收起选区栏"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Editor Content Area */}
              <div className="relative">
                <textarea
                  ref={editorTextareaRef}
                  rows={16}
                  placeholder="在此挥毫泼墨，支持 Markdown 标记与自然段落缩进（选中文字右键或使用上方选区辅助栏开启 AI 润色、纠谬与快捷排版）..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onSelect={(e) => syncEditorSelection(e.currentTarget)}
                  onKeyUp={(e) => syncEditorSelection(e.currentTarget)}
                  onMouseUp={(e) => syncEditorSelection(e.currentTarget)}
                  onTouchEnd={(e) => syncEditorSelection(e.currentTarget)}
                  onContextMenu={handleEditorContextMenu}
                  className="w-full p-4 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-sm text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] leading-relaxed resize-y font-serif"
                />
                <div className="absolute right-3 bottom-3 pointer-events-none text-[11px] opacity-40 font-serif flex items-center gap-1 select-none">
                  <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                  <span>选中文本右键或点选上方悬浮栏，可唤出 AI 润色与排版检阅</span>
                </div>
              </div>

              {/* Word Count Indicator & Daily Target Speedometer */}
              <div className="space-y-2 pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                <div className="flex flex-wrap items-center justify-between text-xs font-serif text-[#6B655C] dark:text-[#9BA2AA] gap-2">
                  <div className="flex items-center space-x-2">
                    <Target className="w-3.5 h-3.5 text-[#9B2C2C]" />
                    <span>本章目标字数：</span>
                    <select
                      value={targetWordCount}
                      onChange={(e) => setTargetWordCount(Number(e.target.value))}
                      className="px-2 py-0.5 rounded bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif"
                    >
                      <option value={2000}>2,000 字（短章）</option>
                      <option value={3000}>3,000 字（适中）</option>
                      <option value={4000}>4,000 字（推荐）</option>
                      <option value={6000}>6,000 字（大章）</option>
                      <option value={10000}>10,000 字（爆更）</option>
                    </select>
                  </div>

                  <div className="flex items-center space-x-3 text-xs">
                    <span>
                      当前字数：<strong className="text-[#2C2C2C] dark:text-[#E2DFD8]">{content.length}</strong> / {targetWordCount} 字
                    </span>
                    <span className="text-[#9B2C2C] dark:text-[#E05D5D] font-bold">
                      ({Math.min(100, Math.round((content.length / targetWordCount) * 100))}%)
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#9B2C2C] to-[#D4AF37] transition-all duration-300"
                    style={{ width: `${Math.min(100, (content.length / targetWordCount) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'cooperation' ? (
        /* Cooperation Requests Tab */
        <div className="p-6 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-4">
          <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
            文人墨客合作请柬
          </h3>
          <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
            读者关注后递交的书札。您可审阅后选择接受、婉拒或一键屏蔽。
          </p>

          {coopRequests.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6B655C] dark:text-[#9BA2AA] font-serif">
              暂无待处理的读者合作请柬
            </div>
          ) : (
            <div className="space-y-3">
              {coopRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold font-serif">
                      来自：{req.readerName}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                      req.status === 'pending'
                        ? 'bg-amber-500/10 text-amber-600 border border-amber-500/30'
                        : req.status === 'accepted'
                        ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/30'
                        : req.status === 'cancelled'
                        ? 'bg-stone-500/10 text-stone-600 border border-stone-500/30'
                        : req.status === 'rejected'
                        ? 'bg-stone-400/10 text-stone-500'
                        : 'bg-red-500/10 text-red-600'
                    }`}>
                      {req.status === 'pending'
                        ? '待回复'
                        : req.status === 'accepted'
                        ? '已结盟 · 协编中'
                        : req.status === 'cancelled'
                        ? '已解除盟约'
                        : req.status === 'rejected'
                        ? '已婉拒'
                        : '已屏蔽'}
                    </span>
                  </div>

                  <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] italic">
                    “{req.message}”
                  </p>

                  {/* If Accepted: Show Assigned Books & Permissions */}
                  {req.status === 'accepted' && (
                    <div className="p-2.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-500/30 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          已授权协同编修作品：
                        </span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                          {req.assignedBookIds?.length || 0} 部书目
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(req.assignedBookTitles && req.assignedBookTitles.length > 0) ? (
                          req.assignedBookTitles.map((t, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200 text-[11px] font-serif border border-emerald-400/30"
                            >
                              《{t}》
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] opacity-70">全权协助撰写</span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 pt-2 border-t border-emerald-500/20">
                        <button
                          type="button"
                          onClick={() => setConfigCoopRequest(req)}
                          className="px-3 py-1 rounded-lg border border-emerald-600 text-emerald-700 dark:text-emerald-300 text-xs font-serif hover:bg-emerald-100/50 cursor-pointer"
                        >
                          调整授权书目
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            showConfirm({
                              title: '解除文友协编盟约',
                              message: `确定要解除与「${req.readerName}」的合作盟约吗？`,
                              confirmText: '确认解除',
                              onConfirm: async () => {
                                await updateCooperationStatus(req.id, 'cancelled', {
                                  recipientId: req.readerId,
                                  authorName: userProfile?.displayName,
                                });
                                showToast(`已解除与「${req.readerName}」的文墨盟约`, 'info');
                                if (selectedBook) {
                                  const list = await fetchCooperationRequestsForAuthor(selectedBook.authorId);
                                  setCoopRequests(list);
                                }
                              },
                            });
                          }}
                          className="px-3 py-1 rounded-lg border border-red-400 text-red-600 dark:text-red-400 text-xs font-serif hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          解除文友合作
                        </button>
                      </div>
                    </div>
                  )}

                  {/* If Pending: Actions */}
                  {req.status === 'pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setConfigCoopRequest(req)}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-serif font-bold shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>纳受合作并指定书目</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await updateCooperationStatus(req.id, 'rejected');
                          showToast('已婉拒此项文友合作邀请', 'info');
                          const list = await fetchCooperationRequestsForAuthor(selectedBook?.authorId || '');
                          setCoopRequests(list);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-black/5 dark:hover:bg-white/5 text-xs font-serif cursor-pointer"
                      >
                        婉言谢绝
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          await updateCooperationStatus(req.id, 'blocked');
                          showToast('已屏蔽该来信者', 'warning');
                          const list = await fetchCooperationRequestsForAuthor(selectedBook?.authorId || '');
                          setCoopRequests(list);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-red-400 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-serif cursor-pointer"
                      >
                        一键拉黑屏蔽
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Earnings Ledger Tab */
        <div className="p-6 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#E2DDD0] dark:border-[#2E343B] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                作者专属灵石收益账单
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA]">
                平台 0 抽成 · 读者投喂钻石 100% 倾囊归入您的文人账户
              </p>
            </div>
            <div className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#7C5A14] dark:text-[#F1C40F]">
              <Gem className="w-5 h-5 text-[#D4AF37]" />
              <div>
                <span className="text-[10px] block opacity-80">当前灵石结余</span>
                <span className="text-base font-bold">{userProfile?.diamonds || 0} 颗</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] space-y-2">
            <p>✦ 所有打赏通过 Firestore 事务实时清算，杜绝假账与并发冲突。</p>
            <p>✦ 本作累计获赏：{selectedBook?.rewardDiamonds || 0} 颗灵石钻石。</p>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/50 rounded-xl shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
              <h3 className="font-bold text-sm font-serif">云端版本快照历史</h3>
              <button onClick={() => setShowHistoryModal(false)} className="cursor-pointer">
                ✕
              </button>
            </div>
            <div className="py-4 space-y-2 max-h-72 overflow-y-auto">
              {versionHistory.length === 0 ? (
                <p className="text-xs text-center py-6 text-[#6B655C]">暂无早期版本快照</p>
              ) : (
                versionHistory.map((ver, idx) => (
                  <div key={idx} className="p-3 rounded border border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between text-xs">
                    <div>
                      <span className="font-serif font-bold">快照 #{idx + 1}</span>
                      <p className="text-[10px] opacity-70">{new Date(ver.timestamp).toLocaleString()} ({ver.wordCount}字)</p>
                    </div>
                    <button
                      onClick={() => handleRollbackVersion(ver)}
                      className="px-2.5 py-1 rounded bg-[#9B2C2C] text-white text-[11px] font-serif cursor-pointer"
                    >
                      一键回滚
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Book Modal */}
      {showCreateBookModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/50 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] mb-4">
              <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                开立新著典籍
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateBookModal(false)}
                className="text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateBook} className="space-y-4">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  作品书名：
                </label>
                <input
                  type="text"
                  required
                  placeholder="如：《醉卧红尘斩仙录》..."
                  value={newBookTitle}
                  onChange={(e) => setNewBookTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              {/* Novel Cover Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                  作品封面画卷：
                </label>
                <div className="flex items-start space-x-4 p-3 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] bg-black/5 dark:bg-white/5">
                  <div className="relative w-20 h-28 rounded-lg overflow-hidden border border-[#E2DDD0] dark:border-[#2E343B] shadow-sm shrink-0 bg-[#E8E4D9] dark:bg-[#15171A]">
                    <img
                      src={newBookCover || DEFAULT_BOOK_COVER}
                      alt="封面预览"
                      className="w-full h-full object-cover"
                    />
                    {uploadingNewCover && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-[10px] text-white font-serif">
                        检验中...
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif leading-relaxed">
                      请上传作品封面图（建议比例 3:4，支持 JPG/PNG/WebP）。系统将自动裁剪压缩并进行画风安全检验。
                    </p>
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1.5">
                      <label className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif hover:bg-[#822020] cursor-pointer shadow-2xs transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingNewCover ? '解析检测中...' : '上传封面图片'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingNewCover}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setUploadingNewCover(true);
                              try {
                                const processed = await processCoverFile(file);
                                if (processed) {
                                  setNewBookCover(processed);
                                  showToast('封面画卷上传并通过安全检验！', 'success');
                                }
                              } finally {
                                setUploadingNewCover(false);
                                e.target.value = '';
                              }
                            }
                          }}
                        />
                      </label>
                      {newBookCover !== DEFAULT_BOOK_COVER && (
                        <button
                          type="button"
                          onClick={() => setNewBookCover(DEFAULT_BOOK_COVER)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-serif"
                        >
                          还原默认封面
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tags Selector & Custom Tag Input */}
              <div className="space-y-2">
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <Tag className="w-3.5 h-3.5 text-[#9B2C2C]" />
                    <span>流派与特色标签 ({newBookTags.length}/8)：</span>
                  </span>
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                    支持自定义标签
                  </span>
                </label>

                {/* Selected Tag Chips */}
                <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-black/5 dark:bg-white/5 min-h-[38px] items-center">
                  {newBookTags.length === 0 ? (
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif">
                      点击下方预设标签或输入自定义标签
                    </span>
                  ) : (
                    newBookTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs bg-[#9B2C2C] text-white font-serif shadow-2xs"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => setNewBookTags((prev) => prev.filter((t) => t !== tag))}
                          className="hover:text-red-200 cursor-pointer text-xs ml-0.5"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Custom Tag Input */}
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="输入自定义标签（如：长生苟道、宗门建设）回车添加..."
                    value={newCustomTagInput}
                    onChange={(e) => setNewCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = newCustomTagInput.trim().replace(/^#/, '');
                        if (val && !newBookTags.includes(val) && newBookTags.length < 8) {
                          setNewBookTags([...newBookTags, val]);
                          setNewCustomTagInput('');
                        }
                      }
                    }}
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = newCustomTagInput.trim().replace(/^#/, '');
                      if (val && !newBookTags.includes(val) && newBookTags.length < 8) {
                        setNewBookTags([...newBookTags, val]);
                        setNewCustomTagInput('');
                      }
                    }}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[#9B2C2C] text-white font-serif shrink-0 cursor-pointer hover:bg-[#822020]"
                  >
                    + 添加标签
                  </button>
                </div>

                {/* Preset Tag Quick Selection */}
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pt-1">
                  {PRESET_TAGS.map((t) => {
                    const isSelected = newBookTags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setNewBookTags((prev) => prev.filter((item) => item !== t));
                          } else if (newBookTags.length < 8) {
                            setNewBookTags((prev) => [...prev, t]);
                          }
                        }}
                        className={`text-[10px] px-2 py-0.5 rounded-full border transition-all cursor-pointer font-serif ${
                          isSelected
                            ? 'bg-[#9B2C2C]/15 border-[#9B2C2C] text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
                            : 'border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:border-[#9B2C2C]/50'
                        }`}
                      >
                        {isSelected ? `✓ #${t}` : `+ #${t}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  作品简介：
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="概括作品故事与主要脉络..."
                  value={newBookSynopsis}
                  onChange={(e) => setNewBookSynopsis(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] resize-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={creatingBook}
                  onClick={() => setShowCreateBookModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-serif disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={creatingBook}
                  className="px-5 py-2 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif hover:bg-[#822020] cursor-pointer shadow-xs flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {creatingBook ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                      <span>开卷凝墨中...</span>
                    </>
                  ) : (
                    <span>确认开卷</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Book Modal */}
      {showEditBookModal && selectedBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-[#9B2C2C]/50 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B] mb-4">
              <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                修卷编辑 · 《{selectedBook.title}》
              </h3>
              <button
                type="button"
                onClick={() => setShowEditBookModal(false)}
                className="text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditBook} className="space-y-4">
              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  作品书名：
                </label>
                <input
                  type="text"
                  required
                  value={editBookTitle}
                  onChange={(e) => setEditBookTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  连载 / 完结状态：
                </label>
                <select
                  value={editBookStatus}
                  onChange={(e) => setEditBookStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] font-serif"
                >
                  <option value="ongoing">连载中 (更新进行时)</option>
                  <option value="completed">全本完结 (已大结局)</option>
                </select>
              </div>

              {/* Edit Book Cover Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                  作品封面画卷：
                </label>
                <div className="flex items-start space-x-4 p-3 rounded-xl border border-[#E2DDD0] dark:border-[#2E343B] bg-black/5 dark:bg-white/5">
                  <div className="relative w-20 h-28 rounded-lg overflow-hidden border border-[#E2DDD0] dark:border-[#2E343B] shadow-sm shrink-0 bg-[#E8E4D9] dark:bg-[#15171A]">
                    <img
                      src={editBookCover || DEFAULT_BOOK_COVER}
                      alt="封面预览"
                      className="w-full h-full object-cover"
                    />
                    {uploadingEditCover && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-[10px] text-white font-serif">
                        检验中...
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif leading-relaxed">
                      上传新画卷替换当前封面。系统将自动裁剪为 3:4 比例并进行画风安全检测。
                    </p>
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1.5">
                      <label className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif hover:bg-[#822020] cursor-pointer shadow-2xs transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingEditCover ? '解析检测中...' : '更换封面图片'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingEditCover}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setUploadingEditCover(true);
                              try {
                                const processed = await processCoverFile(file);
                                if (processed) {
                                  setEditBookCover(processed);
                                  showToast('封面画卷上传并已通过安全检验！', 'success');
                                }
                              } finally {
                                setUploadingEditCover(false);
                                e.target.value = '';
                              }
                            }
                          }}
                        />
                      </label>
                      {editBookCover !== DEFAULT_BOOK_COVER && (
                        <button
                          type="button"
                          onClick={() => setEditBookCover(DEFAULT_BOOK_COVER)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-[11px] text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-serif"
                        >
                          还原默认封面
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tags Selector & Custom Tag Input */}
              <div className="space-y-2">
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <Tag className="w-3.5 h-3.5 text-[#9B2C2C]" />
                    <span>流派与特色标签 ({editBookTags.length}/8)：</span>
                  </span>
                  <span className="text-[10px] text-[#6B655C] dark:text-[#9BA2AA]">
                    支持自定义标签
                  </span>
                </label>

                {/* Selected Tag Chips */}
                <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-black/5 dark:bg-white/5 min-h-[38px] items-center">
                  {editBookTags.length === 0 ? (
                    <span className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif">
                      点击下方预设标签或输入自定义标签
                    </span>
                  ) : (
                    editBookTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs bg-[#9B2C2C] text-white font-serif shadow-2xs"
                      >
                        <span>#{tag}</span>
                        <button
                          type="button"
                          onClick={() => setEditBookTags((prev) => prev.filter((t) => t !== tag))}
                          className="hover:text-red-200 cursor-pointer text-xs ml-0.5"
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Custom Tag Input */}
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="输入自定义标签回车添加..."
                    value={editCustomTagInput}
                    onChange={(e) => setEditCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = editCustomTagInput.trim().replace(/^#/, '');
                        if (val && !editBookTags.includes(val) && editBookTags.length < 8) {
                          setEditBookTags([...editBookTags, val]);
                          setEditCustomTagInput('');
                        }
                      }
                    }}
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg bg-[#F8F5EC] dark:bg-[#141619] border border-[#E2DDD0] dark:border-[#2E343B] text-[#2C2C2C] dark:text-[#E2DFD8]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = editCustomTagInput.trim().replace(/^#/, '');
                      if (val && !editBookTags.includes(val) && editBookTags.length < 8) {
                        setEditBookTags([...editBookTags, val]);
                        setEditCustomTagInput('');
                      }
                    }}
                    className="px-3 py-1.5 text-xs rounded-lg bg-[#9B2C2C] text-white font-serif shrink-0 cursor-pointer hover:bg-[#822020]"
                  >
                    + 添加
                  </button>
                </div>

                {/* Preset Tag Quick Selection */}
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pt-1">
                  {PRESET_TAGS.map((t) => {
                    const isSelected = editBookTags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setEditBookTags((prev) => prev.filter((item) => item !== t));
                          } else if (editBookTags.length < 8) {
                            setEditBookTags((prev) => [...prev, t]);
                          }
                        }}
                        className={`text-[10px] px-2 py-0.5 rounded-full border transition-all cursor-pointer font-serif ${
                          isSelected
                            ? 'bg-[#9B2C2C]/15 border-[#9B2C2C] text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
                            : 'border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C] dark:text-[#9BA2AA] hover:border-[#9B2C2C]/50'
                        }`}
                      >
                        {isSelected ? `✓ #${t}` : `+ #${t}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-serif text-[#2C2C2C] dark:text-[#E2DFD8] mb-1">
                  作品简介：
                </label>
                <textarea
                  rows={3}
                  required
                  value={editBookSynopsis}
                  onChange={(e) => setEditBookSynopsis(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs bg-[#F8F5EC] dark:bg-[#141619] text-[#2C2C2C] dark:text-[#E2DFD8] focus:outline-none focus:border-[#9B2C2C] resize-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={editingBook}
                  onClick={() => setShowEditBookModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-serif disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={editingBook}
                  className="px-5 py-2 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif hover:bg-[#822020] cursor-pointer shadow-xs flex items-center space-x-1.5 disabled:opacity-60"
                >
                  {editingBook ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                      <span>修卷更新中...</span>
                    </>
                  ) : (
                    <span>保存修卷</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Book Confirm Modal */}
      {showDeleteBookConfirm && selectedBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-red-500/50 rounded-2xl shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                废弃删卷确认
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 leading-relaxed">
                确认要废弃并彻底删除作品《<strong>{selectedBook.title}</strong>》吗？此操作将同时清除其所有章节与草稿，不可撤销！
              </p>
            </div>
            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                disabled={deletingBook}
                onClick={() => setShowDeleteBookConfirm(false)}
                className="px-4 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif cursor-pointer disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deletingBook}
                onClick={handleDeleteBook}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-serif cursor-pointer shadow-xs flex items-center space-x-1.5 disabled:opacity-60"
              >
                {deletingBook ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正在删除...</span>
                  </>
                ) : (
                  <span>确认彻底删除</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Chapter Confirm Modal */}
      {showDeleteChapterConfirm && selectedChapter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[#F8F5EC] dark:bg-[#1D2126] border-2 border-red-500/50 rounded-2xl shadow-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8]">
                废弃章节确认
              </h3>
              <p className="text-xs text-[#6B655C] dark:text-[#9BA2AA] mt-1 leading-relaxed">
                确认要删除章节「<strong>{selectedChapter.title}</strong>」吗？已落盘的草稿将被移除。
              </p>
            </div>
            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                disabled={deletingChapter}
                onClick={() => setShowDeleteChapterConfirm(false)}
                className="px-4 py-2 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif cursor-pointer disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                disabled={deletingChapter}
                onClick={handleDeleteChapter}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-serif cursor-pointer shadow-xs flex items-center space-x-1.5 disabled:opacity-60"
              >
                {deletingChapter ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正在废弃...</span>
                  </>
                ) : (
                  <span>确认删除此章</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zen Mode / 闭关禅境全屏沉浸码字 */}
      {zenMode && (
        <div className="fixed inset-0 z-50 bg-[#F8F5EC] dark:bg-[#141619] pt-[max(1rem,env(safe-area-inset-top,0px))] sm:pt-[max(2.5rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-10 flex flex-col justify-between overflow-hidden">
          {/* Zen Top Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E2DDD0] dark:border-[#2E343B]">
            <div className="flex items-center space-x-3">
              <span className="text-xs px-2.5 py-1 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-serif font-bold">
                闭关禅境模式
              </span>
              <h3 className="text-sm font-bold font-serif text-[#2C2C2C] dark:text-[#E2DFD8] truncate max-w-xs sm:max-w-md">
                《{selectedBook?.title || '未命名著述'}》 · {chapterTitle || '未命名章节'}
              </h3>
            </div>

            <div className="flex items-center space-x-3">
              <div className="hidden sm:flex items-center space-x-2 text-xs font-serif text-[#6B655C] dark:text-[#9BA2AA]">
                <Target className="w-3.5 h-3.5 text-[#9B2C2C]" />
                <span>
                  {content.length} / {targetWordCount} 字 ({Math.min(100, Math.round((content.length / targetWordCount) * 100))}%)
                </span>
              </div>

              <button
                onClick={handleAutoFormat}
                className="px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif flex items-center space-x-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="hidden sm:inline">智能排版</span>
              </button>

              <button
                onClick={handleSaveChapter}
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif flex items-center space-x-1 cursor-pointer hover:bg-[#822020] shadow-xs disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                    <span>存墨中...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>落笔存盘</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setZenMode(false)}
                className="px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs font-serif flex items-center space-x-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 text-[#6B655C] dark:text-[#9BA2AA]"
                title="退出闭关"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>出关</span>
              </button>
            </div>
          </div>

          {/* Zen Touch / Selection Floating Assistant Bar */}
          {selectedText.trim().length > 0 && !contextMenuPos && (
            <div className="max-w-4xl mx-auto w-full mt-2 flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-[#F2EFE5] dark:bg-[#1D2126] border border-[#D4AF37]/60 shadow-sm text-xs font-serif">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold text-[11px]">
                  已选 {selectedText.length} 字
                </span>
                <button
                  type="button"
                  onClick={() => triggerQuickAi('polish', '文风润色雕琢')}
                  className="px-2.5 py-1 rounded-lg bg-[#9B2C2C] text-white hover:bg-[#822020] cursor-pointer flex items-center gap-1 text-[11px]"
                >
                  <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                  <span>润色</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerQuickAi('grammar', '错别字语病纠谬')}
                  className="px-2.5 py-1 rounded-lg border border-[#9B2C2C]/40 text-[#9B2C2C] dark:text-[#E05D5D] hover:bg-[#9B2C2C]/10 cursor-pointer text-[11px]"
                >
                  纠错
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyMarkdown('**', '**')}
                  className="px-2 py-1 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer font-bold text-[11px]"
                >
                  B
                </button>
                <button
                  type="button"
                  onClick={handleOpenMenuFromSelection}
                  className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 cursor-pointer text-[11px]"
                >
                  更多功能
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedText('')}
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5 text-[#6B655C] cursor-pointer"
                title="收起选区栏"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Zen Content Textarea */}
          <div className="flex-1 py-4 flex flex-col">
            <textarea
              ref={zenTextareaRef}
              autoFocus
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onSelect={(e) => syncEditorSelection(e.currentTarget)}
              onKeyUp={(e) => syncEditorSelection(e.currentTarget)}
              onMouseUp={(e) => syncEditorSelection(e.currentTarget)}
              onTouchEnd={(e) => syncEditorSelection(e.currentTarget)}
              onContextMenu={handleEditorContextMenu}
              placeholder="心若止水，笔墨纵横。沉浸挥毫，在此静心码字（选中文字右键或使用上方选区辅助栏开启 AI 润色、纠谬与快捷排版）..."
              className="w-full flex-1 p-6 sm:p-10 bg-transparent text-sm sm:text-base text-[#2C2C2C] dark:text-[#E2DFD8] leading-loose focus:outline-none resize-none font-serif max-w-4xl mx-auto"
            />
          </div>

          {/* Zen Bottom Bar */}
          <div className="pt-2 border-t border-[#E2DDD0] dark:border-[#2E343B] flex items-center justify-between text-[11px] text-[#6B655C] dark:text-[#9BA2AA] font-serif">
            <span>
              {lastSavedTime ? `每5秒静默快照 · 最近存盘 ${lastSavedTime}` : '每5秒静默快照自动归档'}
            </span>
            <span>总字数：{content.length} 字</span>
          </div>
        </div>
      )}

      {/* Right-Click Google Docs-style Author Editor Context Menu */}
      <AuthorEditorContextMenu
        position={contextMenuPos}
        selectedText={selectedText}
        quickAiRequest={quickAiRequest}
        onClose={() => setContextMenuPos(null)}
        onApplyMarkdown={handleApplyMarkdown}
        onReplaceSelectedText={handleReplaceSelectedText}
        onSelectAll={handleSelectAllText}
      />

      {/* Cooperation Books Authorization Configuration Modal */}
      {configCoopRequest && (
        <CooperationConfigModal
          isOpen={Boolean(configCoopRequest)}
          onClose={() => setConfigCoopRequest(null)}
          request={configCoopRequest}
          authorBooks={authorBooks}
          authorName={userProfile?.displayName || '文墨名宿'}
          onUpdated={async () => {
            if (selectedBook) {
              const list = await fetchCooperationRequestsForAuthor(selectedBook.authorId);
              setCoopRequests(list);
            }
          }}
        />
      )}
    </div>
  );
};
