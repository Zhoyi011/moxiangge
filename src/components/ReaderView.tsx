/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useReader, AmbianceType } from '../context/ReaderContext';
import { useTheme, READER_PALETTES, ReaderPalette } from '../context/ThemeContext';
import { useFont } from '../context/FontContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Chapter, fetchChapters, fetchParagraphComments, ReadingNote, fetchUserReadingNotes } from '../services/db';
import { calculateVirtualPages, findPageIndexByOffset, PageSlice } from '../utils/paginationCalculator';
import { saveChapterOffline, isChapterDownloaded } from '../utils/cryptoVault';
import { ParagraphCommentDrawer } from './ParagraphCommentDrawer';
import { RewardModal } from './RewardModal';
import { useLanguage } from '../context/LanguageContext';
import { useSync } from '../context/SyncContext';
import { attachKeyboardTheftPrevention } from '../services/copyrightProtection';
import {
  setNativeVolumeKeyCapture,
  addNativeVolumeKeyListener,
  isNativeAndroidVolumeKeySupported,
} from '../utils/volumeKeyBridge';
import { MarginAnnotationModal } from './MarginAnnotationModal';
import { ReadingNotesDrawer } from './ReadingNotesDrawer';
import { MarginNoteSticky } from './MarginNoteSticky';
import {
  ArrowLeft,
  Feather,
  ChevronLeft,
  ChevronRight,
  Settings,
  Music,
  Download,
  CheckCircle,
  MessageSquare,
  Heart,
  Type,
  Sun,
  List,
  Volume2,
  X,
  BookOpen,
  ScrollText,
  ZoomIn,
  ZoomOut,
  Sliders,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  Play,
  Square,
  Clock,
  Radio,
  Sparkles,
  Link,
  Layers,
  Cpu,
  Languages,
  ShieldCheck,
} from 'lucide-react';

