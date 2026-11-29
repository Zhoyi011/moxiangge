/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
}

interface ToastContextType {
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  showConfirm: (options: ConfirmDialogOptions) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3800);
  };

  const showConfirm = (options: ConfirmDialogOptions) => {
    setConfirmDialog(options);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast, showConfirm }}>
      {children}

      {/* Floating Ancient Ink Toasts */}
      <div className="fixed top-[max(1.25rem,env(safe-area-inset-top,0px))] right-[max(1rem,env(safe-area-inset-right,0px))] left-[max(1rem,env(safe-area-inset-left,0px))] sm:left-auto z-[99999] flex flex-col space-y-2.5 max-w-sm pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`pointer-events-auto p-3.5 rounded-xl border shadow-xl flex items-start space-x-2.5 transition-all animate-in slide-in-from-top-3 duration-200 ${
              t.type === 'success'
                ? 'bg-[#F2EFE5] dark:bg-[#1A201A] border-emerald-500/50 text-emerald-800 dark:text-emerald-300'
                : t.type === 'error'
                ? 'bg-[#FDF2F2] dark:bg-[#261A1A] border-red-500/50 text-red-800 dark:text-red-300'
                : t.type === 'warning'
                ? 'bg-[#FFFBEB] dark:bg-[#2B2312] border-amber-500/50 text-amber-800 dark:text-amber-300'
                : 'bg-[#F8F5EC] dark:bg-[#1D2126] border-[#D4AF37]/50 text-[#2C2C2C] dark:text-[#E2DFD8]'
            }`}
            style={{ fontFamily: 'var(--moxiang-font-family)' }}
          >
            <div className="shrink-0 mt-0.5">
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : t.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
              ) : t.type === 'warning' ? (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <Info className="w-4 h-4 text-[#D4AF37]" />
              )}
            </div>
            <div className="flex-1 text-xs leading-relaxed font-medium">
              {t.message}
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-[#6B655C] hover:text-[#2C2C2C] dark:hover:text-white cursor-pointer ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Ancient Ink Scroll Confirmation Dialog (Zero window.confirm iframe hang) */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="w-full max-w-sm rounded-xl p-5 border-2 border-[#9B2C2C]/50 bg-[#F8F5EC] dark:bg-[#1D2126] shadow-2xl space-y-4"
            style={{ fontFamily: 'var(--moxiang-font-family)' }}
          >
            <div className="flex items-center space-x-2 text-[#9B2C2C] dark:text-[#E05D5D]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h4 className="text-base font-bold font-serif">{confirmDialog.title}</h4>
            </div>

            <p className="text-xs text-[#2C2C2C] dark:text-[#E2DFD8] leading-relaxed">
              {confirmDialog.message}
            </p>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[#E2DDD0] dark:border-[#2E343B]">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-3 py-1.5 rounded-lg border border-[#E2DDD0] dark:border-[#2E343B] text-xs text-[#6B655C] dark:text-[#9BA2AA] hover:bg-black/5 cursor-pointer"
              >
                {confirmDialog.cancelText || '取消'}
              </button>
              <button
                onClick={() => {
                  const cb = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  cb();
                }}
                className="px-4 py-1.5 rounded-lg bg-[#9B2C2C] hover:bg-[#822020] text-white text-xs font-serif tracking-wider shadow-xs cursor-pointer"
              >
                {confirmDialog.confirmText || '确凿无疑'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
