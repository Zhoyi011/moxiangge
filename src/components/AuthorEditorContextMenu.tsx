/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Copy,
  Scissors,
  Clipboard,
  Sparkles,
  Check,
  X,
  Loader2,
  FileText,
  Feather,
  Wand2,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { formatApiNetworkError, parseApiErrorMessage, resolveApiUrl } from '../utils/apiBase';
import { copyTextWithFallback } from '../utils/clipboard';

export { copyTextWithFallback };

export interface ContextMenuPosition {
  x: number;
  y: number;
}

export interface QuickAiRequest {
  promptType: string;
  typeLabel: string;
  text: string;
  requestId: number;
}

interface AuthorEditorContextMenuProps {
  position: ContextMenuPosition | null;
  selectedText: string;
  quickAiRequest?: QuickAiRequest | null;
  onClose: () => void;
  onApplyMarkdown: (prefix: string, suffix?: string) => void;
  onReplaceSelectedText: (newText: string) => void;
  onSelectAll?: () => void;
}

export const AuthorEditorContextMenu: React.FC<AuthorEditorContextMenuProps> = ({
  position,
  selectedText,
  quickAiRequest,
  onClose,
  onApplyMarkdown,
  onReplaceSelectedText,
  onSelectAll,
}) => {
  const { showToast } = useToast();
  const menuRef = useRef<HTMLDivElement>(null);
  const lastHandledQuickIdRef = useRef<number>(0);

  // AI Diff Preview state
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    original: string;
    suggested: string;
    explanation: string;
    type: string;
  } | null>(null);

  // Close when clicking or tapping outside (supports both mouse and touch screens)
  useEffect(() => {
    if (!position) return;
    const handleOutsidePointer = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', handleOutsidePointer);
    return () => window.removeEventListener('pointerdown', handleOutsidePointer);
  }, [position, onClose]);

  // 1. Basic Clipboard Handlers
  const handleCopy = async () => {
    if (!selectedText) {
      showToast('未选中任何文字', 'warning');
      return;
    }
    const ok = await copyTextWithFallback(selectedText);
    if (ok) {
      showToast('已复制选中文本至剪贴板', 'success');
      onClose();
    } else {
      showToast('当前环境剪贴板写入受限，请使用系统长按复制或 Ctrl+C / Cmd+C', 'warning');
    }
  };

  const handleCut = async () => {
    if (!selectedText) {
      showToast('未选中任何文字', 'warning');
      return;
    }
    const ok = await copyTextWithFallback(selectedText);
    if (ok) {
      onReplaceSelectedText('');
      showToast('已剪切选中文本', 'success');
      onClose();
    } else {
      showToast('当前环境剪贴板写入受限，已保留原文本未删除', 'warning');
    }
  };

  const handlePaste = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      showToast('当前浏览器/WebView 安全策略不支持直接读取剪贴板，请在编辑框内长按选择「粘贴」或按 Ctrl+V / Cmd+V', 'info');
      onClose();
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onReplaceSelectedText(text);
        showToast('已粘贴内容', 'success');
        onClose();
      } else {
        showToast('剪贴板暂无可粘贴的文字内容', 'info');
      }
    } catch {
      showToast('剪贴板读取权限受限，请在编辑框内长按「粘贴」或使用 Ctrl+V / Cmd+V', 'info');
      onClose();
    }
  };

  // 2. AI Polish & Assistant Call
  const handleAiAction = async (promptType: string, typeLabel: string, overrideText?: string) => {
    const targetText = overrideText ?? selectedText;
    if (!targetText.trim()) {
      showToast('请先选中一段小说正文文字，方可进行 AI 审校润色', 'warning');
      return;
    }

    setIsAiLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/ai/polish'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: targetText,
          promptType,
        }),
      });

      if (!res.ok) {
        const message = await parseApiErrorMessage(res, 'AI 翰林审校服务异常');
        throw new Error(message);
      }

      const data = await res.json();
      setAiSuggestion({
        original: targetText,
        suggested: data.suggestedText || targetText,
        explanation: data.explanation || '修饰文笔韵味与遣词造句。',
        type: typeLabel,
      });
    } catch (err: unknown) {
      console.error('AI polish request error:', err);
      const message = formatApiNetworkError(err, 'AI 翰林审校暂时繁忙');
      showToast(message, 'error');
      onClose();
    } finally {
      setIsAiLoading(false);
    }
  };

  // Trigger AI directly from touch/selection floating toolbar
  useEffect(() => {
    if (
      quickAiRequest &&
      quickAiRequest.requestId > 0 &&
      quickAiRequest.requestId !== lastHandledQuickIdRef.current
    ) {
      lastHandledQuickIdRef.current = quickAiRequest.requestId;
      void handleAiAction(quickAiRequest.promptType, quickAiRequest.typeLabel, quickAiRequest.text);
    }
  }, [quickAiRequest]);

  if (!position && !isAiLoading && !aiSuggestion) return null;

  // Screen boundary detection to keep menu within viewport on desktop & touch devices
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 375;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 667;
  const menuWidth = Math.min(240, Math.max(200, viewportW - 24));
  const menuHeight = Math.min(380, Math.max(220, viewportH - 24));
  const posX = position ? Math.max(12, Math.min(position.x, viewportW - menuWidth - 12)) : 12;
  const posY = position ? Math.max(12, Math.min(position.y, viewportH - menuHeight - 12)) : 12;

  return (
    <>
      {/* Context Menu Dropdown (Google Docs / Ink Stone Style) */}
      {position && (
      <motion.div
        ref={menuRef}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.12 }}
        className="fixed z-50 w-60 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl bg-[#F8F5EC] dark:bg-[#1C2025] border-2 border-[#D4AF37]/50 shadow-2xl text-[#1D2126] dark:text-[#E2E8F0] font-serif text-xs py-1.5 select-none divide-y divide-black/5 dark:divide-white/5"
        style={{ left: posX, top: posY }}
      >
        {/* Menu Header with Stamp */}
        <div className="px-3 py-1.5 flex items-center justify-between text-[11px] opacity-75 font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
          <span className="flex items-center gap-1">
            <Feather className="w-3.5 h-3.5" />
            墨客执笔 · 快捷检阅
          </span>
          <span className="text-[10px] font-mono opacity-60">
            {selectedText ? `${selectedText.length} 字` : '未选字'}
          </span>
        </div>

        {/* 1. Basic Clipboard Tools */}
        <div className="py-1">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5 text-stone-500" />
              <span>拷贝 (Copy)</span>
            </span>
            <span className="text-[10px] opacity-50 font-mono">Ctrl+C</span>
          </button>

          <button
            type="button"
            onClick={handleCut}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span className="flex items-center gap-2">
              <Scissors className="w-3.5 h-3.5 text-stone-500" />
              <span>剪切 (Cut)</span>
            </span>
            <span className="text-[10px] opacity-50 font-mono">Ctrl+X</span>
          </button>

          <button
            type="button"
            onClick={handlePaste}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-left"
          >
            <span className="flex items-center gap-2">
              <Clipboard className="w-3.5 h-3.5 text-stone-500" />
              <span>粘贴 (Paste)</span>
            </span>
            <span className="text-[10px] opacity-50 font-mono">Ctrl+V</span>
          </button>

          {onSelectAll && (
            <button
              type="button"
              onClick={() => {
                onSelectAll();
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-left"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-stone-500" />
                <span>全选全篇 (Select All)</span>
              </span>
              <span className="text-[10px] opacity-50 font-mono">Ctrl+A</span>
            </button>
          )}
        </div>

        {/* 2. Markdown Transformation Tools */}
        <div className="py-1">
          <div className="px-3 py-1 text-[10px] opacity-60 font-bold uppercase tracking-wider">
            排版标记 (Markdown)
          </div>

          <button
            type="button"
            onClick={() => {
              onApplyMarkdown('**', '**');
              onClose();
            }}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span>加粗强调 (**选文**)</span>
            <span className="font-bold">B</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onApplyMarkdown('*', '*');
              onClose();
            }}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span>斜体风骨 (*选文*)</span>
            <span className="italic">I</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onApplyMarkdown('> ');
              onClose();
            }}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span>古籍引文块 (&gt; 选文)</span>
            <span>”</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onApplyMarkdown('### ');
              onClose();
            }}
            disabled={!selectedText}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer text-left"
          >
            <span>章回小节标头 (### 选文)</span>
            <span>H3</span>
          </button>
        </div>

        {/* 3. AI Assistant & Polish Tools (Gemini 3.8 Flash) */}
        <div className="py-1 bg-[#D4AF37]/5 dark:bg-[#D4AF37]/10">
          <div className="px-3 py-1 text-[10px] text-[#9B2C2C] dark:text-[#E05D5D] font-bold flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              AI 翰林修撰润色
            </span>
            <span className="text-[9px] px-1 rounded bg-[#9B2C2C]/10">Gemini 3.8</span>
          </div>

          <button
            type="button"
            onClick={() => handleAiAction('polish', '文风润色雕琢')}
            disabled={!selectedText || isAiLoading}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#9B2C2C]/10 text-left disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span>🌸</span>
              <span>典雅古风润色</span>
            </span>
            <span className="text-[10px] opacity-60">遣词雕琢</span>
          </button>

          <button
            type="button"
            onClick={() => handleAiAction('grammar', '错别字语病纠谬')}
            disabled={!selectedText || isAiLoading}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#9B2C2C]/10 text-left disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span>🔍</span>
              <span>语病错字纠谬</span>
            </span>
            <span className="text-[10px] opacity-60">严谨校对</span>
          </button>

          <button
            type="button"
            onClick={() => handleAiAction('expand', '段落意境深化扩写')}
            disabled={!selectedText || isAiLoading}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#9B2C2C]/10 text-left disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span>🌿</span>
              <span>意境深化扩写</span>
            </span>
            <span className="text-[10px] opacity-60">丰富细节</span>
          </button>

          <button
            type="button"
            onClick={() => handleAiAction('condense', '删繁去赘精简')}
            disabled={!selectedText || isAiLoading}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#9B2C2C]/10 text-left disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span>⚡</span>
              <span>文墨精炼提速</span>
            </span>
            <span className="text-[10px] opacity-60">去冗留精</span>
          </button>

          <button
            type="button"
            onClick={() => handleAiAction('rhyme', '诗词声律意象检视')}
            disabled={!selectedText || isAiLoading}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[#9B2C2C]/10 text-left disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <span>🎵</span>
              <span>诗词声律意象</span>
            </span>
            <span className="text-[10px] opacity-60">平仄韵脚</span>
          </button>
        </div>
      </motion.div>
      )}

      {/* AI Processing Floating Spinner Toast */}
      {isAiLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="p-5 rounded-2xl bg-[#F8F5EC] dark:bg-[#1C2025] border-2 border-[#D4AF37] shadow-2xl flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#9B2C2C]" />
            <p className="text-sm font-serif font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
              AI 翰林学士正研墨校阅选文...
            </p>
            <p className="text-xs opacity-70 font-serif">
              运用 Gemini 3.8 进行典雅词藻推敲与语病纠谬
            </p>
          </div>
        </div>
      )}

      {/* AI Suggestion Diff / Review Card Modal */}
      <AnimatePresence>
        {aiSuggestion && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none"
            onClick={() => setAiSuggestion(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-xl rounded-2xl shadow-2xl border-2 border-[#D4AF37] overflow-hidden bg-[#F8F5EC] dark:bg-[#1a1c1e] text-[#1D2126] dark:text-[#E2E8F0] font-serif"
            >
              {/* Header */}
              <div className="px-5 py-3.5 border-b border-[#D4AF37]/40 flex items-center justify-between bg-[#F2EDE2] dark:bg-[#202428]">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded bg-[#9B2C2C] text-[#F8F5EC] text-xs font-serif font-black flex items-center justify-center shadow-xs">
                    修
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                      AI 翰林修撰提议 · {aiSuggestion.type}
                    </h3>
                    <p className="text-[11px] opacity-70">
                      斟酌字句，原貌与润色对比如下：
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setAiSuggestion(null)}
                  className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4 text-xs">
                {/* Original */}
                <div>
                  <span className="block font-bold text-[#6B655C] dark:text-[#9BA2AA] mb-1">
                    【原作者手笔】：
                  </span>
                  <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-stone-300 dark:border-stone-700 leading-relaxed max-h-32 overflow-y-auto italic">
                    {aiSuggestion.original}
                  </div>
                </div>

                {/* Suggested */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-[#9B2C2C] dark:text-[#E05D5D] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                      【AI 润色推敲】：
                    </span>
                    <span className="text-[10px] opacity-60">
                      共 {aiSuggestion.suggested.length} 字
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#9B2C2C]/5 dark:bg-[#9B2C2C]/15 border-2 border-[#9B2C2C]/40 leading-relaxed max-h-48 overflow-y-auto text-sm text-[#1D2126] dark:text-stone-100 font-bold">
                    {aiSuggestion.suggested}
                  </div>
                </div>

                {/* Explanation */}
                <div className="p-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[11px] leading-relaxed">
                  <span className="font-bold text-[#8E6C0C] dark:text-[#F3E5AB] block mb-0.5">
                    修撰理由与考量：
                  </span>
                  <p className="opacity-85">{aiSuggestion.explanation}</p>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#D4AF37]/30">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextWithFallback(aiSuggestion.suggested);
                      if (ok) {
                        showToast('已复制 AI 建议文本至剪贴板', 'success');
                      } else {
                        showToast('当前环境剪贴板写入受限，请手动选中上方文本复制', 'warning');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    仅复制建议
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAiSuggestion(null);
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    放弃改动
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onReplaceSelectedText(aiSuggestion.suggested);
                      showToast('已一键采纳 AI 翰林润色提议！', 'success');
                      setAiSuggestion(null);
                      onClose();
                    }}
                    className="px-5 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#802323] text-white text-xs font-bold shadow-md hover:shadow-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>一键采纳替换</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
