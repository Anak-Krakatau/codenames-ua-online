import React from 'react';
import { Check, Skull, Eye } from 'lucide-react';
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

  // Style computation based on revealed state and spymaster visibility
  let containerClass = '';
  let textClass = '';
  let badgeLabel: string | null = null;

  if (card.revealed) {
    switch (card.type) {
      case 'red':
        containerClass =
          'bg-gradient-to-br from-neonRed-600/90 via-rose-700/90 to-red-900/95 border-neonRed-400/80 shadow-neon-red';
        textClass = 'text-white/90 line-through decoration-white/40';
        break;
      case 'blue':
        containerClass =
          'bg-gradient-to-br from-neonBlue-600/90 via-cyan-700/90 to-blue-900/95 border-neonBlue-400/80 shadow-neon-blue';
        textClass = 'text-white/90 line-through decoration-white/40';
        break;
      case 'neutral':
        containerClass =
          'bg-slate-800/60 border-amber-200/20 opacity-60';
        textClass = 'text-slate-400 line-through decoration-slate-500/60';
        break;
      case 'assassin':
        containerClass =
          'bg-gradient-to-br from-zinc-950 via-purple-950/90 to-black border-purple-500/80 shadow-neon-assassin';
        textClass = 'text-purple-200';
        break;
      default:
        containerClass = 'bg-obsidian-800/80 border-white/10';
        textClass = 'text-slate-200';
    }
  } else if (isSpymasterView && card.type !== 'hidden') {
    // Unrevealed card in Spymaster keycard view: clear neon tint & border so it stands apart from revealed cards
    switch (card.type) {
      case 'red':
        containerClass =
          'bg-neonRed-500/18 border-neonRed-400/75 shadow-[inset_0_0_16px_rgba(255,46,84,0.22)]';
        textClass = 'text-rose-100';
        badgeLabel = 'Ч';
        break;
      case 'blue':
        containerClass =
          'bg-neonBlue-500/18 border-neonBlue-400/75 shadow-[inset_0_0_16px_rgba(0,180,255,0.22)]';
        textClass = 'text-sky-100';
        badgeLabel = 'С';
        break;
      case 'neutral':
        containerClass =
          'bg-amber-400/10 border-amber-300/35';
        textClass = 'text-amber-100/85';
        badgeLabel = 'Н';
        break;
      case 'assassin':
        containerClass =
          'bg-purple-950/70 border-purple-400/90 shadow-neon-assassin';
        textClass = 'text-purple-100';
        badgeLabel = '☠';
        break;
    }
  } else {
    // Unrevealed card in Operative / Spectator view
    const activeRing = isFocusedForConfirm
      ? activeTeam === 'red'
        ? 'border-neonRed-400 ring-2 ring-neonRed-400/50 bg-obsidian-700/95 shadow-neon-red'
        : 'border-neonBlue-400 ring-2 ring-neonBlue-400/50 bg-obsidian-700/95 shadow-neon-blue'
      : isSuggestedByMe || hasSuggestions
      ? activeTeam === 'red'
        ? 'border-neonRed-400/70 bg-obsidian-700/85'
        : 'border-neonBlue-400/70 bg-obsidian-700/85'
      : canInteract
      ? 'bg-obsidian-800/90 border-slate-600/55 hover:border-slate-300/80 hover:bg-obsidian-700/85'
      : 'bg-obsidian-800/80 border-slate-700/50';

    containerClass = activeRing;
    textClass = 'text-slate-100';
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
      className={`group relative flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border p-1 sm:p-2 min-h-[62px] sm:min-h-[82px] lg:min-h-[96px] select-none transition-all duration-200 ${containerClass} ${
        canInteract && !card.revealed ? 'cursor-pointer active:scale-[0.97]' : ''
      } ${card.revealed ? 'animate-cardPop' : ''}`}
    >
      {/* Spymaster corner type indicator */}
      {!card.revealed && badgeLabel && (
        <span
          className={`absolute top-1 left-1 sm:top-1.5 sm:left-1.5 text-[9px] sm:text-[10px] font-mono font-bold leading-none px-1 py-0.5 rounded ${
            card.type === 'red'
              ? 'bg-neonRed-500/35 text-rose-200'
              : card.type === 'blue'
              ? 'bg-neonBlue-500/35 text-sky-200'
              : card.type === 'assassin'
              ? 'bg-purple-500/40 text-purple-100'
              : 'bg-amber-300/20 text-amber-200/80'
          }`}
        >
          {badgeLabel}
        </span>
      )}

      {/* Revealed badge */}
      {card.revealed && (
        <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 opacity-80">
          {card.type === 'assassin' ? (
            <Skull className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-300" />
          ) : (
            <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white/75" />
          )}
        </span>
      )}

      {/* Confirm Reveal Checkmark Button (shown when suggested or hovered on desktop) */}
      {canInteract && !card.revealed && hasSuggestions && (
        <button
          type="button"
          onClick={handleConfirmClick}
          title={`Відкрити картку «${card.word}»`}
          aria-label={`Відкрити картку ${card.word}`}
          className="absolute -top-1.5 -right-1.5 sm:top-1.5 sm:right-1.5 z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 shadow-lg shadow-emerald-500/40 flex items-center justify-center transition transform hover:scale-110 active:scale-95 border border-emerald-200/80"
        >
          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3]" />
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
        <span className="hidden sm:block absolute bottom-1 inset-x-1.5 text-center text-[9px] text-white/65 truncate">
          {card.revealedByNickname}
        </span>
      )}
    </div>
  );
};
