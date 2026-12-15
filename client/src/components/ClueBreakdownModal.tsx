import React, { useMemo, useState } from 'react';
import { X, Brain, Check, Skull, Infinity as InfinityIcon, Target } from 'lucide-react';
import type { CardType, ClueBreakdownEntry, Team } from '@shared/types';

interface ClueBreakdownModalProps {
  open: boolean;
  entries: ClueBreakdownEntry[];
  onClose: () => void;
}

type TeamFilter = 'all' | Team;

function cardChipStyle(type: CardType): string {
  switch (type) {
    case 'red':
      return 'bg-neonRed-500/20 border-neonRed-400/50 text-rose-100';
    case 'blue':
      return 'bg-neonBlue-500/20 border-neonBlue-400/50 text-sky-100';
    case 'neutral':
      return 'bg-amber-300/15 border-amber-300/40 text-amber-100';
    case 'assassin':
      return 'bg-purple-600/35 border-purple-400/70 text-purple-100';
  }
}

function cardTypeLabel(type: CardType): string {
  switch (type) {
    case 'red':
      return 'Черв.';
    case 'blue':
      return 'Син.';
    case 'neutral':
      return 'Мирн.';
    case 'assassin':
      return 'Убивця';
  }
}

export const ClueBreakdownModal: React.FC<ClueBreakdownModalProps> = ({
  open,
  entries,
  onClose,
}) => {
  const [filter, setFilter] = useState<TeamFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.team === filter);
  }, [entries, filter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-2xl w-full max-w-2xl max-h-[86dvh] flex flex-col border-white/15 animate-cardPop overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center shrink-0">
              <Brain className="w-4 h-4 text-purple-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base sm:text-lg text-white truncate">
                Розбір асоціацій Капітанів
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Які слова задумував кожен Капітан і що відкрила команда
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Team filter tabs */}
        <div className="flex items-center gap-1.5 px-4 sm:px-5 py-2.5 border-b border-white/10 bg-obsidian-950/50">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition border ${
              filter === 'all'
                ? 'bg-white/15 border-white/30 text-white'
                : 'bg-white/5 border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Усі ходи ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('red')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition border ${
              filter === 'red'
                ? 'bg-neonRed-500/25 border-neonRed-400/50 text-neonRed-300'
                : 'bg-white/5 border-transparent text-slate-400 hover:text-neonRed-300'
            }`}
          >
            Червоні ({entries.filter((e) => e.team === 'red').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('blue')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition border ${
              filter === 'blue'
                ? 'bg-neonBlue-500/25 border-neonBlue-400/50 text-neonBlue-300'
                : 'bg-white/5 border-transparent text-slate-400 hover:text-neonBlue-300'
            }`}
          >
            Сині ({entries.filter((e) => e.team === 'blue').length})
          </button>
        </div>

        {/* Entries list */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {filtered.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">
              У цьому раунді ще не було підказок.
            </p>
          ) : (
            filtered.map((entry) => {
              const isRed = entry.team === 'red';
              const revealedSet = new Set(
                entry.revealedCards.map((c) => c.word.toLocaleLowerCase('uk-UA'))
              );
              const accentBorder = isRed
                ? 'border-neonRed-500/35 bg-neonRed-950/15'
                : 'border-neonBlue-500/35 bg-neonBlue-950/15';
              const badgeClass = isRed
                ? 'bg-neonRed-500/20 border-neonRed-400/40 text-neonRed-300'
                : 'bg-neonBlue-500/20 border-neonBlue-400/40 text-neonBlue-300';

              return (
                <div
                  key={entry.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${accentBorder}`}
                >
                  {/* Top row: Turn + Captain + Clue */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-mono text-slate-400">
                        #{entry.turnNumber}
                      </span>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-md border ${badgeClass}`}
                      >
                        {isRed ? 'Червоні' : 'Сині'}
                      </span>
                      <span className="text-xs font-medium text-slate-200 truncate">
                        {entry.spymasterNickname}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-sm sm:text-base text-white tracking-wide">
                        {entry.word}
                      </span>
                      <span
                        className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md font-mono font-bold text-xs border ${badgeClass}`}
                      >
                        {entry.count === 'unlimited' ? (
                          <InfinityIcon className="w-3.5 h-3.5" />
                        ) : (
                          entry.count
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Captain's intended words */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      <Target className="w-3 h-3 text-purple-300" />
                      <span>Задумані слова Капітана</span>
                    </div>

                    {entry.intendedWords.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {entry.intendedWords.map((word) => {
                          const wasGuessedThisTurn = revealedSet.has(
                            word.toLocaleLowerCase('uk-UA')
                          );
                          return (
                            <span
                              key={word}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold uppercase tracking-tight ${
                                wasGuessedThisTurn
                                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                                  : isRed
                                  ? 'bg-neonRed-500/15 border-neonRed-400/35 text-rose-100'
                                  : 'bg-neonBlue-500/15 border-neonBlue-400/35 text-sky-100'
                              }`}
                            >
                              {wasGuessedThisTurn && (
                                <Check className="w-3 h-3 text-emerald-400 stroke-[2.5]" />
                              )}
                              <span>{word}</span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Капітан не позначав задумані слова перед ходом
                      </p>
                    )}
                  </div>

                  {/* What the team actually revealed */}
                  <div className="space-y-1 pt-1 border-t border-white/5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Відкрито командою
                    </span>
                    {entry.revealedCards.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {entry.revealedCards.map((c, idx) => (
                          <span
                            key={`${c.word}-${idx}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-medium ${cardChipStyle(
                              c.type
                            )}`}
                          >
                            {c.type === 'assassin' && <Skull className="w-3 h-3" />}
                            <span className="uppercase font-semibold">{c.word}</span>
                            <span className="text-[10px] opacity-75">
                              ({cardTypeLabel(c.type)})
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">Жодного слова не відкрито</p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost text-xs sm:text-sm py-2 px-4"
          >
            Закрити
          </button>
        </div>
      </div>
    </div>
  );
};
