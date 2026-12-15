import React, { useEffect, useRef, useState } from 'react';
import { Check, Shuffle } from 'lucide-react';

interface ShuffleTeamsButtonProps {
  onShuffle: () => void;
  label?: string;
  className?: string;
}

const ARM_DURATION_MS = 3000;
const DONE_DURATION_MS = 1600;

export const ShuffleTeamsButton: React.FC<ShuffleTeamsButtonProps> = ({
  onShuffle,
  label = 'Перемішати команди',
  className = '',
}) => {
  const [phase, setPhase] = useState<'idle' | 'armed' | 'done'>('idle');
  const [armKey, setArmKey] = useState(0);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const handleClick = () => {
    if (phase === 'armed') {
      clearTimer();
      onShuffle();
      setPhase('done');
      timerRef.current = window.setTimeout(() => {
        setPhase('idle');
        timerRef.current = null;
      }, DONE_DURATION_MS);
      return;
    }

    clearTimer();
    setArmKey((k) => k + 1);
    setPhase('armed');
    timerRef.current = window.setTimeout(() => {
      setPhase('idle');
      timerRef.current = null;
    }, ARM_DURATION_MS);
  };

  const stateClasses =
    phase === 'armed'
      ? 'border-neonGold-400/75 bg-neonGold-500/20 hover:bg-neonGold-500/25 text-neonGold-100 shadow-[0_0_16px_rgba(250,204,21,0.28)] scale-[1.02]'
      : phase === 'done'
      ? 'border-emerald-400/65 bg-emerald-500/20 text-emerald-200'
      : 'border-white/15 hover:border-white/30 text-slate-200';

  return (
    <button
      type="button"
      onClick={handleClick}
      title={
        phase === 'armed'
          ? 'Натисни ще раз для підтвердження перемішування'
          : 'Натисни двічі, щоб випадково перемішати команди'
      }
      className={`btn-ghost relative overflow-hidden ${stateClasses} ${className}`}
    >
      {phase === 'armed' && (
        <span
          key={armKey}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-[3px] bg-gradient-to-r from-neonGold-400 via-amber-300 to-neonGold-500 animate-shuffle-countdown"
        />
      )}

      {phase === 'done' ? (
        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 animate-cardPop" />
      ) : (
        <Shuffle
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 ${
            phase === 'armed'
              ? 'text-neonGold-300 rotate-180 scale-110'
              : 'text-neonBlue-400'
          }`}
        />
      )}

      <span>
        {phase === 'armed'
          ? 'Натисни ще раз!'
          : phase === 'done'
          ? 'Перемішано!'
          : label}
      </span>
    </button>
  );
};
