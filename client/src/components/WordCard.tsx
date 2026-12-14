import React from 'react';
import { CheckCircle2, Skull, Unlock } from 'lucide-react';
import type { CardView, PlayerView, Team } from '@shared/types';

interface WordCardProps {
  card: CardView;
  playersById: Map<string, PlayerView>;
  myPlayerId: string | null;
  canInteract: boolean; // true only for active team operative during guessing
  activeTeam: Team;
  isSpymasterView: boolean;
  isFocusedForConfirm: boolean;
  onToggleSuggestion: (cardId: number) => void;
  onRevealCard: (cardId: number) => void;
}

export const WordCard: React.FC<WordCardProps> = ({
  card,
  playersById,
  myPlayerId,
  canInteract,
  activeTeam,
  isSpymasterView,
  isFocusedForConfirm,
  onToggleSuggestion,
  onRevealCard,
}) => {
  const isSuggestedByMe = myPlayerId ? card.suggestions.includes(myPlayerId) : false;
  const hasSuggestions = card.suggestions.length > 0;

  const suggesterNames = card.suggestions
    .map((id) => playersById.get(id)?.nickname)
    .filter((n): n is string => Boolean(n));

  let containerClass = '';
  let textClass = '';
  let badgeLabel: string | null = null;
  let topBarClass = '';
  let revealedStampClass = '';
  let revealedShortLabel = '';

  if (card.revealed) {
    // Revealed (already guessed) cards are intentionally dimmed & stamped
    // so remaining unrevealed words stand out sharply for both Operatives and Spymasters.
    switch (card.type) {
      case 'red':
        containerClass =
          'bg-red-950/55 border-neonRed-500/35 revealed-hatch opacity-70';
        textClass = 'text-rose-200/45 line-through decoration-neonRed-400/50';
        topBarClass = 'bg-neonRed-500/75';
        revealedStampClass = 'text-neonRed-400/90';
        revealedShortLabel = 'ЧЕРВ';
        break;
      case 'blue':
        containerClass =
          'bg-sky-950/55 border-neonBlue-500/35 revealed-hatch opacity-70';
        textClass = 'text-sky-200/45 line-through decoration-neonBlue-400/50';
        topBarClass = 'bg-neonBlue-500/75';
        revealedStampClass = 'text-neonBlue-400/90';
        revealedShortLabel = 'СИН';
        break;
      case 'neutral':
        containerClass =
          'bg-slate-900/55 border-slate-600/30 revealed-hatch opacity-45';
        textClass = 'text-slate-400/55 line-through decoration-slate-500/60';
        topBarClass = 'bg-amber-300/35';
        revealedStampClass = 'text-amber-200/55';
        revealedShortLabel = 'МИР';
        break;
      case 'assassin':
        containerClass =
          'bg-gradient-to-br from-zinc-950 via-purple-950/90 to-black border-purple-500/85 shadow-neon-assassin';
        textClass = 'text-purple-200/80 line-through decoration-purple-400/70';
        topBarClass = 'bg-purple-500';
        revealedStampClass = 'text-purple-300';
        revealedShortLabel = '☠';
        break;
      default:
        containerClass = 'bg-obsidian-900/50 border-white/10 opacity-55';
        textClass = 'text-slate-400 line-through';
    }
  } else if (isSpymasterView && card.type !== 'hidden') {
    // Unrevealed card in Spymaster keycard view: crisp bright word + vibrant neon frame
    switch (card.type) {
      case 'red':
        containerClass =
          'bg-obsidian-800/95 border-2 border-neonRed-400/90 shadow-[inset_0_0_18px_rgba(255,46,84,0.22)]';
        textClass = 'text-white';
        badgeLabel = 'Ч';
        break;
      case 'blue':
        containerClass =
          'bg-obsidian-800/95 border-2 border-neonBlue-400/90 shadow-[inset_0_0_18px_rgba(0,180,255,0.22)]';
        textClass = 'text-white';
        badgeLabel = 'С';
        break;
      case 'neutral':
        containerClass =
          'bg-obsidian-800/90 border border-amber-300/45';
        textClass = 'text-amber-50';
        badgeLabel = 'Н';
        break;
      case 'assassin':
        containerClass =
          'bg-purple-950/85 border-2 border-purple-400 shadow-neon-assassin';
        textClass = 'text-purple-50';
        badgeLabel = '☠';
        break;
    }
  } else {
    // Unrevealed card in Operative / Spectator view: bright, crisp, high-contrast
    const activeRing = isFocusedForConfirm
      ? activeTeam === 'red'
        ? 'border-neonRed-400 ring-2 ring-neonRed-400/55 bg-obsidian-700 shadow-neon-red'
        : 'border-neonBlue-400 ring-2 ring-neonBlue-400/55 bg-obsidian-700 shadow-neon-blue'
      : isSuggestedByMe || hasSuggestions
      ? activeTeam === 'red'
        ? 'border-neonRed-400/80 bg-obsidian-700/95'
        : 'border-neonBlue-400/80 bg-obsidian-700/95'
      : canInteract
      ? 'bg-obsidian-800/95 border-slate-500/65 hover:border-slate-200/85 hover:bg-obsidian-700/90 shadow-sm'
      : 'bg-obsidian-800/90 border-slate-600/55';

    containerClass = activeRing;
    textClass = 'text-white';
  }

  const handleCardClick = () => {
    if (!canInteract || card.revealed) return;
    onToggleSuggestion(card.id);
  };

  const handleConfirmClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canInteract || card.revealed) return;
    onRevealCard(card.id);
  };

  return (
    <div
      role={canInteract && !card.revealed ? 'button' : undefined}
      tabIndex={canInteract && !card.revealed ? 0 : undefined}
      onClick={handleCardClick}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && canInteract && !card.revealed) {
          e.preventDefault();
          onToggleSuggestion(card.id);
        }
      }}
      className={`group relative overflow-hidden flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border p-1 sm:p-2 min-h-[62px] sm:min-h-[82px] lg:min-h-[96px] select-none transition-all duration-200 ${containerClass} ${
        canInteract && !card.revealed ? 'cursor-pointer active:scale-[0.97]' : ''
      } ${card.revealed ? 'animate-cardPop' : ''}`}
    >
      {/* Revealed top color bar */}
      {card.revealed && topBarClass && (
        <span className={`absolute top-0 inset-x-0 h-1 ${topBarClass}`} />
      )}

      {/* Spymaster corner type indicator (unrevealed only) */}
      {!card.revealed && badgeLabel && (
        <span
          className={`absolute top-1 left-1 sm:top-1.5 sm:left-1.5 text-[9px] sm:text-[10px] font-mono font-bold leading-none px-1 py-0.5 rounded ${
            card.type === 'red'
              ? 'bg-neonRed-500/40 text-rose-100'
              : card.type === 'blue'
              ? 'bg-neonBlue-500/40 text-sky-100'
              : card.type === 'assassin'
              ? 'bg-purple-500/45 text-purple-100'
              : 'bg-amber-300/20 text-amber-200/85'
          }`}
        >
          {badgeLabel}
        </span>
      )}

      {/* Revealed stamp indicator (top-left label + top-right check/skull) */}
      {card.revealed && (
        <>
          {revealedShortLabel && (
            <span
              className={`absolute top-1.5 left-1 sm:left-1.5 text-[8px] sm:text-[9px] font-mono font-bold leading-none tracking-wider uppercase ${revealedStampClass}`}
            >
              {revealedShortLabel}
            </span>
          )}
          <span className={`absolute top-1.5 right-1 sm:right-1.5 ${revealedStampClass}`}>
            {card.type === 'assassin' ? (
              <Skull className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            )}
          </span>
        </>
      )}

      {/* Explicit Reveal Action Button (shown when card is suggested) */}
      {canInteract && !card.revealed && hasSuggestions && (
        <button
          type="button"
          onClick={handleConfirmClick}
          title={`Натисни, щоб відкрити картку «${card.word}»`}
          aria-label={`Відкрити картку ${card.word}`}
          className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 z-10 inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold text-[9px] sm:text-[10px] leading-none shadow-lg shadow-emerald-500/40 transition transform hover:scale-105 active:scale-95 border border-emerald-200/80"
        >
          <Unlock className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5] shrink-0" />
          <span className="hidden sm:inline">Відкрити</span>
          <span className="sm:hidden">Відкр.</span>
        </button>
      )}

      {/* Word text */}
      <span
        lang="uk"
        className={`codename-word font-display font-bold uppercase tracking-tight text-center px-0.5 ${textClass}`}
      >
        {card.word}
      </span>

      {/* Suggestion chips (bottom edge) */}
      {!card.revealed && suggesterNames.length > 0 && (
        <div className="absolute bottom-0.5 sm:bottom-1 inset-x-1 flex items-center justify-center gap-0.5 flex-wrap pointer-events-none">
          {suggesterNames.slice(0, 2).map((name, idx) => (
            <span
              key={`${name}-${idx}`}
              className={`max-w-[54px] sm:max-w-[78px] truncate px-1 sm:px-1.5 py-[1px] rounded text-[8px] sm:text-[10px] font-semibold leading-tight ${
                activeTeam === 'red'
                  ? 'bg-neonRed-500/85 text-white'
                  : 'bg-neonBlue-500/85 text-obsidian-950'
              }`}
            >
              {name}
            </span>
          ))}
          {suggesterNames.length > 2 && (
            <span className="px-1 py-[1px] rounded bg-white/20 text-[8px] sm:text-[10px] font-mono text-white">
              +{suggesterNames.length - 2}
            </span>
          )}
        </div>
      )}

      {/* Revealed-by label on larger screens */}
      {card.revealed && card.revealedByNickname && (
        <span className="hidden sm:block absolute bottom-1 inset-x-1.5 text-center text-[9px] text-white/40 truncate">
          {card.revealedByNickname}
        </span>
      )}
    </div>
  );
};
