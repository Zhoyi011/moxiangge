/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Book, Chapter } from '../services/db';
import { useAuth } from './AuthContext';
import { useSync } from './SyncContext';
import { useToast } from './ToastContext';
import { saveLocalProgress, getLocalProgress } from '../services/offlineStorage';

export type AmbianceType = 'guqin' | 'rain' | 'bamboo' | 'temple' | 'custom';

export function validateCustomAudioUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  warning?: string;
  error?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalizedUrl: '', error: '请先输入音频直链地址（支持 https:// MP3 / OGG / AAC）。' };
  }

  if (trimmed.startsWith('data:audio/') || trimmed.startsWith('blob:')) {
    return { valid: true, normalizedUrl: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalizedUrl: '',
        error: '仅支持 https://、http://、blob: 或 data:audio/ 音频源链接。',
      };
    }

    const isHttpsPage = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const isLocalHost =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]';

    if (isHttpsPage && parsed.protocol === 'http:' && !isLocalHost) {
      return {
        valid: true,
        normalizedUrl: parsed.toString(),
        warning: '当前站点为 HTTPS 安全上下文，纯 HTTP 音频外链可能会被浏览器或客户端拦截，若失败将自动切回内置声景。',
      };
    }

    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: '音频外链格式无效，请输入完整的 https:// 音频直链地址。',
    };
  }
}

interface ReaderContextType {
  activeBook: Book | null;
  activeChapter: Chapter | null;
  charOffset: number;
  setCharOffset: (offset: number) => void;
  fontSize: number;
  setFontSize: (size: number) => void;
  lineHeight: number;
  setLineHeight: (lh: number) => void;
  readingMode: 'page' | 'scroll';
  setReadingMode: (mode: 'page' | 'scroll') => void;
  isReaderOpen: boolean;
  openReader: (book: Book, chapter?: Chapter, initialOffset?: number) => void;
  closeReader: () => void;
  // PiP (Picture in Picture / floating mini reader for PC & Tablet)
  isPiP: boolean;
  setIsPiP: (pip: boolean) => void;
  togglePiP: () => void;
  // Paragraph comments
  activeParagraphIndex: number | null;
  setActiveParagraphIndex: (idx: number | null) => void;
  isParagraphDrawerOpen: boolean;
  setIsParagraphDrawerOpen: (open: boolean) => void;
  // Ambiance and audio loops
  isAmbiancePlaying: boolean;
  toggleAmbiance: () => void;
  ambianceType: AmbianceType;
  setAmbianceType: (type: AmbianceType) => void;
  customAudioUrl: string;
  setCustomAudioUrl: (url: string) => void;
  loadAndPlayCustomAudio: (url: string) => Promise<boolean>;
  ambianceNotice: string | null;
  isAmbianceFallback: boolean;
  // Idle auto-flip
  isAutoFlip: boolean;
  setIsAutoFlip: (val: boolean) => void;
  autoFlipSeconds: number;
  setAutoFlipSeconds: (sec: number) => void;
  // Volume hardware keys
  enableVolumeKeys: boolean;
  setEnableVolumeKeys: (enable: boolean) => void;
}

const ReaderContext = createContext<ReaderContextType | undefined>(undefined);