export const ReaderView: React.FC = () => {
  const {
    activeBook,
    activeChapter,
    charOffset,
    setCharOffset,
    fontSize,
    setFontSize,
    lineHeight,
    setLineHeight,
    readingMode,
    setReadingMode,
    isReaderOpen,
    closeReader,
    isPiP,
    setIsPiP,
    togglePiP,
    isAmbiancePlaying,
    toggleAmbiance,
    ambianceType,
    setAmbianceType,
    customAudioUrl,
    loadAndPlayCustomAudio,
    ambianceNotice,
    isAmbianceFallback,
    isAutoFlip,
    setIsAutoFlip,
    autoFlipSeconds,
    setAutoFlipSeconds,
    enableVolumeKeys,
    setEnableVolumeKeys,
  } = useReader();

  const { readerPalette, setReaderPalette, brightness, setBrightness } = useTheme();
  const { currentFont, setFont, availableFonts } = useFont();
  const { user, isCloudAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { t, scriptMode, toggleScriptMode } = useLanguage();

  // Active Anti-Theft and DevTools Prevention
  useEffect(() => {
    if (isReaderOpen) {
      const cleanup = attachKeyboardTheftPrevention((key) => {
        showToast(`【墨香阁防盗监察】已拦截快捷键 ${key}，正版文墨严禁抓取！`, 'warning');
      });
      return cleanup;
    }
  }, [isReaderOpen, showToast]);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(activeChapter);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [pages, setPages] = useState<PageSlice[]>([]);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState<boolean>(false);
  const [showChapterCatalog, setShowChapterCatalog] = useState<boolean>(false);
  const [showRewardModal, setShowRewardModal] = useState<boolean>(false);
  const [showConsoleDrawer, setShowConsoleDrawer] = useState<boolean>(false);

  // Paragraph comments drawer state
  const [selectedParagraph, setSelectedParagraph] = useState<{ index: number; snippet: string } | null>(null);
  const [chapterCommentsCount, setChapterCommentsCount] = useState<Record<number, number>>({});

  // Ancient Eyebrow Commentary (古籍眉批) & Periodic Progress Sync
  const { syncReadingProgress } = useSync();
  const [readingNotes, setReadingNotes] = useState<ReadingNote[]>([]);
  const [showAnnotationModal, setShowAnnotationModal] = useState<boolean>(false);
  const [showNotesDrawer, setShowNotesDrawer] = useState<boolean>(false);
  const [annotatingParagraph, setAnnotatingParagraph] = useState<{ index: number; snippet: string } | null>(null);

  const loadNotes = useCallback(async () => {
    if (user && isCloudAuthenticated && activeBook) {
      try {
        const list = await fetchUserReadingNotes(user.uid, activeBook.id);
        setReadingNotes(list);
      } catch (e) {
        console.warn('Failed to load reading notes:', e);
      }
    } else {
      setReadingNotes([]);
    }
  }, [user, isCloudAuthenticated, activeBook]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Periodic Firestore Reading Progress Sync (Every 20 seconds while reading)
  useEffect(() => {
    if (!isReaderOpen || !user || !activeBook || !currentChapter) return;

    const interval = setInterval(() => {
      const percentage = Math.min(
        100,
        Math.round((charOffset / Math.max(1, currentChapter.content.length)) * 100)
      );

      syncReadingProgress({
        userId: user.uid,
        bookId: activeBook.id,
        bookTitle: activeBook.title,
        coverUrl: activeBook.coverUrl,
        authorName: activeBook.authorName,
        chapterIndex: currentChapter.chapterIndex,
        chapterTitle: currentChapter.title,
        charOffset,
        percentage,
      });
    }, 20000);

    return () => clearInterval(interval);
  }, [isReaderOpen, user, activeBook, currentChapter, charOffset, syncReadingProgress]);

  // Map notes by paragraph index for the active chapter
  const notesByParagraph = useMemo(() => {
    const map: Record<number, ReadingNote[]> = {};
    if (!currentChapter) return map;
    readingNotes.forEach((n) => {
      if (n.chapterIndex === currentChapter.chapterIndex) {
        if (!map[n.paragraphIndex]) {
          map[n.paragraphIndex] = [];
        }
        map[n.paragraphIndex].push(n);
      }
    });
    return map;
  }, [readingNotes, currentChapter]);

  // Offline status
  const [isDownloaded, setIsDownloaded] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const isMobile = dimensions.width < 768;

  // Touch & Swipe gesture tracking for mobile/touch screen sliding
  const touchStartX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const touchStartTime = useRef<number>(0);
  const [swipeHint, setSwipeHint] = useState<'prev' | 'next' | null>(null);

  // Custom audio URL input state
  const [inputCustomUrl, setInputCustomUrl] = useState<string>(customAudioUrl || '');

  // Sync currentChapter with activeChapter
  useEffect(() => {
    if (activeChapter) {
      setCurrentChapter(activeChapter);
    }
  }, [activeChapter]);

  // Fetch full chapter list
  useEffect(() => {
    if (activeBook) {
      fetchChapters(activeBook.id).then((chList) => {
        setChapters(chList);
        if (!currentChapter && chList.length > 0) {
          setCurrentChapter(chList[0]);
        }
      });
    }
  }, [activeBook]);

  // Check if current chapter is cached in encrypted IndexedDB
  useEffect(() => {
    if (activeBook && currentChapter) {
      isChapterDownloaded(activeBook.id, currentChapter.id).then(setIsDownloaded);
    }
  }, [activeBook, currentChapter]);

  // Load paragraph comment counts for current chapter
  useEffect(() => {
    if (activeBook && currentChapter) {
      fetchParagraphComments(activeBook.id, currentChapter.chapterIndex).then((comments) => {
        const counts: Record<number, number> = {};
        comments.forEach((c) => {
          counts[c.paragraphIndex] = (counts[c.paragraphIndex] || 0) + 1;
        });
        setChapterCommentsCount(counts);
      });
    }
  }, [activeBook, currentChapter]);

  // ResizeObserver with Debounce for EXE / desktop split-screen anti-jitter
  useEffect(() => {
    if (!containerRef.current) return;
    let timeoutId: any = null;

    const observer = new ResizeObserver((entries) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          if (width > 0 && height > 0) {
            setDimensions({ width, height });
          }
        }
      }, 120);
    });

    observer.observe(containerRef.current);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, []);

  // Compute Virtual Pages with exact safe viewport height (subtracting top header and bottom bar)
  // This guarantees that text will NEVER overflow vertically in page mode!
  useEffect(() => {
    if (!currentChapter) return;

    // Allocate safe height so text fits completely without vertical scrollbar across notched screens
    const safeUsableHeight = Math.max(260, dimensions.height - 200);

    const slices = calculateVirtualPages(currentChapter.content, {
      containerWidth: dimensions.width,
      containerHeight: safeUsableHeight,
      fontSize,
      lineHeight,
      letterSpacing: 0.04,
    });

    setPages(slices);

    // Reposition page based on absolute character offset
    const targetPage = findPageIndexByOffset(slices, charOffset);
    setCurrentPageIndex(targetPage);
  }, [currentChapter, dimensions, fontSize, lineHeight, currentFont]);

  // Update charOffset when page changes
  const goToPage = useCallback(
    (newIndex: number) => {
      if (newIndex >= 0 && newIndex < pages.length) {
        setCurrentPageIndex(newIndex);
        const pageSlice = pages[newIndex];
        if (pageSlice) {
          setCharOffset(pageSlice.startOffset);
        }
      }
    },
    [pages, setCharOffset]
  );

  const nextPage = useCallback(() => {
    if (currentPageIndex < pages.length - 1) {
      goToPage(currentPageIndex + 1);
    } else {
      // Auto advance to next chapter if exists
      if (chapters.length > 0 && currentChapter) {
        const nextChap = chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex + 1);
        if (nextChap) {
          setCurrentChapter(nextChap);
          setCharOffset(0);
          showToast(`已翻入下一章：${nextChap.title}`, 'info');
        } else {
          showToast('已读至全书最新章节', 'info');
        }
      }
    }
  }, [currentPageIndex, pages.length, chapters, currentChapter, goToPage, setCharOffset, showToast]);

  const prevPage = useCallback(() => {
    if (currentPageIndex > 0) {
      goToPage(currentPageIndex - 1);
    } else {
      // Auto back to previous chapter if exists
      if (chapters.length > 0 && currentChapter) {
        const prevChap = chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex - 1);
        if (prevChap) {
          setCurrentChapter(prevChap);
          setCharOffset(0);
          showToast(`已返回上一章：${prevChap.title}`, 'info');
        }
      }
    }
  }, [currentPageIndex, chapters, currentChapter, goToPage, setCharOffset, showToast]);

  // Touch Swipe Handlers for mobile & touch sliding
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
      touchStartTime.current = Date.now();
      setSwipeHint(null);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (readingMode !== 'page') return; // In scroll mode, native vertical scrolling applies
    if (e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - touchStartX.current;
      const deltaY = e.touches[0].clientY - touchStartY.current;
      if (Math.abs(deltaX) > 35 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        setSwipeHint(deltaX < 0 ? 'next' : 'prev');
      } else {
        setSwipeHint(null);
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setSwipeHint(null);
    if (readingMode !== 'page') return;
    if (e.changedTouches.length === 1) {
      const deltaX = e.changedTouches[0].clientX - touchStartX.current;
      const deltaY = e.changedTouches[0].clientY - touchStartY.current;
      const elapsed = Date.now() - touchStartTime.current;

      // Minimum swipe distance 35px, horizontal dominance, within 600ms
      if (elapsed < 600 && Math.abs(deltaX) > 35 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        if (deltaX < 0) {
          nextPage();
        } else {
          prevPage();
        }
      }
    }
  };

  // Mouse wheel listener with debounce for smooth page flipping
  const lastWheelTime = useRef<number>(0);
  const handleWheel = (e: React.WheelEvent) => {
    if (readingMode !== 'page') return; // Let scroll mode use natural vertical scroll
    const now = Date.now();
    if (now - lastWheelTime.current < 260) return;

    if (Math.abs(e.deltaY) > 25 || Math.abs(e.deltaX) > 25) {
      if (e.deltaY > 0 || e.deltaX > 0) {
        lastWheelTime.current = now;
        nextPage();
      } else if (e.deltaY < 0 || e.deltaX < 0) {
        lastWheelTime.current = now;
        prevPage();
      }
    }
  };

  // Handle Scroll in Continuous Scroll Mode
  const handleContinuousScroll = () => {
    if (readingMode !== 'scroll' || !scrollContainerRef.current || !currentChapter) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    if (scrollHeight > clientHeight) {
      const scrollRatio = scrollTop / (scrollHeight - clientHeight);
      const approxOffset = Math.round(scrollRatio * currentChapter.content.length);
      setCharOffset(approxOffset);
    }
  };

  // Switch Chapter helper
  const switchChapter = (chap: Chapter) => {
    setCurrentChapter(chap);
    setCharOffset(0);
    setCurrentPageIndex(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  };

  const turnPageByDirection = useCallback(
    (direction: 'next' | 'prev') => {
      if (readingMode === 'page') {
        if (direction === 'next') {
          nextPage();
        } else {
          prevPage();
        }
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) {
        if (direction === 'next') nextPage();
        else prevPage();
        return;
      }

      const step = Math.max(200, Math.round(container.clientHeight * 0.82));
      const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 8;
      const atTop = container.scrollTop <= 8;

      if (direction === 'next') {
        if (atBottom) {
          nextPage();
        } else {
          container.scrollBy({ top: step, behavior: 'smooth' });
        }
      } else {
        if (atTop) {
          prevPage();
        } else {
          container.scrollBy({ top: -step, behavior: 'smooth' });
        }
      }
    },
    [readingMode, nextPage, prevPage]
  );

  // Hardware Key Listeners: Keyboard (EXE/PWA) & Browser Volume Keys
  useEffect(() => {
    if (!isReaderOpen || isPiP) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isEditable) return;

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        turnPageByDirection('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        turnPageByDirection('prev');
      } else if (e.key === 'Escape') {
        setShowControls((prev) => !prev);
      }

      // Hardware Volume Keys emitted on Web / Desktop / Keyboard
      if (enableVolumeKeys) {
        if (e.key === 'VolumeDown' || e.code === 'AudioVolumeDown') {
          e.preventDefault();
          turnPageByDirection('next');
        } else if (e.key === 'VolumeUp' || e.code === 'AudioVolumeUp') {
          e.preventDefault();
          turnPageByDirection('prev');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReaderOpen, isPiP, turnPageByDirection, enableVolumeKeys]);

  // Native Capacitor Android Physical Volume Key Interception
  // Automatically releases back to Android system volume when drawer/modal is open or reader closes.
  const hasActiveReaderOverlay =
    showSettingsDrawer ||
    showConsoleDrawer ||
    showChapterCatalog ||
    showNotesDrawer ||
    Boolean(selectedParagraph) ||
    showAnnotationModal ||
    showRewardModal;

  const shouldCaptureNativeVolumeKeys =
    isReaderOpen && !isPiP && enableVolumeKeys && !hasActiveReaderOverlay;

  useEffect(() => {
    if (!isNativeAndroidVolumeKeySupported()) return;

    let active = true;
    let removeListener: (() => void) | null = null;

    const syncCapture = () => {
      const enabled =
        active &&
        shouldCaptureNativeVolumeKeys &&
        (typeof document === 'undefined' || document.visibilityState === 'visible');
      void setNativeVolumeKeyCapture(enabled);
    };

    syncCapture();

    if (shouldCaptureNativeVolumeKeys) {
      void addNativeVolumeKeyListener((direction) => {
        if (!active) return;
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        turnPageByDirection(direction);
      }).then((cleanup) => {
        if (!active) {
          cleanup();
        } else {
          removeListener = cleanup;
        }
      });
    }

    const handleVisibilityOrFocus = () => syncCapture();
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      if (removeListener) {
        removeListener();
      }
      void setNativeVolumeKeyCapture(false);
    };
  }, [shouldCaptureNativeVolumeKeys, turnPageByDirection]);

  // Idle Auto-Flip Loop (挂机自动翻页)
  useEffect(() => {
    if (!isAutoFlip || !isReaderOpen || isPiP) return;
    const timer = setInterval(() => {
      nextPage();
    }, autoFlipSeconds * 1000);

    return () => clearInterval(timer);
  }, [isAutoFlip, isReaderOpen, isPiP, autoFlipSeconds, nextPage]);

  // Handle AES-GCM encrypted offline download
  const handleDownloadOffline = async () => {
    if (!activeBook || !currentChapter) return;
    setDownloading(true);
    try {
      await saveChapterOffline(
        activeBook.id,
        currentChapter.id,
        currentChapter.chapterIndex,
        currentChapter.title,
        currentChapter.content
      );
      setIsDownloaded(true);
      showToast(`本章「${currentChapter.title}」已通过 AES-GCM 256 原生加密离线保存！`, 'success');
    } catch (err: any) {
      console.error('Offline AES-GCM encryption failed:', err);
      showToast('离线加密下载失败：' + (err.message || '系统错误'), 'error');
    } finally {
      setDownloading(false);
    }
  };

  // All paragraphs formatted for scroll mode
  const allParagraphs = useMemo(() => {
    if (!currentChapter?.content) return [];
    const raw = currentChapter.content.split(/\r?\n/);
    let offset = 0;
    return raw
      .map((text, idx) => {
        const item = {
          paragraphIndex: idx,
          text: text.trim(),
          globalCharStart: offset,
        };
        offset += text.length + 1;
        return item;
      })
      .filter((p) => p.text.length > 0);
  }, [currentChapter?.content]);

  if (!isReaderOpen || !activeBook) return null;

  const currentPalette = READER_PALETTES[readerPalette];
  const currentPage = pages[currentPageIndex];

  // Calculate overall reading percentage
  const totalLength = currentChapter?.content.length || 1;
  const currentProgressPercent = Math.min(
    100,
    Math.round(((currentPage?.endOffset || charOffset) / totalLength) * 100)
  );

  // =========================================================================
  // PICTURE-IN-PICTURE (PiP) FLOATING MINI READER MODE (PC / Tablet Exclusive)
  // =========================================================================
  if (isPiP) {
    return (
      <div
        className="fixed bottom-6 right-6 z-50 w-80 sm:w-96 rounded-2xl shadow-2xl border-2 border-[#9B2C2C] overflow-hidden flex flex-col select-none animate-in slide-in-from-bottom-6 duration-200"
        style={{
          backgroundColor: currentPalette.cardBg,
          color: currentPalette.text,
          fontFamily: currentFont.cssFamily,
        }}
      >
        {/* Mini PiP Header */}
        <div className="px-3.5 py-2.5 bg-[#9B2C2C] text-[#F8F5EC] flex items-center justify-between">
          <div className="flex items-center space-x-2 truncate">
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="text-xs font-bold truncate max-w-[150px]">{activeBook.title}</span>
            <span className="text-[10px] opacity-80 shrink-0 font-mono">({currentProgressPercent}%)</span>
          </div>

          <div className="flex items-center space-x-1 shrink-0">
            <button
              onClick={() => setShowConsoleDrawer(true)}
              className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
              title="多任务控制台"
            >
              <Cpu className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={togglePiP}
              className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
              title="还原全屏品读"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={closeReader}
              className="p-1 rounded hover:bg-white/20 transition-colors cursor-pointer"
              title="退出阅读"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Mini PiP Body */}
        <div className="p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] opacity-75">
            <span className="truncate max-w-[180px] font-bold">
              {currentChapter?.title || '正文'}
            </span>
            <span className="font-mono">
              第 {currentPageIndex + 1}/{Math.max(1, pages.length)} 页
            </span>
          </div>

          {/* Current text snippet */}
          <div className="bg-black/5 dark:bg-white/5 p-2.5 rounded-xl text-xs leading-relaxed line-clamp-3 select-text min-h-[58px]">
            {currentPage?.paragraphs?.[0]?.text || '正在研读当前章节卷宗...'}
          </div>

          {/* Mini PiP Controls */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center space-x-1.5">
              <button
                onClick={toggleAmbiance}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  isAmbiancePlaying
                    ? 'bg-[#9B2C2C] text-white border-[#9B2C2C] animate-pulse'
                    : 'border-[#E2DDD0] dark:border-[#2E343B]'
                }`}
                title="古琴/伴读音律"
              >
                <Music className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  setIsAutoFlip(!isAutoFlip);
                  showToast(isAutoFlip ? '已关闭自动翻页' : `已开启挂机自动翻页 (${autoFlipSeconds}秒)`, 'info');
                }}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  isAutoFlip
                    ? 'bg-amber-600 text-white border-amber-600 animate-pulse'
                    : 'border-[#E2DDD0] dark:border-[#2E343B]'
                }`}
                title="挂机自动翻页"
              >
                <Clock className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={prevPage}
                className="px-2.5 py-1 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs hover:bg-black/5 cursor-pointer font-serif"
              >
                上页
              </button>
              <button
                onClick={nextPage}
                className="px-3.5 py-1 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif cursor-pointer shadow-xs"
              >
                下页
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL-SCREEN READER VIEW (BUG-FREE SCROLL & SWIPE ISOLATION)
  // =========================================================================
  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-50 flex flex-col select-none transition-colors duration-300 ${
        readingMode === 'page'
          ? 'overflow-hidden max-h-screen touch-pan-x'
          : 'overflow-hidden'
      }`}
      style={{
        backgroundColor: currentPalette.bg,
        color: currentPalette.text,
        fontFamily: currentFont.cssFamily,
        overflowY: readingMode === 'page' ? 'hidden' : undefined,
        touchAction: readingMode === 'page' ? 'pan-x' : 'pan-y',
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
    >
      {/* Visual Swipe Directional Indicator */}
      {swipeHint && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 z-30 pointer-events-none p-3 rounded-full bg-black/40 text-white backdrop-blur-xs transition-opacity duration-150 ${
            swipeHint === 'next' ? 'right-6' : 'left-6'
          }`}
        >
          {swipeHint === 'next' ? (
            <ChevronRight className="w-8 h-8 animate-pulse" />
          ) : (
            <ChevronLeft className="w-8 h-8 animate-pulse" />
          )}
        </div>
      )}

      {/* Screen Brightness Dimming Overlay */}
      <div
        className="fixed inset-0 pointer-events-none z-40 transition-opacity duration-200"
        style={{
          backgroundColor: '#000000',
          opacity: `${(100 - brightness) * 0.75}%`,
        }}
      />

      {/* Active Idle Auto-Flip Pill Badge */}
      {isAutoFlip && (
        <div className="absolute top-[calc(4.25rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-amber-600/90 text-white backdrop-blur-md shadow-lg text-[11px] font-serif flex items-center space-x-2 animate-pulse">
          <Clock className="w-3.5 h-3.5" />
          <span>挂机自动翻页中 (每 {autoFlipSeconds} 秒翻卷)</span>
          <button
            onClick={() => setIsAutoFlip(false)}
            className="ml-1 text-white/80 hover:text-white cursor-pointer font-bold"
          >
            停止
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* Top Navigation Bar                                       */}
      {/* ======================================================== */}
      <div
        className={`absolute top-0 left-0 right-0 z-20 pt-[calc(0.625rem+env(safe-area-inset-top,0px))] sm:pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-2.5 sm:pb-3 pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] border-b flex items-center justify-between transition-all duration-300 shadow-xs ${
          showControls
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: currentPalette.cardBg,
          borderColor: currentPalette.border,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center space-x-3">
          <button
            onClick={closeReader}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="退出阅读"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-bold truncate max-w-[160px] sm:max-w-md">
              {activeBook.title}
            </h2>
            <p className="text-[11px] opacity-75 truncate max-w-[160px] sm:max-w-md">
              {currentChapter?.title || '正文'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1 sm:space-x-1.5">
          {/* Quick Toggle Reading Mode: Page Flip vs Continuous Scroll */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              const nextMode = readingMode === 'page' ? 'scroll' : 'page';
              setReadingMode(nextMode);
              showToast(
                nextMode === 'scroll'
                  ? '已切换至「上下漫卷」滑动模式，可上下自由滑动滚动阅读'
                  : '已切换至「左右翻页」模式，支持左右滑动、点击与滚轮翻页',
                'info'
              );
            }}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg border text-xs transition-all hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            style={{ borderColor: currentPalette.border }}
            title={readingMode === 'page' ? '切换为上下漫卷连续滑动' : '切换为左右仿真翻页'}
          >
            {readingMode === 'page' ? (
              <>
                <BookOpen className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D]" />
                <span className="hidden sm:inline font-serif">左右翻页</span>
              </>
            ) : (
              <>
                <ScrollText className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D]" />
                <span className="hidden sm:inline font-serif">上下漫卷</span>
              </>
            )}
          </motion.button>

          {/* PC / Tablet Exclusive: PiP Miniature Docking Button */}
          <button
            onClick={() => {
              togglePiP();
              showToast('已开启悬浮画中画小窗！可在全站自由穿行探索。', 'info');
            }}
            className="p-1.5 sm:p-2 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ borderColor: currentPalette.border }}
            title="自由画中画 / 悬浮小窗 (PC & 平板多任务)"
          >
            <Minimize2 className="w-4 h-4 text-[#9B2C2C] dark:text-[#E05D5D]" />
          </button>

          {/* Multi-Task Console Drawer Button */}
          <button
            onClick={() => setShowConsoleDrawer(true)}
            className="p-1.5 sm:p-2 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ borderColor: currentPalette.border }}
            title="多任务控制台 / 挂机音律面板"
          >
            <Cpu className="w-4 h-4 text-[#9B2C2C] dark:text-[#E05D5D]" />
          </button>

          {/* Guqin / Ambiance Soundscape Button */}
          <button
            onClick={toggleAmbiance}
            className={`p-1.5 sm:p-2 rounded-lg border transition-all cursor-pointer ${
              isAmbiancePlaying
                ? 'bg-[#9B2C2C]/20 border-[#9B2C2C] text-[#9B2C2C] animate-pulse'
                : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
            style={{ borderColor: currentPalette.border }}
            title="伴读音律"
          >
            <Music className="w-4 h-4" />
          </button>

          {/* AES-GCM Offline Download */}
          <button
            onClick={handleDownloadOffline}
            disabled={isDownloaded || downloading}
            className={`p-1.5 sm:p-2 rounded-lg border transition-all cursor-pointer ${
              isDownloaded
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'hover:bg-black/10 dark:hover:bg-white/10'
            }`}
            style={{ borderColor: currentPalette.border }}
            title={isDownloaded ? '本章已轻量 AES-GCM 加密离线' : '一键加密下载本章 (IndexedDB)'}
          >
            {isDownloaded ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Download className={`w-4 h-4 ${downloading ? 'animate-bounce' : ''}`} />
            )}
          </button>

          {/* Chinese Script Switcher (OpenCC 简/繁) */}
          <button
            onClick={toggleScriptMode}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer text-xs font-serif font-bold"
            style={{ borderColor: currentPalette.border }}
            title={scriptMode === 's' ? '当前：简体中文 (点击切换为正體繁體)' : '当前：繁體中文 (点击切换为简体中文)'}
          >
            <Languages className="w-3.5 h-3.5 text-[#9B2C2C]" />
            <span>{scriptMode === 's' ? '繁体' : '简体'}</span>
          </button>

          {/* Ancient Margin Notes Collection Button (书斋眉批) */}
          <button
            onClick={() => setShowNotesDrawer(true)}
            className="relative p-1.5 sm:p-2 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ borderColor: currentPalette.border }}
            title={`墨香阁 · 书斋眉批集 (${readingNotes.length}则)`}
          >
            <Feather className="w-4 h-4 text-[#9B2C2C] dark:text-[#E05D5D]" />
            {readingNotes.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9B2C2C] text-[#F8F5EC] text-[9px] font-mono font-bold flex items-center justify-center shadow-xs">
                {readingNotes.length > 99 ? '99+' : readingNotes.length}
              </span>
            )}
          </button>

          {/* Reward Tipping */}
          <button
            onClick={() => setShowRewardModal(true)}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-[#9B2C2C] text-white text-xs font-serif shadow-xs hover:brightness-110 cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span className="hidden sm:inline">雅赏</span>
          </button>

          {/* Settings Drawer Button */}
          <button
            onClick={() => setShowSettingsDrawer(true)}
            className="p-1.5 sm:p-2 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ borderColor: currentPalette.border }}
            title="阅读排版与设置"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* Main Reading Viewport (Bug-Free Layout & Sizing)         */}
      {/* ======================================================== */}
      <motion.div
        layout
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={`flex-1 w-full h-full flex flex-col justify-between relative cursor-default ${
          readingMode === 'page' ? 'overflow-hidden !overflow-hidden max-h-screen' : 'overflow-hidden'
        }`}
        style={{
          overflow: readingMode === 'page' ? 'hidden' : 'hidden',
          overflowY: readingMode === 'page' ? 'hidden' : 'hidden',
        }}
        onClick={() => setShowControls((prev) => !prev)}
      >
        {/* Page Turn Click Zones (Only active in 'page' mode) */}
        {readingMode === 'page' && (
          <>
            <div
              className="absolute inset-y-0 left-0 w-1/5 z-10 cursor-w-resize"
              onClick={(e) => {
                e.stopPropagation();
                prevPage();
              }}
              title="点击翻向上页"
            />
            <div
              className="absolute inset-y-0 right-0 w-1/5 z-10 cursor-e-resize"
              onClick={(e) => {
                e.stopPropagation();
                nextPage();
              }}
              title="点击翻向下页"
            />
          </>
        )}

        {/* Content or Loading State */}
        {!currentChapter || (readingMode === 'page' && pages.length === 0) ? (
          <div className="flex-1 flex flex-col items-center justify-center space-y-4 text-center px-4">
            <div className="w-12 h-12 rounded-full border-2 border-[#9B2C2C] border-t-transparent animate-spin mx-auto" />
            <div className="space-y-1">
              <p className="text-base font-bold font-serif tracking-widest text-[#9B2C2C] dark:text-[#E05D5D]">
                研墨铺卷 · 启封章节
              </p>
              <p className="text-xs opacity-70 font-serif">
                正在自典籍库载入正文并计算字符锚点...
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {readingMode === 'scroll' ? (
              /* ======================================================== */
              /* MODE: CONTINUOUS VERTICAL SCROLL (上下自由滑动漫卷)        */
              /* ======================================================== */
              <motion.div
                key="scroll-mode"
                layout
                initial={{ opacity: 0, scale: 0.995 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.995 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                ref={scrollContainerRef}
                onScroll={handleContinuousScroll}
                onContextMenu={(e) => {
                  e.preventDefault();
                  showToast('【墨香阁版权防盗】版权所有，严禁右键盗录！', 'warning');
                }}
                onCopy={(e) => {
                  e.preventDefault();
                  showToast('【墨香阁版权防盗】正版文墨，禁止复制！', 'warning');
                }}
                className="flex-1 max-w-4xl mx-auto w-full px-[max(1.5rem,env(safe-area-inset-left,0px))] sm:px-[max(3rem,env(safe-area-inset-left,0px))] pt-[calc(4.5rem+env(safe-area-inset-top,0px))] pb-[calc(7rem+env(safe-area-inset-bottom,0px))] leading-relaxed select-none overflow-y-auto overflow-x-hidden no-scrollbar"
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: lineHeight,
                  touchAction: 'pan-y',
                  height: '100%',
                  overflowY: 'auto',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                <div className="mb-8 text-center border-b pb-4" style={{ borderColor: currentPalette.border }}>
                  <span className="text-xs font-serif opacity-60 tracking-widest block mb-1">
                    第 {currentChapter.chapterIndex} 章
                  </span>
                  <h1 className="text-xl sm:text-2xl font-bold font-serif">
                    {t(currentChapter.title)}
                  </h1>
                  <span className="text-xs opacity-60 mt-2 block">
                    共 {currentChapter.wordCount || currentChapter.content.length} 字 · 上下漫卷滚动阅读
                  </span>
                </div>

                <div className="space-y-3">
                  {allParagraphs.map((p) => {
                    const commentCount = chapterCommentsCount[p.paragraphIndex] || 0;
                    const paraNotes = notesByParagraph[p.paragraphIndex] || [];
                    return (
                      <div
                        key={`scroll_${p.paragraphIndex}_${p.globalCharStart}`}
                        id={`para-${p.paragraphIndex}`}
                        className="group relative rounded-md p-1.5 transition-colors hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedParagraph({ index: p.paragraphIndex, snippet: p.text });
                        }}
                      >
                        <p
                          className="indent-[2em] tracking-wider font-normal select-none transition-all duration-150 text-justify"
                          style={{
                            fontSize: `${fontSize}px`,
                            lineHeight: lineHeight,
                            userSelect: 'none',
                            WebkitUserSelect: 'none',
                          }}
                        >
                          {t(p.text)}
                          {/* Inline Margin Sticky Note */}
                          {paraNotes.length > 0 && (
                            <MarginNoteSticky
                              notes={paraNotes}
                              paragraphIndex={p.paragraphIndex}
                              onOpenAddModal={() => {
                                setAnnotatingParagraph({ index: p.paragraphIndex, snippet: p.text });
                                setShowAnnotationModal(true);
                              }}
                              onOpenNotesDrawer={() => setShowNotesDrawer(true)}
                              onDeleteNote={(id) => {
                                setReadingNotes((prev) => prev.filter((n) => n.id !== id));
                              }}
                            />
                          )}
                        </p>

                        {/* Paragraph Action Floating Badges (眉批 & 段评) */}
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAnnotatingParagraph({ index: p.paragraphIndex, snippet: p.text });
                              setShowAnnotationModal(true);
                            }}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37] hover:bg-[#b8952b] text-[#1D2126] font-serif font-bold flex items-center space-x-1 shadow-sm transition-all cursor-pointer"
                            title="题刻古籍眉批便签"
                          >
                            <Feather className="w-2.5 h-2.5" />
                            <span>眉批</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedParagraph({ index: p.paragraphIndex, snippet: p.text });
                            }}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-[#9B2C2C] hover:bg-[#802323] text-white flex items-center space-x-1 shadow-sm transition-all cursor-pointer"
                          >
                            <MessageSquare className="w-2.5 h-2.5" />
                            <span>{commentCount > 0 ? `${commentCount} 评` : '段评'}</span>
                          </button>
                        </div>
                        {commentCount > 0 && (
                          <span className="inline-flex items-center text-[10px] font-sans ml-1 text-[#9B2C2C] dark:text-[#E05D5D] align-top font-bold">
                            [{commentCount}评]
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* End of Chapter Action Cards */}
                <div className="mt-12 pt-8 border-t text-center space-y-4" style={{ borderColor: currentPalette.border }}>
                  <p className="text-xs font-serif opacity-75">
                    — 本章已读毕 · 墨香致远 —
                  </p>
                  <div className="flex items-center justify-center space-x-4">
                    {chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex - 1) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const prevChap = chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex - 1);
                          if (prevChap) switchChapter(prevChap);
                        }}
                        className="px-4 py-2 rounded-lg border text-xs font-serif hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        style={{ borderColor: currentPalette.border }}
                      >
                        上一章
                      </button>
                    )}
                    {chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex + 1) ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const nextChap = chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex + 1);
                          if (nextChap) switchChapter(nextChap);
                        }}
                        className="px-6 py-2 rounded-lg bg-[#9B2C2C] text-white text-xs font-serif font-bold shadow-md hover:brightness-110 transition-all cursor-pointer"
                      >
                        翻入下一章：{chapters.find((c) => c.chapterIndex === currentChapter.chapterIndex + 1)?.title}
                      </button>
                    ) : (
                      <span className="text-xs opacity-60">全书完结或正在连载中</span>
                    )}
                  </div>
                </div>
              </motion.div>
            ) : (
              /* ======================================================== */
              /* MODE: VIRTUAL PAGINATION (左右翻页: STRICT NO-SCROLL)      */
              /* ======================================================== */
              <motion.div
                key="page-mode"
                layout
                initial={{ opacity: 0, scale: 0.995 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.995 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  showToast('【墨香阁版权防盗】版权所有，严禁右键盗录！', 'warning');
                }}
                onCopy={(e) => {
                  e.preventDefault();
                  showToast('【墨香阁版权防盗】正版文墨，禁止复制！', 'warning');
                }}
                className="flex-1 max-w-4xl mx-auto w-full px-[max(1.5rem,env(safe-area-inset-left,0px))] sm:px-[max(3rem,env(safe-area-inset-left,0px))] pt-[calc(4.5rem+env(safe-area-inset-top,0px))] pb-[calc(7rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(9rem+env(safe-area-inset-bottom,0px))] flex flex-col justify-start reader-content overflow-hidden !overflow-hidden max-h-full leading-relaxed select-none pointer-events-auto no-scrollbar"
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: lineHeight,
                  touchAction: 'pan-x',
                  overflow: 'hidden',
                  overflowY: 'hidden',
                  overflowX: 'hidden',
                  height: '100%',
                  maxHeight: '100%',
                  userSelect: 'none',
                  WebkitUserSelect: 'none',
                }}
              >
                {currentPage?.paragraphs.map((p) => {
                  const commentCount = chapterCommentsCount[p.paragraphIndex] || 0;
                  const paraNotes = notesByParagraph[p.paragraphIndex] || [];
                  return (
                    <div
                      key={`${p.paragraphIndex}_${p.globalCharStart}`}
                      className="group relative my-1 rounded-md p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedParagraph({ index: p.paragraphIndex, snippet: p.text });
                      }}
                    >
                      <p
                        className="indent-[2em] tracking-wider font-normal select-none transition-all duration-150 text-justify"
                        style={{
                          fontSize: `${fontSize}px`,
                          lineHeight: lineHeight,
                          userSelect: 'none',
                          WebkitUserSelect: 'none',
                        }}
                      >
                        {t(p.text)}
                        {/* Inline Margin Sticky Note */}
                        {paraNotes.length > 0 && (
                          <MarginNoteSticky
                            notes={paraNotes}
                            paragraphIndex={p.paragraphIndex}
                            onOpenAddModal={() => {
                              setAnnotatingParagraph({ index: p.paragraphIndex, snippet: p.text });
                              setShowAnnotationModal(true);
                            }}
                            onOpenNotesDrawer={() => setShowNotesDrawer(true)}
                            onDeleteNote={(id) => {
                              setReadingNotes((prev) => prev.filter((n) => n.id !== id));
                            }}
                          />
                        )}
                      </p>

                      {/* Paragraph Action Floating Badges (眉批 & 段评) */}
                      <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity z-20">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAnnotatingParagraph({ index: p.paragraphIndex, snippet: p.text });
                            setShowAnnotationModal(true);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37] hover:bg-[#b8952b] text-[#1D2126] font-serif font-bold flex items-center space-x-1 shadow-sm transition-all cursor-pointer"
                          title="题刻古籍眉批便签"
                        >
                          <Feather className="w-2.5 h-2.5" />
                          <span>眉批</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedParagraph({ index: p.paragraphIndex, snippet: p.text });
                          }}
                          className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#9B2C2C] hover:bg-[#802323] text-white flex items-center space-x-0.5 shadow-sm transition-all cursor-pointer"
                        >
                          <MessageSquare className="w-2.5 h-2.5" />
                          <span>{commentCount > 0 ? commentCount : '段评'}</span>
                        </button>
                      </div>
                      {commentCount > 0 && (
                        <span className="inline-flex items-center text-[10px] font-sans ml-1 text-[#9B2C2C] dark:text-[#E05D5D] align-top font-bold">
                          [{commentCount}评]
                        </span>
                      )}
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* Bottom Persistent Micro-Anchor Bar */}
        <div
          className="pl-[max(1.5rem,env(safe-area-inset-left,0px))] pr-[max(1.5rem,env(safe-area-inset-right,0px))] pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] flex items-center justify-between text-[11px] opacity-70 border-t select-none bg-inherit"
          style={{ borderColor: currentPalette.border }}
        >
          <span className="truncate max-w-[200px]">
            {currentChapter?.title}
          </span>
          <div className="flex items-center space-x-3">
            {readingMode === 'page' ? (
              <span>
                第 {currentPageIndex + 1} / {Math.max(1, pages.length)} 页
              </span>
            ) : (
              <span>上下漫卷</span>
            )}
            <span>
              {currentProgressPercent}% (字符 {charOffset})
            </span>
          </div>
        </div>
      </motion.div>

      {/* ======================================================== */}
      {/* Bottom Floating Control Bar (Non-penetrating & No clash) */}
      {/* ======================================================== */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-20 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:pl-[max(1.5rem,env(safe-area-inset-left,0px))] sm:pr-[max(1.5rem,env(safe-area-inset-right,0px))] border-t flex flex-col space-y-2.5 transition-all duration-300 shadow-xl backdrop-blur-md ${
          showControls
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: currentPalette.cardBg,
          borderColor: currentPalette.border,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Row 1: Direct Font Size, Mode Switch, and Quick Tools */}
        <div
          className="flex items-center justify-between text-xs border-b pb-2"
          style={{ borderColor: currentPalette.border }}
        >
          {/* Dynamic Font Size Adjustment */}
          <div className="flex items-center space-x-2">
            <span className="text-[11px] opacity-75 font-serif hidden xs:inline">字号:</span>
            <button
              onClick={() => setFontSize(Math.max(12, fontSize - 2))}
              className="px-2.5 py-1 rounded border font-serif font-bold hover:bg-black/10 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              style={{ borderColor: currentPalette.border }}
              title="缩小字体大小 (A-)"
            >
              A-
            </button>
            <span className="font-mono font-bold text-xs px-1 min-w-[34px] text-center text-[#9B2C2C] dark:text-[#E05D5D]">
              {fontSize}px
            </span>
            <button
              onClick={() => setFontSize(Math.min(36, fontSize + 2))}
              className="px-2.5 py-1 rounded border font-serif font-bold hover:bg-black/10 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              style={{ borderColor: currentPalette.border }}
              title="放大字体大小 (A+)"
            >
              A+
            </button>
          </div>

          {/* Right Mode Switcher & Console Button */}
          <div className="flex items-center space-x-2">
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                const nextMode = readingMode === 'page' ? 'scroll' : 'page';
                setReadingMode(nextMode);
                showToast(
                  nextMode === 'scroll'
                    ? '已切换至「上下漫卷」滑动模式'
                    : '已切换至「左右翻页」模式',
                  'info'
                );
              }}
              className="flex items-center space-x-1.5 px-3 py-1 rounded-lg border text-xs font-serif transition-all hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer shadow-2xs"
              style={{ borderColor: currentPalette.border }}
            >
              {readingMode === 'page' ? (
                <>
                  <ScrollText className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D]" />
                  <span>切为上下滑动</span>
                </>
              ) : (
                <>
                  <BookOpen className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D]" />
                  <span>切为左右翻页</span>
                </>
              )}
            </motion.button>

            <button
              onClick={() => setShowConsoleDrawer(true)}
              className="p-1 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              style={{ borderColor: currentPalette.border }}
              title="独立控制台 / 挂机面板"
            >
              <Cpu className="w-3.5 h-3.5 text-[#9B2C2C] dark:text-[#E05D5D]" />
            </button>

            <button
              onClick={() => setShowSettingsDrawer(true)}
              className="p-1 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              style={{ borderColor: currentPalette.border }}
              title="古风雅境与字体排版"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Navigation & Progress */}
        <div className="flex items-center justify-between space-x-2">
          <button
            onClick={prevPage}
            disabled={
              readingMode === 'page' &&
              currentPageIndex === 0 &&
              (!currentChapter || currentChapter.chapterIndex <= 1)
            }
            className="flex items-center space-x-1 text-xs px-2.5 sm:px-3 py-1.5 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors disabled:opacity-30 cursor-pointer"
            style={{ borderColor: currentPalette.border }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">上一页</span>
          </button>

          {/* Progress Slider */}
          <div className="flex items-center space-x-2 sm:space-x-3 flex-1 max-w-sm mx-2">
            <button
              onClick={() => setShowChapterCatalog(true)}
              className="flex items-center space-x-1 text-xs px-2 py-1 rounded border hover:bg-black/10 cursor-pointer"
              style={{ borderColor: currentPalette.border }}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-serif">目录</span>
            </button>

            <input
              type="range"
              min={0}
              max={readingMode === 'page' ? Math.max(0, pages.length - 1) : 100}
              value={
                readingMode === 'page'
                  ? currentPageIndex
                  : currentProgressPercent
              }
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (readingMode === 'page') {
                  goToPage(val);
                } else if (scrollContainerRef.current && currentChapter) {
                  const targetScroll =
                    (val / 100) *
                    (scrollContainerRef.current.scrollHeight - scrollContainerRef.current.clientHeight);
                  scrollContainerRef.current.scrollTop = targetScroll;
                }
              }}
              className="w-full accent-[#9B2C2C] cursor-pointer"
            />

            <span className="text-[10px] font-mono min-w-[32px] text-right opacity-80">
              {readingMode === 'page'
                ? `${currentPageIndex + 1}/${Math.max(1, pages.length)}`
                : `${currentProgressPercent}%`}
            </span>
          </div>

          <button
            onClick={nextPage}
            className="flex items-center space-x-1 text-xs px-2.5 sm:px-3 py-1.5 rounded-lg border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ borderColor: currentPalette.border }}
          >
            <span className="hidden sm:inline">下一页</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. MULTI-TASK FLOATING CONSOLE DRAWER                    */}
      {/* ======================================================== */}
      <AnimatePresence>
        {showConsoleDrawer && (
          <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setShowConsoleDrawer(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              layout
              initial={isMobile ? { y: '100%' } : { x: '100%' }}
              animate={isMobile ? { y: 0 } : { x: 0 }}
              exit={isMobile ? { y: '100%' } : { x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              drag={isMobile ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 100 || info.velocity.y > 350) {
                  setShowConsoleDrawer(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full md:max-w-md max-h-[90vh] md:max-h-full md:h-full flex flex-col justify-between px-6 pt-6 md:pt-[max(1.5rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] border-t md:border-t-0 md:border-l rounded-t-2xl md:rounded-none shadow-2xl overflow-y-auto z-10 font-serif"
              style={{
                backgroundColor: currentPalette.cardBg,
                borderColor: currentPalette.border,
              }}
            >
              {isMobile && (
                <div className="w-full flex justify-center -mt-3 mb-3 cursor-grab active:cursor-grabbing">
                  <div className="w-12 h-1.5 rounded-full bg-[#D4CEBF] dark:bg-[#3E454F]" />
                </div>
              )}

              <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: currentPalette.border }}>
                <div className="flex items-center space-x-2">
                  <Cpu className="w-5 h-5 text-[#9B2C2C]" />
                  <h3 className="text-base font-bold font-serif">独立控制台 · 挂机音律中心</h3>
                </div>
                <button
                  onClick={() => setShowConsoleDrawer(false)}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  title="关闭控制台"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-6 flex-1">
                {/* Feature 1: Picture-in-Picture / Multi-window Mode */}
                <div className="bg-[#9B2C2C]/5 border border-[#9B2C2C]/20 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Minimize2 className="w-4 h-4 text-[#9B2C2C]" />
                      <span className="text-xs font-bold font-serif">桌面端 / 平板自由画中画 (PiP)</span>
                    </div>
                    <span className="text-[10px] bg-[#9B2C2C]/10 text-[#9B2C2C] px-2 py-0.5 rounded font-mono">
                      多开常驻
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA] leading-relaxed">
                    将当前阅读器小窗化并悬浮于右下角，用户可一边翻阅作者主页、书架或藏书楼，一边保持阅读进度与背景音乐连贯播放。
                  </p>
                  <button
                    onClick={() => {
                      setShowConsoleDrawer(false);
                      togglePiP();
                      showToast('已切换至悬浮画中画小窗！', 'success');
                    }}
                    className="w-full py-2 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif shadow-xs transition-colors cursor-pointer flex items-center justify-center space-x-2"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>立即切换至悬浮小窗</span>
                  </button>
                </div>

                {/* Feature 2: Classical Soundscapes / Ambiance Synthesizer */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Music className="w-4 h-4 text-[#9B2C2C]" />
                      <span className="text-xs font-bold font-serif">伴读音律 · 古风声景</span>
                    </div>
                    <button
                      onClick={toggleAmbiance}
                      className={`px-3 py-1 rounded-full text-xs font-serif transition-colors flex items-center space-x-1 cursor-pointer ${
                        isAmbiancePlaying
                          ? 'bg-[#9B2C2C] text-white shadow-xs'
                          : 'border border-[#E2DDD0] dark:border-[#2E343B] text-[#6B655C]'
                      }`}
                    >
                      {isAmbiancePlaying ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>停止播放</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" />
                          <span>开启伴读</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'guqin', label: '古琴悠扬', desc: '五声音阶纯音合成' },
                      { id: 'rain', label: '细雨芭蕉', desc: '江南烟雨自然白噪' },
                      { id: 'bamboo', label: '松涛竹海', desc: '山林清风回环' },
                      { id: 'temple', label: '晨钟暮鼓', desc: '古刹幽深共鸣' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setAmbianceType(s.id as AmbianceType)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          ambianceType === s.id
                            ? 'border-[#9B2C2C] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-2xs'
                            : 'border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 dark:hover:bg-white/5 opacity-80'
                        }`}
                      >
                        <span className="text-xs font-serif block">{s.label}</span>
                        <span className="text-[10px] opacity-70 font-sans">{s.desc}</span>
                      </button>
                    ))}
                  </div>

                  {/* Custom Audio URL loop */}
                  <div className="pt-2 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60 space-y-2">
                    <span className="text-[11px] font-bold text-[#6B655C] dark:text-[#9BA2AA] block">
                      自定义音频流 / 背景音乐循环播放：
                    </span>
                    <div className="flex space-x-2">
                      <input
                        type="url"
                        placeholder="输入 MP3 / 音频在线直链 (如 https://...)"
                        value={inputCustomUrl}
                        onChange={(e) => setInputCustomUrl(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-[#E2DDD0] dark:border-[#2E343B] text-xs focus:outline-none focus:border-[#9B2C2C]"
                      />
                      <button
                        onClick={async () => {
                          const ok = await loadAndPlayCustomAudio(inputCustomUrl);
                          if (ok) {
                            showToast('自定义音频源已载入并开始伴读！', 'success');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#9B2C2C] text-white text-xs cursor-pointer font-serif shrink-0"
                      >
                        载入
                      </button>
                    </div>
                    {ambianceNotice && (
                      <div className="text-[11px] leading-relaxed px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300">
                        {isAmbianceFallback ? '【声景自动降级】' : '【伴读提示】'}
                        {ambianceNotice}
                      </div>
                    )}
                  </div>
                </div>

                {/* Feature 3: Idle Auto-Page Turn (挂机阅读与自动翻页) */}
                <div className="space-y-3 pt-3 border-t border-[#E2DDD0]/60 dark:border-[#2E343B]/60">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-[#9B2C2C]" />
                      <span className="text-xs font-bold font-serif">阅卷挂机 · 自动定时翻页</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isAutoFlip}
                      onChange={(e) => {
                        setIsAutoFlip(e.target.checked);
                        showToast(
                          e.target.checked
                            ? `已开启挂机自动翻页，每 ${autoFlipSeconds} 秒翻卷`
                            : '已停止自动翻页',
                          'info'
                        );
                      }}
                      className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                    />
                  </div>

                  <p className="text-[11px] text-[#6B655C] dark:text-[#9BA2AA]">
                    无需手动触控，按设定间隔自动平稳翻卷。沉浸听书与挂机静读首选。
                  </p>

                  <div className="flex items-center space-x-1.5">
                    {[10, 15, 25, 45, 60].map((sec) => (
                      <button
                        key={sec}
                        onClick={() => {
                          setAutoFlipSeconds(sec);
                          showToast(`翻卷间隔已设为 ${sec} 秒`, 'info');
                        }}
                        className={`flex-1 py-1.5 text-xs font-mono rounded-lg border transition-all cursor-pointer ${
                          autoFlipSeconds === sec
                            ? 'bg-[#9B2C2C] text-white border-[#9B2C2C] font-bold shadow-2xs'
                            : 'border-[#E2DDD0] dark:border-[#2E343B] hover:bg-black/5 opacity-80'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t text-center text-xs opacity-75 font-serif" style={{ borderColor: currentPalette.border }}>
                墨香阁 · 零中断 Persistent Shell 框架
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Chapter Catalog Drawer */}
      <AnimatePresence>
        {showChapterCatalog && (
          <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-start select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setShowChapterCatalog(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.div
              layout
              initial={isMobile ? { y: '100%' } : { x: '-100%' }}
              animate={isMobile ? { y: 0 } : { x: 0 }}
              exit={isMobile ? { y: '100%' } : { x: '-100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              drag={isMobile ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 100 || info.velocity.y > 350) {
                  setShowChapterCatalog(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full md:max-w-sm max-h-[90vh] md:max-h-full md:h-full flex flex-col justify-between px-4 pt-4 md:pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] border-t md:border-t-0 md:border-r rounded-t-2xl md:rounded-none shadow-2xl z-10 font-serif"
              style={{
                backgroundColor: currentPalette.bg,
                borderColor: currentPalette.border,
              }}
            >
              {isMobile && (
                <div className="w-full flex justify-center -mt-1 mb-3 cursor-grab active:cursor-grabbing">
                  <div className="w-12 h-1.5 rounded-full bg-[#D4CEBF] dark:bg-[#3E454F]" />
                </div>
              )}

              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: currentPalette.border }}>
                <h3 className="font-bold text-sm font-serif">目录 · 共 {chapters.length} 章</h3>
                <button
                  onClick={() => setShowChapterCatalog(false)}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  title="关闭目录"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-2 space-y-1">
                {chapters.map((chap) => (
                  <button
                    key={chap.id}
                    onClick={() => {
                      switchChapter(chap);
                      setShowChapterCatalog(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded text-xs transition-colors flex items-center justify-between cursor-pointer ${
                      currentChapter?.id === chap.id
                        ? 'bg-[#9B2C2C] text-white font-bold'
                        : 'hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{chap.title}</span>
                    <span className="text-[10px] opacity-70 ml-2">{chap.wordCount}字</span>
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t text-[11px] opacity-70 text-center font-serif" style={{ borderColor: currentPalette.border }}>
                墨香阁 · 绝无死板页码 · 字符锚点秒级回位
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reader Settings Drawer */}
      <AnimatePresence>
        {showSettingsDrawer && (
          <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end select-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setShowSettingsDrawer(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.div
              layout
              initial={isMobile ? { y: '100%' } : { x: '100%' }}
              animate={isMobile ? { y: 0 } : { x: 0 }}
              exit={isMobile ? { y: '100%' } : { x: '100%' }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              drag={isMobile ? 'y' : false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 100 || info.velocity.y > 350) {
                  setShowSettingsDrawer(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full md:max-w-md max-h-[90vh] md:max-h-full md:h-full flex flex-col justify-between px-6 pt-6 md:pt-[max(1.5rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] border-t md:border-t-0 md:border-l rounded-t-2xl md:rounded-none shadow-2xl overflow-y-auto z-10 font-serif"
              style={{
                backgroundColor: currentPalette.cardBg,
                borderColor: currentPalette.border,
              }}
            >
              {isMobile && (
                <div className="w-full flex justify-center -mt-3 mb-3 cursor-grab active:cursor-grabbing">
                  <div className="w-12 h-1.5 rounded-full bg-[#D4CEBF] dark:bg-[#3E454F]" />
                </div>
              )}

              <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: currentPalette.border }}>
                <div className="flex items-center space-x-2">
                  <Settings className="w-5 h-5 text-[#9B2C2C]" />
                  <h3 className="text-base font-bold font-serif">阅读偏好与古风排版</h3>
                </div>
                <button
                  onClick={() => setShowSettingsDrawer(false)}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  title="关闭排版设置"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-6 flex-1">
                {/* Reading Mode Switcher in Drawer */}
                <div>
                  <label className="block text-xs font-serif font-bold mb-2">
                    阅读滑动与翻页方式：
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setReadingMode('page');
                        showToast('已切换至左右仿真翻页', 'info');
                      }}
                      className={`p-2.5 rounded-lg border flex items-center justify-center space-x-2 text-xs font-serif transition-all cursor-pointer ${
                        readingMode === 'page'
                          ? 'border-[#9B2C2C] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-xs'
                          : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 opacity-80'
                      }`}
                      style={{ borderColor: readingMode === 'page' ? '#9B2C2C' : currentPalette.border }}
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>左右翻页 (点击/滑动)</span>
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setReadingMode('scroll');
                        showToast('已切换至上下漫卷滑动', 'info');
                      }}
                      className={`p-2.5 rounded-lg border flex items-center justify-center space-x-2 text-xs font-serif transition-all cursor-pointer ${
                        readingMode === 'scroll'
                          ? 'border-[#9B2C2C] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold shadow-xs'
                          : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5 opacity-80'
                      }`}
                      style={{ borderColor: readingMode === 'scroll' ? '#9B2C2C' : currentPalette.border }}
                    >
                      <ScrollText className="w-4 h-4" />
                      <span>上下漫卷 (连贯滚动)</span>
                    </motion.button>
                  </div>
                </div>

                {/* Classical Palettes */}
                <div>
                  <label className="block text-xs font-serif font-bold mb-2">
                    墨香底色与雅境：
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {(Object.keys(READER_PALETTES) as ReaderPalette[]).map((palKey) => {
                      const pal = READER_PALETTES[palKey];
                      const active = readerPalette === palKey;
                      return (
                        <button
                          key={palKey}
                          onClick={() => setReaderPalette(palKey)}
                          className={`p-2 rounded-lg border flex flex-col items-center space-y-1 transition-all cursor-pointer ${
                            active ? 'ring-2 ring-[#9B2C2C] scale-105 font-bold' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: pal.bg,
                            color: pal.text,
                            borderColor: pal.border,
                          }}
                        >
                          <span className="text-[11px] font-serif">{pal.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Classical Font Selector */}
                <div>
                  <label className="block text-xs font-serif font-bold mb-2">
                    正文字体 (当前：{currentFont.name})：
                  </label>
                  <div className="space-y-1.5">
                    {availableFonts.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFont(f.id)}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer ${
                          currentFont.id === f.id
                            ? 'border-[#9B2C2C] bg-[#9B2C2C]/10 text-[#9B2C2C] dark:text-[#E05D5D] font-bold'
                            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                        style={{ fontFamily: f.cssFamily }}
                      >
                        <span>{f.name}</span>
                        <span className="text-[10px] font-sans opacity-70">{f.category}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size Selector with Presets & Live Buttons */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-serif font-bold">字号大小</span>
                    <span className="font-mono font-bold text-[#9B2C2C] dark:text-[#E05D5D] text-sm">
                      {fontSize} px
                    </span>
                  </div>

                  {/* Font Size Presets */}
                  <div className="flex items-center justify-between gap-1 mb-2">
                    {[14, 16, 18, 20, 24, 28, 32].map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setFontSize(sz)}
                        className={`flex-1 py-1 text-xs rounded border transition-all cursor-pointer ${
                          fontSize === sz
                            ? 'bg-[#9B2C2C] text-white border-[#9B2C2C] font-bold'
                            : 'hover:bg-black/10 dark:hover:bg-white/10 opacity-80'
                        }`}
                        style={{ borderColor: fontSize === sz ? '#9B2C2C' : currentPalette.border }}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center space-x-3">
                    <button
                      onClick={() => setFontSize(Math.max(12, fontSize - 2))}
                      className="p-1.5 rounded border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      style={{ borderColor: currentPalette.border }}
                      title="缩小字体"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <input
                      type="range"
                      min={12}
                      max={36}
                      step={1}
                      value={fontSize}
                      onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                      className="w-full accent-[#9B2C2C] cursor-pointer"
                    />
                    <button
                      onClick={() => setFontSize(Math.min(36, fontSize + 2))}
                      className="p-1.5 rounded border hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      style={{ borderColor: currentPalette.border }}
                      title="放大字体"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Line Height Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-serif font-bold">行间行高 (规范 1.9 ~ 2.0)</span>
                    <span className="font-mono font-bold">{lineHeight.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.7}
                    max={2.4}
                    step={0.05}
                    value={lineHeight}
                    onChange={(e) => setLineHeight(parseFloat(e.target.value))}
                    className="w-full accent-[#9B2C2C] cursor-pointer"
                  />
                </div>

                {/* Brightness Dimming Overlay Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-serif font-bold">屏幕滤镜亮度</span>
                    <span className="font-mono font-bold">{brightness}%</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Sun className="w-4 h-4 opacity-70" />
                    <input
                      type="range"
                      min={30}
                      max={100}
                      value={brightness}
                      onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
                      className="w-full accent-[#9B2C2C] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Mobile Volume Key Turning Toggle */}
                <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: currentPalette.border }}>
                  <div className="flex items-center space-x-2">
                    <Volume2 className="w-4 h-4 text-[#9B2C2C]" />
                    <div>
                      <span className="text-xs font-bold font-serif">音量键翻页</span>
                      <p className="text-[10px] opacity-70">
                        Android APK / 移动端阅读时按音量上下键翻页；打开控制台或切至后台时自动恢复系统音量调节
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableVolumeKeys}
                    onChange={(e) => setEnableVolumeKeys(e.target.checked)}
                    className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-4 border-t text-center text-xs opacity-75 font-serif" style={{ borderColor: currentPalette.border }}>
                墨香阁 · 虚拟断页计算器实时重排 · 毫秒级防抖
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Paragraph Comment Drawer */}
      {selectedParagraph && currentChapter && (
        <ParagraphCommentDrawer
          isOpen={Boolean(selectedParagraph)}
          onClose={() => setSelectedParagraph(null)}
          bookId={activeBook.id}
          chapterId={currentChapter.id}
          chapterIndex={currentChapter.chapterIndex}
          paragraphIndex={selectedParagraph.index}
          paragraphSnippet={selectedParagraph.snippet}
        />
      )}

      {/* Reward Modal */}
      {showRewardModal && (
        <RewardModal
          book={activeBook}
          isOpen={showRewardModal}
          onClose={() => setShowRewardModal(false)}
        />
      )}

      {/* Classical Margin Annotation Modal (古籍眉批录入框) */}
      {annotatingParagraph && activeBook && (
        <MarginAnnotationModal
          isOpen={showAnnotationModal}
          onClose={() => {
            setShowAnnotationModal(false);
            setAnnotatingParagraph(null);
          }}
          bookId={activeBook.id}
          bookTitle={activeBook.title}
          chapterId={currentChapter?.id}
          chapterIndex={currentChapter?.chapterIndex || 1}
          chapterTitle={currentChapter?.title}
          paragraphIndex={annotatingParagraph.index}
          snippet={annotatingParagraph.snippet}
          onNoteSaved={() => {
            loadNotes();
          }}
        />
      )}

      {/* Reading Notes Collection Drawer (书斋眉批集抽屉) */}
      {activeBook && (
        <ReadingNotesDrawer
          isOpen={showNotesDrawer}
          onClose={() => setShowNotesDrawer(false)}
          notes={readingNotes}
          bookTitle={activeBook.title}
          onDeleteNote={(deletedId) => {
            setReadingNotes((prev) => prev.filter((n) => n.id !== deletedId));
          }}
          onSelectNote={(note) => {
            setShowNotesDrawer(false);
            if (currentChapter && note.chapterIndex !== currentChapter.chapterIndex) {
              const targetChap = chapters.find((c) => c.chapterIndex === note.chapterIndex);
              if (targetChap) {
                switchChapter(targetChap);
              }
            }
          }}
        />
      )}
    </div>
  );
};
