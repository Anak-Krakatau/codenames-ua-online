import React, { useState } from 'react';
import { Send, SkipForward, Play, Sparkles, Infinity as InfinityIcon, Bot } from 'lucide-react';
import type { ClueCount, PlayerView, RoomStateView } from '@shared/types';

interface ClueBarProps {
  room: RoomStateView;
  me: PlayerView | null;
  onSubmitClue: (word: string, count: ClueCount, intendedWords?: string[]) => void;
  onEndTurn: () => void;
  onStartGame: () => void;
  onOpenSettings: () => void;
}

const COUNT_OPTIONS: ClueCount[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 'unlimited'];

export const ClueBar: React.FC<ClueBarProps> = ({
  room,
  me,
  onSubmitClue,
  onEndTurn,
  onStartGame,
  onOpenSettings,
}) => {
  const [word, setWord] = useState('');
  const [count, setCount] = useState<ClueCount>(2);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);

  if (room.status === 'lobby') {
    const redCaptain =
      room.botSpymasters.red ||
      room.players.some((p) => p.team === 'red' && p.role === 'spymaster');
    const blueCaptain =
      room.botSpymasters.blue ||
      room.players.some((p) => p.team === 'blue' && p.role === 'spymaster');
    const missingCaptains = !redCaptain || !blueCaptain;

    return (
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="w-4 h-4 text-neonBlue-400" />
            <span>Лобі кімнати — оберіть команди та Капітанів</span>
          </div>
          <p className="text-xs text-slate-400">
            {missingCaptains
              ? 'Порада: призначте по 1 Капітану в кожну команду або увімкніть 🤖 Бота-Капітана для гри вдвох.'
              : 'Команди готові! Хост може запускати гру.'}
          </p>
        </div>

        {me?.isHost ? (
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onOpenSettings} className="btn-ghost text-xs sm:text-sm py-2">
              Словники ({room.settings.selectedPacks.length})
            </button>
            <button onClick={onStartGame} className="btn-primary text-xs sm:text-sm py-2 px-4">
              <Play className="w-4 h-4 fill-current" />
              <span>Почати гру</span>
            </button>
          </div>
        ) : (
          <div className="text-xs font-mono text-slate-400 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 self-start sm:self-center">
            Очікуємо старт від хоста...
          </div>
        )}
      </div>
    );
  }

  if (room.status === 'finished') {
    return null;
  }

  const isRed = room.currentTurn === 'red';
  const teamName = isRed ? 'Червоних' : 'Синіх';
  const accentBorder = isRed
    ? 'border-neonRed-500/45 shadow-neon-red'
    : 'border-neonBlue-500/45 shadow-neon-blue';
  const accentText = isRed ? 'text-neonRed-400' : 'text-neonBlue-400';
  const accentBadgeBg = isRed
    ? 'bg-neonRed-500/20 border-neonRed-400/40 text-neonRed-300'
    : 'bg-neonBlue-500/20 border-neonBlue-400/40 text-neonBlue-300';

  const isMyClueTurn =
    room.turnPhase === 'giving_clue' &&
    me?.role === 'spymaster' &&
    me.team === room.currentTurn;

  const isMyGuessTurn =
    room.turnPhase === 'guessing' &&
    me?.role === 'operative' &&
    me.team === room.currentTurn;

  const handleToggleTarget = (targetWord: string) => {
    setSelectedTargets((prev) => {
      const next = prev.includes(targetWord)
        ? prev.filter((w) => w !== targetWord)
        : [...prev, targetWord];
      if (next.length >= 1 && next.length <= 9) {
        setCount(next.length);
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim()) return;
    onSubmitClue(
      word.trim(),
      count,
      selectedTargets.length > 0 ? selectedTargets : undefined
    );
    setWord('');
    setSelectedTargets([]);
  };

  if (room.turnPhase === 'giving_clue') {
    if (isMyClueTurn) {
      return (
        <form
          onSubmit={handleSubmit}
          className={`glass-panel rounded-2xl p-3 sm:p-3.5 border ${accentBorder} space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-mono uppercase tracking-wider font-bold ${accentText}`}>
              Твій хід, Капітане ({isRed ? 'Червоні' : 'Сині'}) — введи підказку
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              maxLength={32}
              value={word}
              onChange={(e) => setWord(e.target.value.replace(/\s+/g, ''))}
              placeholder="Одне слово-підказка..."
              className="flex-1 rounded-xl bg-obsidian-950/90 border border-white/15 focus:border-white/40 px-3.5 py-2 text-sm sm:text-base font-semibold uppercase tracking-wide text-white placeholder:text-slate-500 placeholder:normal-case placeholder:font-normal outline-none"
            />

            <div className="flex items-center gap-1.5">
              {/* Count selector */}
              <select
                aria-label="Кількість слів"
                value={String(count)}
                onChange={(e) => {
                  const v = e.target.value;
                  setCount(v === 'unlimited' ? 'unlimited' : Number(v));
                }}
                className="rounded-xl bg-obsidian-950/90 border border-white/15 px-3 py-2 text-sm font-mono font-bold text-white outline-none focus:border-white/40"
              >
                {COUNT_OPTIONS.map((opt) => (
                  <option key={String(opt)} value={String(opt)} className="bg-obsidian-900">
                    {opt === 'unlimited' ? '∞' : opt}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={!word.trim()}
                className={`${isRed ? 'btn-red' : 'btn-blue'} py-2 px-4 text-sm shrink-0 flex-1 sm:flex-initial`}
              >
                <Send className="w-4 h-4" />
                <span>Дати підказку</span>
              </button>
            </div>
          </div>

          {/* Optional target word tags for post-game breakdown */}
          {(() => {
            const myTeamWords = room.cards
              .filter((c) => !c.revealed && c.type === room.currentTurn)
              .map((c) => c.word);
            if (myTeamWords.length === 0) return null;
            return (
              <div className="pt-1 border-t border-white/10 space-y-1.5">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Задумані слова (необов’язково — покажемо в розборі після гри):
                </span>
                <div className="flex flex-wrap gap-1">
                  {myTeamWords.map((w) => {
                    const active = selectedTargets.includes(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => handleToggleTarget(w)}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase border transition ${
                          active
                            ? isRed
                              ? 'bg-neonRed-500/35 border-neonRed-400 text-white'
                              : 'bg-neonBlue-500/35 border-neonBlue-400 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </form>
      );
    }

    const isBotThinking =
      room.aiThinkingTeam === room.currentTurn || room.botSpymasters[room.currentTurn];

    return (
      <div
        className={`glass-panel rounded-2xl px-3.5 py-2.5 sm:py-3 border ${accentBorder} flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isBotThinking ? (
            <Bot className={`w-4 h-4 shrink-0 animate-bounce ${accentText}`} />
          ) : (
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 animate-pulse ${
                isRed ? 'bg-neonRed-500' : 'bg-neonBlue-500'
              }`}
            />
          )}
          <p className="text-xs sm:text-sm text-slate-200 truncate">
            {isBotThinking ? (
              <>
                <span className={`font-bold ${accentText}`}>ШІ-Капітан {teamName}</span> аналізує поле та готує підказку...
              </>
            ) : (
              <>
                Хід <span className={`font-bold ${accentText}`}>{teamName}</span> — Капітан придумує підказку...
              </>
            )}
          </p>
        </div>
        <span className={`text-[11px] font-mono px-2 py-0.5 rounded-md border shrink-0 ${accentBadgeBg}`}>
          {isBotThinking ? '🤖 ШІ ДУМАЄ' : 'ПІДКАЗКА'}
        </span>
      </div>
    );
  }

  // Guessing phase
  const clue = room.currentClue;
  const canEndTurnNow =
    isMyGuessTurn &&
    (room.guessesRemaining === null ||
      !clue ||
      typeof clue.count !== 'number' ||
      clue.count === 0 ||
      room.guessesRemaining <= clue.count);

  return (
    <div
      className={`glass-panel rounded-2xl px-3 sm:px-4 py-2.5 border ${accentBorder} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
    >
      <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 min-w-0 flex-1">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <span className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-md border shrink-0 ${accentBadgeBg}`}>
            {isRed ? 'Червоні' : 'Сині'}
          </span>

          {clue && (
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-display font-bold text-base sm:text-xl tracking-wide text-white break-words">
                {clue.word}
              </span>
              <span
                className={`inline-flex items-center justify-center min-w-[26px] h-6 sm:h-7 px-1.5 sm:px-2 rounded-lg font-mono font-bold text-xs sm:text-sm border shrink-0 ${accentBadgeBg}`}
              >
                {clue.count === 'unlimited' ? <InfinityIcon className="w-4 h-4" /> : clue.count}
              </span>
            </div>
          )}
        </div>

        <span className="sm:hidden text-[11px] font-mono text-slate-400 shrink-0">
          Спроб:{' '}
          <strong className="text-slate-100">
            {room.guessesRemaining === null ? '∞' : room.guessesRemaining}
          </strong>
        </span>
      </div>

      <div
        className={`${
          canEndTurnNow ? 'flex' : 'hidden sm:flex'
        } items-center justify-end gap-2 shrink-0`}
      >
        <span className="hidden sm:inline text-xs font-mono text-slate-400">
          Спроб:{' '}
          <strong className="text-slate-100">
            {room.guessesRemaining === null ? '∞' : room.guessesRemaining}
          </strong>
        </span>

        {canEndTurnNow && (
          <button
            onClick={onEndTurn}
            className="btn-ghost w-full sm:w-auto text-xs py-1.5 px-2.5 sm:px-3 border-white/20 hover:border-white/40 text-white"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Завершити хід</span>
          </button>
        )}
      </div>
    </div>
  );
};
