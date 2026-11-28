/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
  ShieldAlert,
  Trash2,
  Feather,
} from 'lucide-react';
import { Book, CooperationRequest, updateCooperationStatus } from '../services/db';
import { useToast } from '../context/ToastContext';

interface CooperationConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: CooperationRequest;
  authorBooks: Book[];
  authorName: string;
  onUpdated: () => void;
}

export const CooperationConfigModal: React.FC<CooperationConfigModalProps> = ({
  isOpen,
  onClose,
  request,
  authorBooks,
  authorName,
  onUpdated,
}) => {
  const { showToast, showConfirm } = useToast();

  const [selectedBookIds, setSelectedBookIds] = useState<string[]>(
    request.assignedBookIds || (authorBooks.length > 0 ? [authorBooks[0].id] : [])
  );
  const [canEditChapters, setCanEditChapters] = useState<boolean>(
    request.canEditChapters !== undefined ? request.canEditChapters : true
  );
  const [canManageDrafts, setCanManageDrafts] = useState<boolean>(
    request.canManageDrafts !== undefined ? request.canManageDrafts : true
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  if (!isOpen) return null;

  const toggleBook = (bId: string) => {
    setSelectedBookIds((prev) =>
      prev.includes(bId) ? prev.filter((id) => id !== bId) : [...prev, bId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBookIds.length === 0) {
      showToast('请至少选定一部允许文友协同编修的书籍', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const assignedTitles = authorBooks
        .filter((b) => selectedBookIds.includes(b.id))
        .map((b) => b.title);

      await updateCooperationStatus(request.id, 'accepted', {
        assignedBookIds: selectedBookIds,
        assignedBookTitles: assignedTitles,
        canEditChapters,
        canManageDrafts,
        recipientId: request.readerId,
        authorName,
      });

      showToast(`已成功结盟！已授权「${request.readerName}」协同编修 ${selectedBookIds.length} 部作品。`, 'success');
      onUpdated();
      onClose();
    } catch (err: any) {
      console.error('Cooperation config error:', err);
      showToast('结盟授权失败：' + (err.message || '系统错误'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelCooperation = () => {
    showConfirm({
      title: '解除文友协编盟约',
      message: `确定要解除与文友「${request.readerName}」的合作盟约吗？解除后该文友将不再拥有协编此作品的权限。`,
      confirmText: '确认解除',
      onConfirm: async () => {
        setIsCancelling(true);
        try {
          await updateCooperationStatus(request.id, 'cancelled', {
            recipientId: request.readerId,
            authorName,
          });
          showToast(`已正式解除与「${request.readerName}」的文墨盟约`, 'info');
          onUpdated();
          onClose();
        } catch (err: any) {
          console.error('Cancel cooperation error:', err);
          showToast('解除合作失败：' + (err.message || '系统错误'), 'error');
        } finally {
          setIsCancelling(false);
        }
      },
    });
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg rounded-2xl shadow-2xl border-2 border-[#D4AF37]/50 overflow-hidden bg-[#F8F5EC] dark:bg-[#1a1c1e] text-[#1D2126] dark:text-[#E2E8F0] font-serif"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-[#D4AF37]/30 flex items-center justify-between bg-[#F2EDE2] dark:bg-[#202428]">
            <div className="flex items-center space-x-2">
              <span className="w-6 h-6 rounded bg-[#9B2C2C] text-[#F8F5EC] text-xs font-serif font-black flex items-center justify-center shadow-xs">
                盟
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#9B2C2C] dark:text-[#E05D5D]">
                  文友结盟 · 自定义授权协编书目
                </h3>
                <p className="text-[11px] opacity-70">
                  与墨客【{request.readerName}】共执文笔，协同撰书
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
            {/* Request Message Preview */}
            <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-[#D4AF37]/30">
              <div className="text-[11px] font-bold text-[#6B655C] dark:text-[#9BA2AA] mb-1">
                文友来札附信：
              </div>
              <p className="italic leading-relaxed opacity-85">
                “{request.message}”
              </p>
            </div>

            {/* Book Selection Checkboxes */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-bold text-[#2C2C2C] dark:text-[#E2DFD8]">
                  请勾选允许该文友协助编修的书籍作品：
                </label>
                <span className="text-[11px] opacity-60">
                  已选 {selectedBookIds.length} 部
                </span>
              </div>

              {authorBooks.length === 0 ? (
                <div className="p-4 text-center text-xs opacity-60 rounded-xl border border-dashed border-stone-300 dark:border-stone-700">
                  您名下暂无已创建作品，请先创建书籍后再授权合作。
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-2 pr-1 no-scrollbar">
                  {authorBooks.map((b) => {
                    const isChecked = selectedBookIds.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        onClick={() => toggleBook(b.id)}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                          isChecked
                            ? 'border-[#9B2C2C] bg-[#9B2C2C]/5 dark:bg-[#9B2C2C]/15 font-bold shadow-xs'
                            : 'border-stone-300 dark:border-stone-700 hover:bg-black/5 dark:hover:bg-white/5 opacity-80'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 truncate">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            className="w-4 h-4 accent-[#9B2C2C] cursor-pointer"
                          />
                          <BookOpen className="w-4 h-4 text-[#9B2C2C] shrink-0" />
                          <div className="truncate">
                            <span className="truncate text-xs block">{b.title}</span>
                            <span className="text-[10px] opacity-60 block">
                              {b.category} · {b.chapterCount || 0} 章
                            </span>
                          </div>
                        </div>

                        {isChecked && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#9B2C2C] text-white">
                            已授权
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Permissions Toggles */}
            <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 space-y-2">
              <span className="font-bold text-[#6B655C] dark:text-[#9BA2AA] block mb-1">
                细部协作权限配置：
              </span>

              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <span className="font-bold block">允许撰写与修改章节正文</span>
                  <span className="text-[10px] opacity-60 block">协作者可进入章节编辑器录入正文</span>
                </div>
                <input
                  type="checkbox"
                  checked={canEditChapters}
                  onChange={(e) => setCanEditChapters(e.target.checked)}
                  className="w-4 h-4 accent-[#9B2C2C]"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-1 border-t border-black/5 dark:border-white/5">
                <div>
                  <span className="font-bold block">允许草稿箱暂存与阅览</span>
                  <span className="text-[10px] opacity-60 block">协作者可查看或保存未发布的构思草稿</span>
                </div>
                <input
                  type="checkbox"
                  checked={canManageDrafts}
                  onChange={(e) => setCanManageDrafts(e.target.checked)}
                  className="w-4 h-4 accent-[#9B2C2C]"
                />
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-[#D4AF37]/30">
              {request.status === 'accepted' ? (
                <button
                  type="button"
                  onClick={handleCancelCooperation}
                  disabled={isCancelling}
                  className="px-3.5 py-2 rounded-xl border border-red-400 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-serif flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isCancelling ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>正在解除盟约...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>解除文友合作</span>
                    </>
                  )}
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  暂留
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || selectedBookIds.length === 0}
                  className="px-5 py-2 rounded-xl bg-[#9B2C2C] hover:bg-[#802323] text-white text-xs font-bold shadow-md hover:shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>立盟授权中...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {request.status === 'accepted' ? '保存授权变更' : '立定盟约并授权'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
