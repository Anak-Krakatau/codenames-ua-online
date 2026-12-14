import React, { useState } from 'react';
import { Shield, ArrowRight } from 'lucide-react';

interface JoinModalProps {
  roomCode: string;
  initialNickname: string;
  busy: boolean;
  error: string | null;
  onJoin: (nickname: string) => void;
  onGoHome: () => void;
}

export const JoinModal: React.FC<JoinModalProps> = ({
  roomCode,
  initialNickname,
  busy,
  error,
  onJoin,
  onGoHome,
}) => {
  const [nickname, setNickname] = useState(initialNickname);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    onJoin(nickname.trim());
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-4">
      <div className="glass-panel rounded-2xl max-w-md w-full p-6 space-y-5 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-20 w-44 h-44 rounded-full bg-neonBlue-500/20 blur-3xl" />

        <div className="space-y-1.5 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neonBlue-500/10 border border-neonBlue-400/30 text-neonBlue-400 text-xs font-mono">
            <Shield className="w-3.5 h-3.5" />
            <span>КІМНАТА {roomCode}</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Вхід у гру{' '}
            <button
              type="button"
              onClick={onGoHome}
              title="На стартову сторінку"
              className="hover:text-neonBlue-300 transition cursor-pointer"
            >
              «Кодові імена»
            </button>
          </h2>
          <p className="text-xs text-slate-400">
            Введи свій нікнейм, щоб приєднатися до друзів
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="join-nickname"
              className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5"
            >
              Твій нікнейм
            </label>
            <input
              id="join-nickname"
              type="text"
              maxLength={20}
              autoFocus
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Наприклад: Макс"
              className="w-full rounded-xl bg-obsidian-950 border border-white/15 focus:border-neonBlue-400 focus:ring-2 focus:ring-neonBlue-500/25 px-4 py-3 text-base text-white placeholder:text-slate-500 outline-none transition"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-neonRed-500/15 border border-neonRed-500/40 px-3.5 py-2.5 text-xs text-neonRed-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !nickname.trim()}
            className="btn-primary w-full py-3 text-sm"
          >
            <span>{busy ? 'Приєднуємося...' : 'Увійти в кімнату'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="btn-ghost w-full text-xs text-slate-400"
          >
            Повернутися на головну
          </button>
        </form>
      </div>
    </div>
  );
};
