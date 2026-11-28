/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Book, Chapter } from '../services/db';
import { useAuth } from './AuthContext';
import { useSync } from './SyncContext';
import { saveLocalProgress, getLocalProgress } from '../services/offlineStorage';

export type AmbianceType = 'guqin' | 'rain' | 'bamboo' | 'temple' | 'custom';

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

  const togglePiP = () => {
    setIsPiP((prev) => !prev);
  };

  const setAmbianceType = (t: AmbianceType) => {
    setAmbianceTypeState(t);
    localStorage.setItem('moxiang_ambiance_type', t);
    if (isAmbiancePlaying) {
      // Restart with new soundscape
      stopAmbiance();
      setTimeout(() => startAmbiance(t), 200);
    }
  };

  const setCustomAudioUrl = (url: string) => {
    setCustomAudioUrlState(url);
    localStorage.setItem('moxiang_custom_audio', url);
  };

  const setAutoFlipSeconds = (sec: number) => {
    setAutoFlipSecondsState(sec);
    localStorage.setItem('moxiang_autoflip_sec', String(sec));
  };

  const ambianceTimerRef = useRef<any>(null);

  const stopAmbiance = () => {
    if (ambianceTimerRef.current) {
      clearInterval(ambianceTimerRef.current);
      ambianceTimerRef.current = null;
    }
    if (customAudioRef.current) {
      try {
        customAudioRef.current.pause();
      } catch {}
      customAudioRef.current = null;
    }
    if (ambianceNodesRef.current) {
      try {
        ambianceNodesRef.current.gain.gain.linearRampToValueAtTime(
          0.0001,
          (audioCtxRef.current?.currentTime || 0) + 0.4
        );
      } catch {}
      setTimeout(() => {
        ambianceNodesRef.current?.oscs.forEach((o) => {
          try {
            o.stop();
            o.disconnect();
          } catch {}
        });
        ambianceNodesRef.current = null;
      }, 500);
    }
    setIsAmbiancePlaying(false);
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

  const startAmbiance = (sound: AmbianceType = ambianceType) => {
    try {
      if (sound === 'custom' && customAudioUrl) {
        if (!customAudioRef.current) {
          customAudioRef.current = new Audio(customAudioUrl);
          customAudioRef.current.loop = true;
        }
        customAudioRef.current.play().catch((e) => console.warn('Custom audio playback blocked:', e));
        setIsAmbiancePlaying(true);
        return;
      }

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = audioCtxRef.current || new AudioContextClass();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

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
          // Delicate water droplet ping (zero white noise)
          const freq = waterDrops[Math.floor(Math.random() * waterDrops.length)];
          playPentatonicPluck(ctx, masterGain, freq, 0.8, 0.018);
        }
      };

      // Play initial soft tone
      playNextTone();

      // Schedule subsequent tranquil tones every 3-5 seconds (never harsh continuous buzzing!)
      const intervalMs = sound === 'rain' ? 1800 : sound === 'temple' ? 6000 : 4200;
      ambianceTimerRef.current = setInterval(playNextTone, intervalMs);

      setIsAmbiancePlaying(true);
    } catch (err) {
      console.warn('Audio synthesis not permitted without interaction:', err);
    }
  };

  const toggleAmbiance = () => {
    if (isAmbiancePlaying) {
      stopAmbiance();
    } else {
      startAmbiance();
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