export const ReaderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { syncReadingProgress, restoreReadingProgress } = useSync();
  const { showToast } = useToast();
  const [activeBook, setActiveBook] = useState<Book | null>(null);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);
  const [charOffset, setCharOffsetState] = useState<number>(0);
  const [isReaderOpen, setIsReaderOpen] = useState<boolean>(false);
  const [activeParagraphIndex, setActiveParagraphIndex] = useState<number | null>(null);
  const [isParagraphDrawerOpen, setIsParagraphDrawerOpen] = useState<boolean>(false);

  // Reading Mode: 'page' (左右仿真翻页) or 'scroll' (上下连续漫卷)
  const [readingMode, setReadingModeState] = useState<'page' | 'scroll'>(() => {
    const saved = localStorage.getItem('moxiang_reading_mode');
    return saved === 'scroll' ? 'scroll' : 'page';
  });

  // Settings
  const [fontSize, setFontSizeState] = useState<number>(() => {
    const saved = localStorage.getItem('moxiang_font_size');
    return saved ? parseInt(saved, 10) : 18;
  });

  const [lineHeight, setLineHeightState] = useState<number>(() => {
    const saved = localStorage.getItem('moxiang_line_height');
    return saved ? parseFloat(saved) : 1.95;
  });

  const [enableVolumeKeys, setEnableVolumeKeysState] = useState<boolean>(() => {
    const saved = localStorage.getItem('moxiang_volume_keys');
    return saved ? saved === 'true' : true;
  });

  const setReadingMode = (mode: 'page' | 'scroll') => {
    setReadingModeState(mode);
    localStorage.setItem('moxiang_reading_mode', mode);
  };

  const [isAmbiancePlaying, setIsAmbiancePlaying] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const ambianceNodesRef = useRef<{ oscs: OscillatorNode[]; gain: GainNode } | null>(null);

  const setFontSize = (size: number) => {
    setFontSizeState(size);
    localStorage.setItem('moxiang_font_size', String(size));
  };

  const setLineHeight = (lh: number) => {
    setLineHeightState(lh);
    localStorage.setItem('moxiang_line_height', String(lh));
  };

  const setEnableVolumeKeys = (en: boolean) => {
    setEnableVolumeKeysState(en);
    localStorage.setItem('moxiang_volume_keys', String(en));
  };

  const setCharOffset = (offset: number) => {
    setCharOffsetState(offset);
    if (activeBook && activeChapter) {
      const percentage = Math.min(
        100,
        Math.round((offset / Math.max(1, activeChapter.content.length)) * 100)
      );

      if (user) {
        // Full-featured periodic & instant sync to Firestore and local IndexedDB with offline queuing
        syncReadingProgress({
          userId: user.uid,
          bookId: activeBook.id,
          bookTitle: activeBook.title,
          coverUrl: activeBook.coverUrl,
          authorName: activeBook.authorName,
          chapterIndex: activeChapter.chapterIndex,
          chapterTitle: activeChapter.title,
          charOffset: offset,
          percentage,
        });
      } else {
        // Guest mode offline local cache
        saveLocalProgress({
          bookId: activeBook.id,
          bookTitle: activeBook.title,
          chapterId: activeChapter.id,
          chapterIndex: activeChapter.chapterIndex,
          chapterTitle: activeChapter.title,
          charOffset: offset,
          progressPercent: percentage,
          updatedAt: Date.now(),
        });
      }
    }
  };

  const openReader = async (book: Book, chapter?: Chapter, initialOffset: number = 0) => {
    setActiveBook(book);
    let targetOffset = initialOffset;

    if (initialOffset === 0) {
      // 1. Cross-device restoration from cloud Firestore
      if (user) {
        try {
          const cloud = await restoreReadingProgress(user.uid, book.id);
          if (cloud && (!chapter || cloud.lastReadChapterIndex === chapter.chapterIndex)) {
            targetOffset = cloud.charOffset || 0;
          }
        } catch (e) {
          console.warn('Could not restore cloud progress:', e);
        }
      }

      // 2. Fallback to local storage if cloud not yet retrieved
      if (targetOffset === 0) {
        const local = await getLocalProgress(book.id);
        if (local && (!chapter || local.chapterIndex === chapter.chapterIndex)) {
          targetOffset = local.charOffset;
        }
      }
    }

    if (chapter) {
      setActiveChapter(chapter);
    }
    setCharOffsetState(targetOffset);
    setIsReaderOpen(true);
  };

  const closeReader = () => {
    setIsReaderOpen(false);
  };

  const [isPiP, setIsPiP] = useState<boolean>(false);
  const [ambianceType, setAmbianceTypeState] = useState<AmbianceType>(() => {
    return (localStorage.getItem('moxiang_ambiance_type') as AmbianceType) || 'guqin';
  });
  const [customAudioUrl, setCustomAudioUrlState] = useState<string>(() => {
    return localStorage.getItem('moxiang_custom_audio') || '';
  });
  const [isAutoFlip, setIsAutoFlip] = useState<boolean>(false);
  const [autoFlipSeconds, setAutoFlipSecondsState] = useState<number>(() => {
    const s = localStorage.getItem('moxiang_autoflip_sec');
    return s ? parseInt(s, 10) : 15;
  });

  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const customAudioCleanupRef = useRef<(() => void) | null>(null);
  const ambianceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ambianceAttemptRef = useRef<number>(0);

  const [ambianceNotice, setAmbianceNotice] = useState<string | null>(null);
  const [isAmbianceFallback, setIsAmbianceFallback] = useState<boolean>(false);

  const cleanupCustomAudio = () => {
    if (customAudioCleanupRef.current) {
      try {
        customAudioCleanupRef.current();
      } catch {}
      customAudioCleanupRef.current = null;
    }
    if (customAudioRef.current) {
      try {
        customAudioRef.current.pause();
        customAudioRef.current.removeAttribute('src');
        customAudioRef.current.load();
      } catch {}
      customAudioRef.current = null;
    }
  };

  const cleanupSynthNodes = () => {
    if (ambianceTimerRef.current) {
      clearInterval(ambianceTimerRef.current);
      ambianceTimerRef.current = null;
    }
    if (ambianceNodesRef.current) {
      const nodes = ambianceNodesRef.current;
      ambianceNodesRef.current = null;
      try {
        nodes.gain.gain.linearRampToValueAtTime(
          0.0001,
          (audioCtxRef.current?.currentTime || 0) + 0.35
        );
      } catch {}
      setTimeout(() => {
        nodes.oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {}
        });
      }, 450);
    }
  };

  const togglePiP = () => {
    setIsPiP((prev) => !prev);
  };

  const setAmbianceType = (t: AmbianceType) => {
    setAmbianceTypeState(t);
    localStorage.setItem('moxiang_ambiance_type', t);
    setAmbianceNotice(null);
    setIsAmbianceFallback(false);
    if (isAmbiancePlaying) {
      stopAmbiance();
      setTimeout(() => {
        void startAmbiance(t);
      }, 120);
    }
  };

  const setCustomAudioUrl = (url: string) => {
    const trimmed = url.trim();
    cleanupCustomAudio();
    setCustomAudioUrlState(trimmed);
    localStorage.setItem('moxiang_custom_audio', trimmed);
  };

  const setAutoFlipSeconds = (sec: number) => {
    setAutoFlipSecondsState(sec);
    localStorage.setItem('moxiang_autoflip_sec', String(sec));
  };

  const stopAmbiance = () => {
    ambianceAttemptRef.current += 1;
    cleanupCustomAudio();
    cleanupSynthNodes();
    setIsAmbiancePlaying(false);
    setIsAmbianceFallback(false);
  };

  const playPentatonicPluck = (
    ctx: AudioContext,
    masterGain: GainNode,
    freq: number,
    decaySec: number = 3.0,
    volume: number = 0.04
  ) => {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(1800, freq * 3.5), now);

      // Natural soft attack & slow musical exponential decay (No buzzing, no noise)
      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(volume, now + 0.04);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);

      osc.connect(filter);
      filter.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(now);
      osc.stop(now + decaySec + 0.1);

      // Add gentle harmonic overtone for richness
      const overtone = ctx.createOscillator();
      const overtoneGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);
      overtoneGain.gain.setValueAtTime(0.0001, now);
      overtoneGain.gain.linearRampToValueAtTime(volume * 0.25, now + 0.03);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * 0.6);

      overtone.connect(filter);
      filter.connect(overtoneGain);
      overtoneGain.connect(masterGain);

      overtone.start(now);
      overtone.stop(now + decaySec + 0.1);
    } catch {}
  };

  const startSynthAmbiance = async (
    sound: Exclude<AmbianceType, 'custom'>,
    attemptId: number,
    options?: { fallbackReason?: string }
  ): Promise<boolean> => {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (!AudioContextClass) {
        const msg = '当前运行环境不支持内置 Web Audio 声景合成，不影响正常阅读。';
        setAmbianceNotice(msg);
        setIsAmbiancePlaying(false);
        showToast(msg, 'warning');
        return false;
      }

      const ctx = audioCtxRef.current || new AudioContextClass();
      audioCtxRef.current = ctx;

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      if (attemptId !== ambianceAttemptRef.current) {
        return false;
      }

      if (ctx.state !== 'running') {
        const msg = '音频播放被系统策略拦截，请轻触伴读按钮唤醒声音。';
        setAmbianceNotice(msg);
        setIsAmbiancePlaying(false);
        showToast(msg, 'info');
        return false;
      }

      cleanupSynthNodes();

      // Master output node
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.5);
      masterGain.connect(ctx.destination);

      ambianceNodesRef.current = { oscs: [], gain: masterGain };

      // Pentatonic Scale notes (F, G, A, C, D)
      const guqinPentatonic = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const templeBells = [146.83, 220.0, 293.66, 440.0];
      const bambooFlute = [329.63, 392.0, 440.0, 493.88, 587.33];
      const waterDrops = [880.0, 1046.5, 1174.66, 1318.51, 1567.98];

      let noteIndex = 0;
      const playNextTone = () => {
        if (!ambianceNodesRef.current) return;
        if (sound === 'guqin') {
          const freq = guqinPentatonic[noteIndex % guqinPentatonic.length];
          playPentatonicPluck(ctx, masterGain, freq, 3.2, 0.035);
          noteIndex = (noteIndex + 1 + Math.floor(Math.random() * 2)) % guqinPentatonic.length;
        } else if (sound === 'temple') {
          const freq = templeBells[noteIndex % templeBells.length];
          playPentatonicPluck(ctx, masterGain, freq, 4.5, 0.04);
          noteIndex = (noteIndex + 1) % templeBells.length;
        } else if (sound === 'bamboo') {
          const freq = bambooFlute[noteIndex % bambooFlute.length];
          playPentatonicPluck(ctx, masterGain, freq, 2.8, 0.025);
          noteIndex = (noteIndex + 1) % bambooFlute.length;
        } else if (sound === 'rain') {
          const freq = waterDrops[Math.floor(Math.random() * waterDrops.length)];
          playPentatonicPluck(ctx, masterGain, freq, 0.8, 0.018);
        }
      };

      playNextTone();

      const intervalMs = sound === 'rain' ? 1800 : sound === 'temple' ? 6000 : 4200;
      ambianceTimerRef.current = setInterval(playNextTone, intervalMs);

      if (options?.fallbackReason) {
        setIsAmbianceFallback(true);
        setAmbianceNotice(options.fallbackReason);
      } else {
        setIsAmbianceFallback(false);
        setAmbianceNotice(null);
      }

      setIsAmbiancePlaying(true);
      return true;
    } catch (err: unknown) {
      const errName = (err as { name?: string })?.name;
      const msg =
        errName === 'NotAllowedError'
          ? '浏览器拦截了自动伴读音频，请再次轻触伴读按钮启动。'
          : '音频声景初始化受限，已静默降级为纯阅读模式，不影响阅读。';
      setAmbianceNotice(msg);
      setIsAmbiancePlaying(false);
      showToast(msg, 'warning');
      return false;
    }
  };

  const startCustomAudio = async (
    rawUrl: string,
    attemptId: number
  ): Promise<boolean> => {
    const validation = validateCustomAudioUrl(rawUrl);
    if (!validation.valid) {
      const msg = validation.error || '外链音频无效，已回退为本地「古琴悠扬」离线声景。';
      setAmbianceNotice(msg);
      showToast(msg, 'warning');
      return startSynthAmbiance('guqin', attemptId, { fallbackReason: msg });
    }

    const isRemote =
      validation.normalizedUrl.startsWith('http://') ||
      validation.normalizedUrl.startsWith('https://');
    if (isRemote && typeof navigator !== 'undefined' && navigator.onLine === false) {
      const msg = '当前处于离线网络状态，无法播放外链音频流，已自动降级为本地「古琴悠扬」离线声景。';
      showToast(msg, 'warning');
      return startSynthAmbiance('guqin', attemptId, { fallbackReason: msg });
    }

    cleanupCustomAudio();
    cleanupSynthNodes();

    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.src = validation.normalizedUrl;
    customAudioRef.current = audio;

    let settled = false;
    let loadTimer: ReturnType<typeof setTimeout> | null = null;

    const detachListeners = () => {
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      audio.removeEventListener('error', handleRuntimeError);
      audio.removeEventListener('playing', handlePlaying);
    };

    const degradeToLocalSynth = (reason: string) => {
      if (attemptId !== ambianceAttemptRef.current) return;
      cleanupCustomAudio();
      showToast(reason, 'warning');
      void startSynthAmbiance('guqin', attemptId, { fallbackReason: reason });
    };

    const handlePlaying = () => {
      if (attemptId !== ambianceAttemptRef.current || settled) return;
      settled = true;
      if (loadTimer) {
        clearTimeout(loadTimer);
        loadTimer = null;
      }
      setIsAmbianceFallback(false);
      setAmbianceNotice(validation.warning || null);
      setIsAmbiancePlaying(true);
    };

    const handleRuntimeError = () => {
      if (attemptId !== ambianceAttemptRef.current) return;
      const reason =
        validation.warning ||
        '外链伴读音频加载失败（网络受限、跨域拦截或格式不受支持），已自动切换为本地「古琴悠扬」离线声景。';
      if (!settled) {
        settled = true;
        degradeToLocalSynth(reason);
      } else {
        degradeToLocalSynth('外链伴读音频流意外中断，已自动切回本地「古琴悠扬」离线声景。');
      }
    };

    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('error', handleRuntimeError);
    customAudioCleanupRef.current = detachListeners;

    try {
      await new Promise<void>((resolve, reject) => {
        loadTimer = setTimeout(() => {
          reject(new Error('AUDIO_LOAD_TIMEOUT'));
        }, 10000);

        audio
          .play()
          .then(() => {
            if (loadTimer) {
              clearTimeout(loadTimer);
              loadTimer = null;
            }
            resolve();
          })
          .catch((playErr) => {
            if (loadTimer) {
              clearTimeout(loadTimer);
              loadTimer = null;
            }
            reject(playErr);
          });
      });

      if (attemptId !== ambianceAttemptRef.current || customAudioRef.current !== audio) {
        return false;
      }

      settled = true;
      setIsAmbianceFallback(false);
      setAmbianceNotice(validation.warning || null);
      setIsAmbiancePlaying(true);
      if (validation.warning) {
        showToast(validation.warning, 'info');
      }
      return true;
    } catch (err: unknown) {
      if (attemptId !== ambianceAttemptRef.current) {
        return false;
      }
      const errObj = err as { name?: string; message?: string };
      cleanupCustomAudio();

      if (errObj?.name === 'NotAllowedError') {
        const msg = '当前设备禁止自动播放外链音频，请再次点击「开启伴读」触发。';
        setAmbianceNotice(msg);
        setIsAmbiancePlaying(false);
        showToast(msg, 'warning');
        return false;
      }

      const fallbackMsg =
        errObj?.message === 'AUDIO_LOAD_TIMEOUT'
          ? '外链音频加载超时（10秒无响应），已自动降级为本地「古琴悠扬」离线声景。'
          : validation.warning ||
            '外链伴读音频无法播放（网络受限或资源无效），已自动降级为本地「古琴悠扬」离线声景。';
      settled = true;
      showToast(fallbackMsg, 'warning');
      return startSynthAmbiance('guqin', attemptId, { fallbackReason: fallbackMsg });
    }
  };

  const startAmbiance = async (sound: AmbianceType = ambianceType): Promise<boolean> => {
    const attemptId = ++ambianceAttemptRef.current;
    if (sound === 'custom') {
      return startCustomAudio(customAudioUrl, attemptId);
    }
    cleanupCustomAudio();
    return startSynthAmbiance(sound, attemptId);
  };

  const loadAndPlayCustomAudio = async (rawUrl: string): Promise<boolean> => {
    const validation = validateCustomAudioUrl(rawUrl);
    if (!validation.valid) {
      const msg = validation.error || '请输入合法的音频直链。';
      setAmbianceNotice(msg);
      showToast(msg, 'warning');
      return false;
    }

    setCustomAudioUrl(validation.normalizedUrl);
    setAmbianceTypeState('custom');
    localStorage.setItem('moxiang_ambiance_type', 'custom');
    const attemptId = ++ambianceAttemptRef.current;
    return startCustomAudio(validation.normalizedUrl, attemptId);
  };

  const toggleAmbiance = () => {
    if (isAmbiancePlaying) {
      stopAmbiance();
    } else {
      void startAmbiance();
    }
  };

  useEffect(() => {
    return () => {
      stopAmbiance();
    };
  }, []);

  return (
    <ReaderContext.Provider
      value={{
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
        openReader,
        closeReader,
        isPiP,
        setIsPiP,
        togglePiP,
        activeParagraphIndex,
        setActiveParagraphIndex,
        isParagraphDrawerOpen,
        setIsParagraphDrawerOpen,
        isAmbiancePlaying,
        toggleAmbiance,
        ambianceType,
        setAmbianceType,
        customAudioUrl,
        setCustomAudioUrl,
        loadAndPlayCustomAudio,
        ambianceNotice,
        isAmbianceFallback,
        isAutoFlip,
        setIsAutoFlip,
        autoFlipSeconds,
        setAutoFlipSeconds,
        enableVolumeKeys,
        setEnableVolumeKeys,
      }}
    >
      {children}
    </ReaderContext.Provider>
  );
};

export function useReader() {
  const context = useContext(ReaderContext);
  if (!context) {
    throw new Error('useReader must be used within ReaderProvider');
  }
  return context;
}
