import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: 'red' | 'blue' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'primary',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const btnClass =
    confirmVariant === 'red'
      ? 'btn-red'
      : confirmVariant === 'blue'
      ? 'btn-blue'
      : 'btn-primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="glass-panel rounded-2xl max-w-sm w-full p-5 space-y-4 border-white/15 animate-cardPop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neonGold-500/15 border border-neonGold-400/30 flex items-center justify-center text-neonGold-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="font-display font-bold text-base text-white">{title}</h3>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{description}</p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button onClick={onCancel} className="btn-ghost text-sm">
            Скасувати
          </button>
          <button onClick={onConfirm} className={`${btnClass} text-sm`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
