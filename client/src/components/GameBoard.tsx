import React, { useEffect, useMemo, useState } from 'react';
import { Check, X, Shield, Users, Play, Copy } from 'lucide-react';
import type { PlayerView, RoomStateView } from '@shared/types';
import { WordCard } from './WordCard';

interface GameBoardProps {
  room: RoomStateView;
  me: PlayerView | null;
  onToggleSuggestion: (cardId: number) => void;
  onRevealCard: (cardId: number) => void;
  onStartGame: () => void;
  onOpenTeamsTab?: () => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  room,
  me,
  onToggleSuggestion,
  onRevealCard,
  onStartGame,
  onOpenTeamsTab,
}) => {
  const [focusedCardId, setFocusedCardId] = useState<number | null>(null);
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

  // Clear focused card if turn changes, game ends, or card gets revealed / un-suggested
  useEffect(() => {
    if (!canInteract) {
      setFocusedCardId(null);
      return;
    }
    if (focusedCardId !== null) {
      const card = room.cards[focusedCardId];
      if (!card || card.revealed || (me && !card.suggestions.includes(me.id))) {
        setFocusedCardId(null);
      }
    }
  }, [canInteract, focusedCardId, room.cards, me]);

  const handleToggle = (cardId: number) => {
    const card = room.cards[cardId];
    if (!card || card.revealed) return;
    const alreadySuggested = me ? card.suggestions.includes(me.id) : false;
    onToggleSuggestion(cardId);
    setFocusedCardId(alreadySuggested ? null : cardId);
  };

  const handleReveal = (cardId: number) => {
    setFocusedCardId(null);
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

  const focusedCard = focusedCardId !== null ? room.cards[focusedCardId] : null;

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
            isFocusedForConfirm={focusedCardId === card.id}
            onToggleSuggestion={handleToggle}
            onRevealCard={handleReveal}
          />
        ))}
      </div>

      {/* Thumb-friendly confirmation bar (especially helpful on mobile phones!) */}
      {canInteract && focusedCard && !focusedCard.revealed && (
        <div className="glass-panel rounded-2xl px-3.5 py-2.5 border-emerald-400/45 flex items-center justify-between gap-2 animate-cardPop">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">Обрана картка:</p>
            <p className="font-display font-bold text-sm sm:text-base uppercase tracking-wide text-white truncate">
              «{focusedCard.word}»
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleToggle(focusedCard.id)}
              className="btn-ghost py-2 px-2.5 text-xs"
              title="Зняти мітку"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleReveal(focusedCard.id)}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-semibold text-xs sm:text-sm bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 shadow-lg shadow-emerald-500/30 transition active:scale-95"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Відкрити</span>
            </button>
          </div>
        </div>
      )}

      {/* Helpful hint when it's your guessing turn and nothing focused yet */}
      {canInteract && !focusedCard && (
        <p className="text-center text-[11px] sm:text-xs text-slate-400">
          Натисни на картку, щоб запропонувати її команді, потім натисни{' '}
          <span className="text-emerald-400 font-semibold">✓ Відкрити</span> для підтвердження.
        </p>
      )}
    </div>
  );
};
