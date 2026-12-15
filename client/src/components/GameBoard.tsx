import React, { useMemo, useState } from 'react';
import { Check, Unlock, X, Shield, Users, Play, Copy, Bot } from 'lucide-react';
import type { PlayerView, RoomStateView } from '@shared/types';
import { WordCard } from './WordCard';
import { ShuffleTeamsButton } from './ShuffleTeamsButton';

interface GameBoardProps {
  room: RoomStateView;
  me: PlayerView | null;
  onToggleSuggestion: (cardId: number) => void;
  onRevealCard: (cardId: number) => void;
  onStartGame: () => void;
  onEnableDuelBots: () => void;
  onShuffleTeams: () => void;
  onOpenTeamsTab?: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  room,
  me,
  onToggleSuggestion,
  onRevealCard,
  onStartGame,
  onEnableDuelBots,
  onShuffleTeams,
  onOpenTeamsTab,
}) => {
  const [lastClickedId, setLastClickedId] = useState<number | null>(null);
  const [copiedLobby, setCopiedLobby] = useState(false);

  const playersById = useMemo(() => {
    const map = new Map<string, PlayerView>();
    for (const p of room.players) map.set(p.id, p);
    return map;
  }, [room.players]);

  const canInteract =
    room.status === 'playing' &&
    room.turnPhase === 'guessing' &&
    me?.role === 'operative' &&
    me.team === room.currentTurn;

  const isSpymasterView =
    room.status === 'finished' ||
    (room.status === 'playing' && me?.role === 'spymaster');

  const activeOperativeIds = useMemo(() => {
    return new Set(
      room.players
        .filter(
          (p) =>
            p.connected &&
            p.team === room.currentTurn &&
            p.role === 'operative'
        )
        .map((p) => p.id)
    );
  }, [room.players, room.currentTurn]);

  const totalOperatives = Math.max(1, activeOperativeIds.size);
  const requiredVotes = Math.floor(totalOperatives / 2) + 1;

  // Derive suggested cards directly from server state (avoids any race condition!)
  const suggestedCards = useMemo(() => {
    const list = room.cards.filter((c) => !c.revealed && c.suggestions.length > 0);
    if (lastClickedId !== null) {
      list.sort((a, b) => (a.id === lastClickedId ? -1 : b.id === lastClickedId ? 1 : 0));
    }
    return list;
  }, [room.cards, lastClickedId]);

  const handleToggle = (cardId: number) => {
    const card = room.cards[cardId];
    if (!card || card.revealed) return;
    setLastClickedId(cardId);
    onToggleSuggestion(cardId);
  };

  const handleReveal = (cardId: number) => {
    setLastClickedId(null);
    onRevealCard(cardId);
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
    }
    setCopiedLobby(true);
    setTimeout(() => setCopiedLobby(false), 2000);
  };

  if (room.status === 'lobby') {
    const packNames = room.availablePacks
      .filter((p) => room.settings.selectedPacks.includes(p.id))
      .map((p) => p.name);

    return (
      <div className="glass-panel rounded-2xl p-6 sm:p-10 text-center space-y-6 flex flex-col items-center justify-center min-h-[340px] sm:min-h-[440px]">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-neonRed-500/20 to-neonBlue-500/20 border border-white/15 flex items-center justify-center">
          <Shield className="w-8 h-8 text-neonBlue-400" />
        </div>

        <div className="space-y-2 max-w-md">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Кімната <span className="font-mono text-neonBlue-400">{room.code}</span> готова
          </h2>
          <p className="text-sm text-slate-400">
            Скинь друзям посилання, розподіліться по командах Червоних і Синіх та оберіть Капітанів.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
            Гравців: <strong className="text-white">{room.players.filter((p) => p.connected).length}</strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
            Словники: <strong className="text-white">{packNames.join(', ') || 'Тільки кастомні'}</strong>
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
            Таймер:{' '}
            <strong className="text-white">
              {room.settings.timerSeconds ? `${room.settings.timerSeconds}с` : 'Вимкнено'}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button onClick={handleCopyInvite} className="btn-ghost text-sm">
            {copiedLobby ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-neonBlue-400" />}
            <span>{copiedLobby ? 'Посилання скопійовано!' : 'Скопіювати посилання'}</span>
          </button>

          {onOpenTeamsTab && (
            <button onClick={onOpenTeamsTab} className="btn-ghost text-sm lg:hidden">
              <Users className="w-4 h-4 text-neonRed-400" />
              <span>Обрати команду</span>
            </button>
          )}

          {me?.isHost && !(room.botSpymasters.red && room.botSpymasters.blue) && (
            <button
              onClick={onEnableDuelBots}
              className="btn-ghost text-sm border-purple-400/40 bg-purple-500/15 hover:bg-purple-500/25 text-purple-100"
            >
              <Bot className="w-4 h-4 text-purple-300" />
              <span>Гра вдвох (Боти-Капітани)</span>
            </button>
          )}

          {me?.isHost && (
            <ShuffleTeamsButton
              onShuffle={onShuffleTeams}
              label="Перемішати команди"
              className="text-sm"
            />
          )}

          {me?.isHost && (
            <button onClick={onStartGame} className="btn-primary text-sm px-6">
              <Play className="w-4 h-4 fill-current" />
              <span>Почати гру</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const primarySuggestedId = suggestedCards[0]?.id ?? null;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Spymaster legend strip */}
      {isSpymasterView && room.status === 'playing' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-obsidian-900/70 border border-white/10 text-[11px] text-slate-300">
          <span className="font-mono uppercase tracking-wider text-neonGold-400 font-semibold">
            Режим Капітана — ти бачиш секретний ключ
          </span>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-neonRed-500/80" /> Червоні
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-neonBlue-500/80" /> Сині
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-300/60" /> Мирні
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-purple-500" /> Убивця
            </span>
          </div>
        </div>
      )}

      {/* 5x5 Board Grid */}
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
        {room.cards.map((card) => (
          <WordCard
            key={card.id}
            card={card}
            playersById={playersById}
            myPlayerId={me?.id ?? null}
            canInteract={canInteract}
            activeTeam={room.currentTurn}
            isSpymasterView={isSpymasterView}
            isFocusedForConfirm={primarySuggestedId === card.id}
            onToggleSuggestion={handleToggle}
          />
        ))}
      </div>

      {/* Prominent action bar for revealing suggested cards (desktop + mobile) */}
      {canInteract && suggestedCards.length > 0 && (
        <div className="glass-panel rounded-2xl px-3.5 py-3 border-emerald-400/55 bg-emerald-950/25 space-y-2 animate-cardPop">
          <p className="text-[11px] sm:text-xs text-emerald-300 font-medium">
            {totalOperatives > 1
              ? `Щоб відкрити слово, потрібно більше 50% голосів оперативників (${requiredVotes} з ${totalOperatives}):`
              : 'Натисни кнопку нижче, щоб відкрити обране слово:'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {suggestedCards.map((card) => {
              const isMine = me ? card.suggestions.includes(me.id) : false;
              const votes = card.suggestions.filter((id) => activeOperativeIds.has(id)).length;
              const hasMajority = votes >= requiredVotes;
              return (
                <div
                  key={card.id}
                  className={`inline-flex items-center gap-1 rounded-xl bg-obsidian-950/80 border p-1 pl-2.5 ${
                    hasMajority ? 'border-emerald-400/40' : 'border-white/15'
                  }`}
                >
                  {hasMajority ? (
                    <button
                      type="button"
                      onClick={() => handleReveal(card.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-bold text-xs sm:text-sm bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 shadow-md shadow-emerald-500/30 transition active:scale-95"
                    >
                      <Unlock className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>
                        Відкрити «{card.word}»
                        {totalOperatives > 1 ? ` (${votes}/${totalOperatives})` : ''}
                      </span>
                    </button>
                  ) : isMine ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-xs sm:text-sm bg-white/5 text-slate-300">
                      <span>
                        «{card.word}» — голосів {votes}/{requiredVotes}
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggle(card.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-xs sm:text-sm bg-white/10 hover:bg-white/20 text-white transition active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        Підтримати «{card.word}» ({votes}/{requiredVotes})
                      </span>
                    </button>
                  )}
                  {isMine && (
                    <button
                      type="button"
                      onClick={() => handleToggle(card.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
                      title="Зняти мій голос"
                      aria-label={`Зняти голос з ${card.word}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Helpful hint when it's your guessing turn and nothing suggested yet */}
      {canInteract && suggestedCards.length === 0 && (
        <p className="text-center text-[11px] sm:text-xs text-slate-400">
          {totalOperatives > 1 ? (
            <>
              Крок 1: натисни на слово, щоб проголосувати (потрібно{' '}
              <span className="text-white font-semibold">
                {requiredVotes} з {totalOperatives}
              </span>
              ). Крок 2: натисни зелену кнопку{' '}
              <span className="text-emerald-400 font-semibold">«Відкрити»</span> під полем.
            </>
          ) : (
            <>
              Крок 1: натисни на слово, щоб позначити його. Крок 2: натисни зелену кнопку{' '}
              <span className="text-emerald-400 font-semibold">«Відкрити»</span> під полем.
            </>
          )}
        </p>
      )}
    </div>
  );
};
