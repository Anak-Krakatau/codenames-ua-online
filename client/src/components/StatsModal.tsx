import React, { useMemo } from 'react';
import { X, Crosshair, Bomb, Flame, BarChart3 } from 'lucide-react';
import type { PlayerStatsView } from '@shared/types';

interface StatsModalProps {
  open: boolean;
  stats: PlayerStatsView[];
  redWins: number;
  blueWins: number;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({
  open,
  stats,
  redWins,
  blueWins,
  onClose,
}) => {
  const awards = useMemo(() => {
    if (stats.length === 0) {
      return { sniper: null, sapper: null, streak: null };
    }

    const withMinReveals = stats.filter((s) => s.totalReveals >= 2);
    const sniperPool = withMinReveals.length > 0 ? withMinReveals : stats;
    const sniper = [...sniperPool].sort((a, b) => {
      const accA = a.correctReveals / a.totalReveals;
      const accB = b.correctReveals / b.totalReveals;
      if (accB !== accA) return accB - accA;
      return b.correctReveals - a.correctReveals;
    })[0];

    const sapperCandidates = stats.filter((s) => s.assassinHits > 0);
    const sapper =
      sapperCandidates.length > 0
        ? [...sapperCandidates].sort((a, b) => b.assassinHits - a.assassinHits)[0]
        : null;

    const streakCandidates = stats.filter((s) => s.bestStreak >= 2);
    const streak =
      streakCandidates.length > 0
        ? [...streakCandidates].sort(
            (a, b) => b.bestStreak - a.bestStreak || b.correctReveals - a.correctReveals
          )[0]
        : null;

    return { sniper, sapper, streak };
  }, [stats]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel rounded-2xl w-full max-w-xl max-h-[86dvh] flex flex-col border-white/15 animate-cardPop overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-neonGold-500/20 border border-neonGold-400/40 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-neonGold-400" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-base sm:text-lg text-white truncate">
                Статистика кімнати
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Рахунок серії:{' '}
                <span className="text-neonRed-400 font-bold">{redWins}</span> :{' '}
                <span className="text-neonBlue-400 font-bold">{blueWins}</span>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {stats.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">
              Статистика з’явиться, щойно гравці почнуть відкривати картки.
            </p>
          ) : (
            <>
              {/* Fun Awards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {awards.sniper && (
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/25 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>Снайпер</span>
                    </div>
                    <p className="font-display font-bold text-sm text-white truncate">
                      {awards.sniper.nickname}
                    </p>
                    <p className="text-[11px] text-emerald-200/80 font-mono">
                      {Math.round(
                        (awards.sniper.correctReveals / awards.sniper.totalReveals) * 100
                      )}
                      % ({awards.sniper.correctReveals}/{awards.sniper.totalReveals})
                    </p>
                  </div>
                )}

                {awards.streak && (
                  <div className="rounded-xl border border-neonGold-400/35 bg-amber-950/25 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-neonGold-400">
                      <Flame className="w-3.5 h-3.5" />
                      <span>Найкраща серія</span>
                    </div>
                    <p className="font-display font-bold text-sm text-white truncate">
                      {awards.streak.nickname}
                    </p>
                    <p className="text-[11px] text-amber-200/80 font-mono">
                      {awards.streak.bestStreak} підряд
                    </p>
                  </div>
                )}

                {awards.sapper && (
                  <div className="rounded-xl border border-purple-400/40 bg-purple-950/30 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-purple-300">
                      <Bomb className="w-3.5 h-3.5" />
                      <span>Сапер</span>
                    </div>
                    <p className="font-display font-bold text-sm text-white truncate">
                      {awards.sapper.nickname}
                    </p>
                    <p className="text-[11px] text-purple-200/80 font-mono">
                      ☠ Убивця ×{awards.sapper.assassinHits}
                    </p>
                  </div>
                )}
              </div>

              {/* Full Table */}
              <div className="rounded-xl border border-white/10 overflow-hidden bg-obsidian-950/60">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-mono uppercase text-slate-400 bg-white/5">
                      <th className="text-left py-2 px-3">Гравець</th>
                      <th className="text-center py-2 px-2">Точність</th>
                      <th className="text-center py-2 px-2">Серія</th>
                      <th className="text-center py-2 px-2">☠</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {stats.map((s) => {
                      const acc = Math.round((s.correctReveals / s.totalReveals) * 100);
                      return (
                        <tr key={s.playerId} className="hover:bg-white/5 transition">
                          <td className="py-2 px-3 font-medium text-slate-100">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  s.team === 'red'
                                    ? 'bg-neonRed-400'
                                    : s.team === 'blue'
                                    ? 'bg-neonBlue-400'
                                    : 'bg-slate-400'
                                }`}
                              />
                              <span className="truncate max-w-[140px]">{s.nickname}</span>
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-slate-200">
                            {acc}%{' '}
                            <span className="text-slate-500">
                              ({s.correctReveals}/{s.totalReveals})
                            </span>
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-neonGold-400">
                            {s.bestStreak}
                          </td>
                          <td className="py-2 px-2 text-center font-mono text-purple-300">
                            {s.assassinHits > 0 ? s.assassinHits : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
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
