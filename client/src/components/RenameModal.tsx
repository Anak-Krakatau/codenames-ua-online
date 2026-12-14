import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';

interface RenameModalProps {
  open: boolean;
  currentNickname: string;
  onConfirm: (newNickname: string) => void;
  onCancel: () => void;
}

export const RenameModal: React.FC<RenameModalProps> = ({
  open,
  currentNickname,
  onConfirm,
  onCancel,
}) => {
  const [value, setValue] = useState(currentNickname);

  useEffect(() => {
    if (open) {
      setValue(currentNickname);
    }
  }, [open, currentNickname]);

  if (!open) return null;

  const trimmed = value.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed || trimmed.length > 20) return;
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="glass-panel rounded-2xl max-w-sm w-full p-5 space-y-4 border-white/15 animate-cardPop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-neonBlue-500/15 border border-neonBlue-400/30 flex items-center justify-center text-neonBlue-400 shrink-0">
              <Pencil className="w-4 h-4" />
            </div>
            <h3 className="font-display font-bold text-base text-white">
              Змінити нікнейм
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="rename-input"
              className="block text-xs font-mono uppercase tracking-wider text-slate-400"
            >
              Новий позивний (1–20 символів)
            </label>
            <input
              id="rename-input"
              type="text"
              maxLength={20}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Введи новий нік..."
              className="w-full rounded-xl bg-obsidian-950 border border-white/15 focus:border-neonBlue-400 focus:ring-2 focus:ring-neonBlue-500/25 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={onCancel} className="btn-ghost text-sm">
              Скасувати
            </button>
            <button
              type="submit"
              disabled={!trimmed || trimmed.length > 20}
              className="btn-primary text-sm"
            >
              Зберегти
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
