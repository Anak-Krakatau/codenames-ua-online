import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Check, Clock, BookOpen, RotateCcw, Play } from 'lucide-react';
import type { RoomSettings, RoomStateView, WordPackId } from '@shared/types';

interface SettingsModalProps {
  open: boolean;
  room: RoomStateView;
  isHost: boolean;
  onClose: () => void;
  onSaveSettings: (settings: Partial<RoomSettings>) => void;
  onStartNewRound: (resetRoles: boolean) => void;
}

const TIMER_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: 'Вимкнено' },
  { value: 60, label: '60 сек' },
  { value: 90, label: '90 сек' },
  { value: 120, label: '120 сек' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  room,
  isHost,
  onClose,
  onSaveSettings,
  onStartNewRound,
}) => {
  const [selectedPacks, setSelectedPacks] = useState<WordPackId[]>(
    room.settings.selectedPacks
  );
  const [customWordsText, setCustomWordsText] = useState(
    room.settings.customWordsText
  );
  const [timerSeconds, setTimerSeconds] = useState<number | null>(
    room.settings.timerSeconds
  );

  // Sync draft state when modal opens (or live for read-only non-hosts)
  // so incoming room:state updates (e.g. a new player joining) never wipe unsaved host changes.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if ((open && !wasOpenRef.current) || (open && !isHost)) {
      setSelectedPacks(room.settings.selectedPacks);
      setCustomWordsText(room.settings.customWordsText);
      setTimerSeconds(room.settings.timerSeconds);
    }
    wasOpenRef.current = open;
  }, [open, isHost, room.settings]);

  const customWordCount = useMemo(() => {
    if (!customWordsText.trim()) return 0;
    const unique = new Set(
      customWordsText
        .split(/[\n,;]+/g)
        .map((w) => w.trim().toLocaleLowerCase('uk-UA'))
        .filter((w) => w.length >= 2 && w.length <= 28)
    );
    return unique.size;
  }, [customWordsText]);

  const totalEstimatedWords = useMemo(() => {
    const fromPacks = room.availablePacks
      .filter((p) => selectedPacks.includes(p.id))
      .reduce((acc, p) => acc + p.wordCount, 0);
    return fromPacks + customWordCount;
  }, [room.availablePacks, selectedPacks, customWordCount]);

  if (!open) return null;

  const togglePack = (id: WordPackId) => {
    if (!isHost) return;
    setSelectedPacks((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    onSaveSettings({
      selectedPacks,
      customWordsText,
      timerSeconds,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden border-white/15 animate-cardPop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              Налаштування кімнати
            </h3>
            <p className="text-xs text-slate-400">
              {isHost
                ? 'Обери тематичні словники, кастомні слова та таймер'
                : 'Перегляд поточних налаштувань (змінювати може лише хост)'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Word Packs */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-300">
                <BookOpen className="w-3.5 h-3.5 text-neonBlue-400" />
                Тематичні словники (можна міксувати)
              </span>
              <span
                className={`text-xs font-mono ${
                  totalEstimatedWords < 25 ? 'text-neonRed-400' : 'text-emerald-400'
                }`}
              >
                ~{totalEstimatedWords} слів
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {room.availablePacks.map((pack) => {
                const active = selectedPacks.includes(pack.id);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => togglePack(pack.id)}
                    className={`text-left rounded-xl p-3 border transition ${
                      active
                        ? 'bg-neonBlue-500/15 border-neonBlue-400/60 shadow-neon-blue'
                        : 'bg-obsidian-950/60 border-white/10 hover:border-white/25'
                    } disabled:cursor-default`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                            pack.id === 'vulgar'
                              ? 'bg-purple-500/30 text-purple-200 border border-purple-400/40'
                              : pack.id === 'adult18'
                              ? 'bg-neonRed-500/25 text-neonRed-400'
                              : 'bg-white/10 text-neonBlue-400'
                          }`}
                        >
                          {pack.badge}
                        </span>
                        <span className="font-semibold text-sm text-white">
                          {pack.name}
                        </span>
                      </div>
                      {active && <Check className="w-4 h-4 text-neonBlue-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {pack.description} ({pack.wordCount})
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Words */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="custom-words"
                className="text-xs font-mono uppercase tracking-wider text-slate-300"
              >
                Кастомний список слів (через кому або новий рядок)
              </label>
              {customWordCount > 0 && (
                <span className="text-xs font-mono text-neonGold-400">
                  +{customWordCount} власних
                </span>
              )}
            </div>
            <textarea
              id="custom-words"
              rows={3}
              disabled={!isHost}
              value={customWordsText}
              onChange={(e) => setCustomWordsText(e.target.value)}
              placeholder="Наприклад: Борщ, Карпати, Бандера, Кіберспорт, Кав'ярня..."
              className="w-full rounded-xl bg-obsidian-950/85 border border-white/15 focus:border-neonBlue-400 p-3 text-xs text-white placeholder:text-slate-500 outline-none resize-y disabled:opacity-60"
            />
          </div>

          {/* Timer */}
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-300">
              <Clock className="w-3.5 h-3.5 text-neonGold-400" />
              Таймер на фазу ходу (підказка / відгадування)
            </span>
            <div className="grid grid-cols-4 gap-2">
              {TIMER_OPTIONS.map((opt) => {
                const active = timerSeconds === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    disabled={!isHost}
                    onClick={() => setTimerSeconds(opt.value)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      active
                        ? 'bg-neonGold-500/20 border-neonGold-400/70 text-neonGold-400'
                        : 'bg-obsidian-950/60 border-white/10 text-slate-300 hover:border-white/25'
                    } disabled:cursor-default`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Host round management */}
          {isHost && room.status !== 'lobby' && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Керування раундом
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveSettings({ selectedPacks, customWordsText, timerSeconds });
                    onStartNewRound(false);
                    onClose();
                  }}
                  className="btn-primary text-xs py-2.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Новий раунд (ті самі ролі)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveSettings({ selectedPacks, customWordsText, timerSeconds });
                    onStartNewRound(true);
                    onClose();
                  }}
                  className="btn-ghost text-xs py-2.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Новий раунд (нові Капітани)</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-obsidian-950/50 flex items-center justify-end gap-2">
          <button onClick={onClose} className="btn-ghost text-sm">
            {isHost ? 'Скасувати' : 'Закрити'}
          </button>
          {isHost && (
            <button
              onClick={handleSave}
              disabled={totalEstimatedWords < 25}
              className="btn-primary text-sm"
            >
              Зберегти налаштування
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
