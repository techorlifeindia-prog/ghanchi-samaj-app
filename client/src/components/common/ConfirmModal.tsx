// [GSA-COM-F-CM-01: Reusable Global Confirmation Modal]
import React from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type ConfirmVariant = 'delete' | 'save' | 'info';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDestructive?: boolean;
  variant?: ConfirmVariant;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmText,
  cancelText,
  onConfirm,
  onCancel,
  isDestructive = true,
  variant,
}) => {
  if (!isOpen) return null;

  const mode: ConfirmVariant = variant || (isDestructive ? 'delete' : 'info');

  const iconStyle =
    mode === 'save'
      ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
      : mode === 'delete'
        ? 'bg-rose-100 text-rose-600 border border-rose-200'
        : 'bg-blue-100 text-blue-600 border border-blue-200';

  const confirmBtnStyle =
    mode === 'save'
      ? 'ios-btn-gold text-slate-950 border border-amber-300 hover:brightness-105'
      : mode === 'delete'
        ? 'bg-rose-600 text-white hover:bg-rose-700'
        : 'bg-blue-600 text-white hover:bg-blue-700';

  return createPortal(
    <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="ios-glass-card w-full max-w-sm bg-white/95 p-6 shadow-2xl rounded-3xl border border-amber-200/80 animate-in zoom-in-95 duration-200">
        <div className="flex justify-center mb-3.5">
          <div className={`p-3 rounded-full shadow-xs ${iconStyle}`}>
            {mode === 'save' ? (
              <CheckCircle2 className="w-7 h-7" />
            ) : mode === 'delete' ? (
              <AlertTriangle className="w-7 h-7" />
            ) : (
              <Info className="w-7 h-7" />
            )}
          </div>
        </div>

        <h3 className="text-base sm:text-lg font-black text-slate-900 text-center mb-1.5">{title}</h3>
        <p className="text-xs font-medium text-slate-600 text-center mb-5 leading-relaxed">{message}</p>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className={`flex-1 py-2.5 rounded-xl font-black text-xs shadow-md transition-all active:scale-95 ${confirmBtnStyle}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
