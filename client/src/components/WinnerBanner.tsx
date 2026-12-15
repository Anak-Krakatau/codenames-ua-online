import React from 'react';
import { Trophy, Skull, Play, RotateCcw, Brain, BarChart3 } from 'lucide-react';
import type { RoomStateView } from '@shared/types';
import { ShuffleTeamsButton } from './ShuffleTeamsButton';

interface WinnerBannerProps {
  room: RoomStateView;
  isHost: boolean;
  onNewRound: (resetRoles: boolean) => void;
  onShuffleTeams: () => void;
  onOpenBreakdown: () => void;
  onOpenStats: () => void;
}

export const WinnerBanner: React.FC<WinnerBannerProps> = ({
  room,
  isHost,
  onNewRound,
  onShuffleTeams,
  onOpenBreakdown,
  onOpenStats,
}) => {
  if (room.status !== 'finished' || !room.winInfo) return null;

  const isRed = room.winInfo.winner === 'red';
  const winnerLabel = isRed ? 'ЧЕРВОНІ' : 'СИНІ';
  const isAssassin = room.winInfo.reason === 'assassin';

  return (
    <div
      className={`glass-panel rounded-2xl p-4 sm:p-5 border animate-cardPop flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        isRed
          ? 'border-neonRed-400/70 shadow-neon-red bg-gradient-to-r from-neonRed-600/20 via-obsidian-900/90 to-obsidian-900/90'
          : 'border-neonBlue-400/70 shadow-neon-blue bg-gradient-to-r from-neonBlue-600/20 via-obsidian-900/90 to-obsidian-900/90'
      }`}
    >
      <div className="flex items-center gap-3.5">
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
            isAssassin
              ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
              : isRed
              ? 'bg-neonRed-500/25 border-neonRed-400/50 text-neonRed-400'
              : 'bg-neonBlue-500/25 border-neonBlue-400/50 text-neonBlue-400'
          }`}
        >
          {isAssassin ? <Skull className="w-6 h-6" /> : <Trophy className="w-6 h-6" />}
        </div>

        <div>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
            ПЕРЕМОГЛИ{' '}
            <span className={isRed ? 'text-neonRed-400' : 'text-neonBlue-400'}>
              {winnerLabel}!
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            {isAssassin
              ? `Суперники натрапили на Вбивцю — місія миттєво завершена.`
              : `Усі агенти команди успішно розкриті! Нижче видно повний ключ поля.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {room.clueBreakdown.length > 0 && (
          <button
            type="button"
            onClick={onOpenBreakdown}
            className="btn-ghost text-xs sm:text-sm py-2 border-purple-400/45 bg-purple-500/15 hover:bg-purple-500/25 text-purple-100"
            title="Подивитися, на які слова Капітани загадували підказки"
          >
            <Brain className="w-4 h-4 text-purple-300" />
            <span>Розбір асоціацій</span>
          </button>
        )}

        {room.playerStats.length > 0 && (
          <button
            type="button"
            onClick={onOpenStats}
            className="btn-ghost text-xs sm:text-sm py-2 border-neonGold-400/40 bg-neonGold-500/10 hover:bg-neonGold-500/20 text-amber-100"
            title="Міні-статистика кімнати та номінації"
          >
            <BarChart3 className="w-4 h-4 text-neonGold-400" />
            <span>Статистика</span>
          </button>
        )}

        {isHost ? (
          <>
            <ShuffleTeamsButton
              onShuffle={onShuffleTeams}
              label="Перемішати"
              className="text-xs sm:text-sm py-2"
            />
            <button
              onClick={() => onNewRound(true)}
              className="btn-ghost text-xs sm:text-sm py-2"
              title="Почати новий раунд і скинути Капітанів"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Нові Капітани</span>
            </button>
            <button
              onClick={() => onNewRound(false)}
              className={`${isRed ? 'btn-red' : 'btn-blue'} text-xs sm:text-sm py-2 px-4`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Ще раунд</span>
            </button>
          </>
        ) : (
          <span className="text-xs font-mono text-slate-400">
            Очікуємо новий раунд від хоста...
          </span>
        )}
      </div>
    </div>
  );
};
