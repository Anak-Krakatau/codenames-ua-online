import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Settings,
  Volume2,
  VolumeX,
  LogOut,
  Clock,
  Shield,
  WifiOff,
  Pencil,
  BarChart3,
} from 'lucide-react';
import type { RoomStateView } from '@shared/types';

interface TopBarProps {
  room: RoomStateView;
  myNickname: string;
  connected: boolean;
  muted: boolean;
  isHost: boolean;
  serverClockOffsetMs: number;
  onToggleMute: () => void;
  onOpenRename: () => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onLeaveRoom: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  room,
  myNickname,
  connected,
  muted,
  isHost,
  serverClockOffsetMs,
  onToggleMute,
  onOpenRename,
  onOpenSettings,
  onOpenStats,
  onLeaveRoom,
}) => {
  const [copied, setCopied] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!room.turnDeadline || room.status !== 'playing') {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const estimatedServerNow = Date.now() + serverClockOffsetMs;
      const diff = Math.max(0, Math.ceil((room.turnDeadline! - estimatedServerNow) / 1000));
      setSecondsLeft(diff);
    };

    update();
    const id = setInterval(update, 300);
    return () => clearInterval(id);
  }, [room.turnDeadline, room.status, serverClockOffsetMs]);

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/room/${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older mobile browsers
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <header className="sticky top-0 z-30 glass-panel border-x-0 border-t-0 px-2.5 sm:px-4 py-2">
      <div className="max-w-[1760px] mx-auto flex items-center justify-between gap-2">
        {/* Left: Brand & Invite link */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onLeaveRoom}
            title="На стартову сторінку"
            aria-label="На стартову сторінку"
            className="hidden sm:flex items-center gap-1.5 font-display font-bold text-sm tracking-wide text-white hover:text-neonBlue-300 transition active:scale-95 shrink-0 cursor-pointer rounded-lg px-1.5 py-1 -ml-1.5 hover:bg-white/5"
          >
            <Shield className="w-4 h-4 text-neonBlue-400" />
            <span>КОДОВІ ІМЕНА</span>
          </button>

          <button
            onClick={handleCopyInvite}
            title="Скопіювати посилання-запрошення"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono transition active:scale-95 ${
              copied
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Скопійовано!</span>
              </>
            ) : (
              <>
                <span className="font-bold tracking-wider">{room.code}</span>
                <Copy className="w-3.5 h-3.5 text-neonBlue-400 shrink-0" />
                <span className="hidden md:inline font-sans text-[11px] text-slate-400">
                  Запросити
                </span>
              </>
            )}
          </button>

          {!connected && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-neonRed-500/20 border border-neonRed-500/40 text-[11px] text-neonRed-400">
              <WifiOff className="w-3 h-3" />
              <span className="hidden sm:inline">Перепідключення...</span>
            </span>
          )}
        </div>

        {/* Center: Live Scoreboard + Timer */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {room.status !== 'lobby' && (
            <div
              className="flex items-center rounded-xl bg-obsidian-950/90 border border-white/10 p-1 gap-1"
              title={`Вгадано карток — Червоні: ${room.redFound}/${room.redTotal} (зал. ${room.redRemaining}) • Сині: ${room.blueFound}/${room.blueTotal} (зал. ${room.blueRemaining})`}
            >
              <div
                key={`red-${room.redFound}`}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-lg font-mono font-bold text-xs sm:text-sm transition animate-cardPop ${
                  room.status === 'playing' && room.currentTurn === 'red'
                    ? 'bg-neonRed-500/25 text-neonRed-400 ring-1 ring-neonRed-400/60 shadow-neon-red'
                    : 'text-neonRed-400/85'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-neonRed-500 shrink-0" />
                <span>
                  {room.redFound}
                  <span className="text-[10px] sm:text-xs opacity-60">/{room.redTotal}</span>
                </span>
              </div>

              <span className="text-slate-600 text-xs font-mono">:</span>

              <div
                key={`blue-${room.blueFound}`}
                className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-lg font-mono font-bold text-xs sm:text-sm transition animate-cardPop ${
                  room.status === 'playing' && room.currentTurn === 'blue'
                    ? 'bg-neonBlue-500/25 text-neonBlue-400 ring-1 ring-neonBlue-400/60 shadow-neon-blue'
                    : 'text-neonBlue-400/85'
                }`}
              >
                <span>
                  {room.blueFound}
                  <span className="text-[10px] sm:text-xs opacity-60">/{room.blueTotal}</span>
                </span>
                <span className="w-2 h-2 rounded-full bg-neonBlue-500 shrink-0" />
              </div>
            </div>
          )}

          {room.redWins + room.blueWins > 0 && (
            <div
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] font-mono text-slate-300"
              title="Рахунок за раундами (Червоні : Сині)"
            >
              <span>🏆</span>
              <span className="text-neonRed-400 font-bold">{room.redWins}</span>
              <span className="text-slate-500">:</span>
              <span className="text-neonBlue-400 font-bold">{room.blueWins}</span>
            </div>
          )}

          {secondsLeft !== null && (
            <div
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-mono text-xs sm:text-sm font-bold border ${
                secondsLeft <= 15
                  ? 'bg-neonRed-500/25 border-neonRed-400/60 text-neonRed-400 animate-pulse'
                  : 'bg-obsidian-950/90 border-white/15 text-neonGold-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>
          )}
        </div>

        {/* Right: Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {room.playerStats.length > 0 && (
            <button
              onClick={onOpenStats}
              className="p-2 rounded-lg bg-white/5 hover:bg-neonGold-500/15 border border-white/10 hover:border-neonGold-400/40 text-neonGold-400 transition"
              title="Статистика кімнати"
              aria-label="Статистика кімнати"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onOpenRename}
            className="p-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-200 transition flex items-center gap-1.5 text-xs font-medium max-w-[130px]"
            title="Змінити свій нікнейм"
            aria-label="Змінити свій нікнейм"
          >
            <span className="hidden md:inline truncate">{myNickname}</span>
            <Pencil className="w-3.5 h-3.5 text-neonBlue-400 shrink-0" />
          </button>

          <button
            onClick={onToggleMute}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition"
            title={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onOpenSettings}
            className={`p-2 rounded-lg border transition flex items-center gap-1.5 text-xs font-medium ${
              isHost
                ? 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-200'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-400'
            }`}
            title="Налаштування кімнати та словники"
            aria-label="Налаштування"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden md:inline">Налаштування</span>
          </button>

          <button
            onClick={onLeaveRoom}
            className="p-2 rounded-lg bg-white/5 hover:bg-neonRed-500/20 border border-white/10 hover:border-neonRed-500/40 text-slate-400 hover:text-neonRed-400 transition"
            title="Вийти з кімнати"
            aria-label="Вийти з кімнати"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
