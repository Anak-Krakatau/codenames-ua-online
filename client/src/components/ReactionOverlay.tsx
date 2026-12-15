import React from 'react';
import type { ReactionEmoji, RoomReactionEvent } from '@shared/types';

export const REACTION_EMOJIS: ReactionEmoji[] = ['🔥', '😂', '😱', '💀', '👏'];

export interface FloatingReaction extends RoomReactionEvent {
  leftPercent: number;
}

interface ReactionOverlayProps {
  reactions: FloatingReaction[];
}

export const ReactionOverlay: React.FC<ReactionOverlayProps> = ({ reactions }) => {
  if (reactions.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {reactions.map((rx) => {
        const badgeColor =
          rx.team === 'red'
            ? 'bg-neonRed-500/85 text-white border-neonRed-300/60'
            : rx.team === 'blue'
            ? 'bg-neonBlue-500/85 text-obsidian-950 border-neonBlue-200/70'
            : 'bg-obsidian-900/90 text-slate-200 border-white/20';

        return (
          <div
            key={rx.id}
            style={{ left: `${rx.leftPercent}%` }}
            className="absolute bottom-20 sm:bottom-12 -translate-x-1/2 flex flex-col items-center gap-0.5 animate-reaction-float"
          >
            <span className="text-3xl sm:text-4xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
              {rx.emoji}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold max-w-[110px] truncate shadow ${badgeColor}`}
            >
              {rx.nickname}
            </span>
          </div>
        );
      })}
    </div>
  );
};

interface ReactionBarProps {
  onSendReaction: (emoji: ReactionEmoji) => void;
}

export const ReactionBar: React.FC<ReactionBarProps> = ({ onSendReaction }) => {
  return (
    <div className="flex items-center justify-center gap-1.5 pt-0.5">
      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full glass-panel-subtle border-white/10">
        {REACTION_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSendReaction(emoji)}
            title={`Реакція ${emoji}`}
            aria-label={`Надіслати реакцію ${emoji}`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-base sm:text-lg hover:bg-white/10 active:scale-125 transition"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};
