import React from 'react';
import {
  Crown,
  Eye,
  UserPlus,
  Shuffle,
  UserX,
  Lock,
  WifiOff,
  Glasses,
  Pencil,
} from 'lucide-react';
import type { PlayerView, Role, RoomStateView, Team } from '@shared/types';

interface TeamPanelProps {
  room: RoomStateView;
  me: PlayerView | null;
  onRequestRole: (team: Team | null, role: Role) => void;
  onShuffleTeams: () => void;
  onKickPlayer: (player: PlayerView) => void;
  onOpenRename: () => void;
}

export const TeamPanel: React.FC<TeamPanelProps> = ({
  room,
  me,
  onRequestRole,
  onShuffleTeams,
  onKickPlayer,
  onOpenRename,
}) => {
  const renderTeamCard = (team: Team) => {
    const isRed = team === 'red';
    const members = room.players.filter((p) => p.team === team);
    const spymaster = members.find((p) => p.role === 'spymaster');
    const operatives = members.filter((p) => p.role === 'operative');

    const isActiveTurn = room.status === 'playing' && room.currentTurn === team;
    const isMeCaptain = me?.team === team && me.role === 'spymaster';
    const isMeOperative = me?.team === team && me.role === 'operative';
    const canJoinCaptain = !isMeCaptain && (!spymaster || !spymaster.connected);
    const operativeLocked = Boolean(me?.lockedSpymasterThisRound);

    const cardBorder = isRed
      ? isActiveTurn
        ? 'border-neonRed-400/75 shadow-neon-red'
        : 'border-neonRed-500/25'
      : isActiveTurn
      ? 'border-neonBlue-400/75 shadow-neon-blue'
      : 'border-neonBlue-500/25';

    const titleColor = isRed ? 'text-neonRed-400' : 'text-neonBlue-400';
    const pillBg = isRed
      ? 'bg-neonRed-500/15 border-neonRed-500/30 text-neonRed-300'
      : 'bg-neonBlue-500/15 border-neonBlue-500/30 text-neonBlue-300';

    return (
      <div className={`glass-panel rounded-2xl p-3.5 border transition-all ${cardBorder} space-y-3`}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isRed ? 'bg-neonRed-500' : 'bg-neonBlue-500'
              } ${isActiveTurn ? 'animate-pulse' : ''}`}
            />
            <h3 className={`font-display font-bold text-sm uppercase tracking-wider ${titleColor}`}>
              {isRed ? 'Червоні' : 'Сині'}
            </h3>
          </div>
          {room.status !== 'lobby' && (
            <span
              className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-md border ${pillBg}`}
              title={`Вгадано ${isRed ? room.redFound : room.blueFound} із ${isRed ? room.redTotal : room.blueTotal}, залишилось ${isRed ? room.redRemaining : room.blueRemaining}`}
            >
              {isRed ? `${room.redFound}/${room.redTotal}` : `${room.blueFound}/${room.blueTotal}`}
              <span className="opacity-70 font-normal ml-1">
                (зал. {isRed ? room.redRemaining : room.blueRemaining})
              </span>
            </span>
          )}
        </div>

        {/* Spymaster Section */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" /> Капітан
            </span>
            {canJoinCaptain && (
              <button
                onClick={() => onRequestRole(team, 'spymaster')}
                className={`text-[11px] font-sans font-semibold px-2 py-0.5 rounded-md border transition ${pillBg} hover:brightness-125`}
              >
                Стати Капітаном
              </button>
            )}
          </div>

          {spymaster ? (
            <PlayerRow
              player={spymaster}
              isMe={spymaster.id === me?.id}
              canKick={Boolean(me?.isHost && spymaster.id !== me.id)}
              accent={team}
              onKick={() => onKickPlayer(spymaster)}
              onRename={onOpenRename}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs text-slate-500">
              Місце Капітана вільне
            </div>
          )}
        </div>

        {/* Operatives Section */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
            <span>Оперативники ({operatives.length})</span>
            {!isMeOperative && (
              <button
                disabled={operativeLocked}
                onClick={() => onRequestRole(team, 'operative')}
                title={
                  operativeLocked
                    ? 'Ти вже бачив(ла) ключ Капітана в цьому раунді'
                    : 'Приєднатися оперативником'
                }
                className="inline-flex items-center gap-1 text-[11px] font-sans font-medium px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/15 border border-white/15 text-slate-200 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {operativeLocked ? <Lock className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                <span>Зайти</span>
              </button>
            )}
          </div>

          {operatives.length > 0 ? (
            <div className="space-y-1">
              {operatives.map((p) => (
                <PlayerRow
                  key={p.id}
                  player={p}
                  isMe={p.id === me?.id}
                  canKick={Boolean(me?.isHost && p.id !== me.id)}
                  accent={team}
                  onKick={() => onKickPlayer(p)}
                  onRename={onOpenRename}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs text-slate-500">
              Поки немає оперативників
            </div>
          )}
        </div>
      </div>
    );
  };

  const spectators = room.players.filter((p) => p.role === 'spectator');

  return (
    <div className="space-y-3">
      {renderTeamCard('red')}
      {renderTeamCard('blue')}

      {/* Spectators & Host tools */}
      <div className="glass-panel rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-slate-400">
            <Glasses className="w-3.5 h-3.5" /> Спостерігачі ({spectators.length})
          </span>
          {me?.role !== 'spectator' && (
            <button
              onClick={() => onRequestRole(null, 'spectator')}
              className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition"
            >
              Спостерігати
            </button>
          )}
        </div>

        {spectators.length > 0 && (
          <div className="space-y-1">
            {spectators.map((p) => (
              <PlayerRow
                key={p.id}
                player={p}
                isMe={p.id === me?.id}
                canKick={Boolean(me?.isHost && p.id !== me.id)}
                accent={null}
                onKick={() => onKickPlayer(p)}
                onRename={onOpenRename}
              />
            ))}
          </div>
        )}

        {me?.isHost && room.status !== 'playing' && (
          <button
            onClick={onShuffleTeams}
            className="btn-ghost w-full text-xs py-2 mt-1 border-white/15"
          >
            <Shuffle className="w-3.5 h-3.5 text-neonBlue-400" />
            <span>Перемішати команди випадково</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface PlayerRowProps {
  player: PlayerView;
  isMe: boolean;
  canKick: boolean;
  accent: Team | null;
  onKick: () => void;
  onRename: () => void;
}

const PlayerRow: React.FC<PlayerRowProps> = ({
  player,
  isMe,
  canKick,
  accent,
  onKick,
  onRename,
}) => {
  const dotClass = !player.connected
    ? 'bg-slate-500'
    : accent === 'red'
    ? 'bg-neonRed-400'
    : accent === 'blue'
    ? 'bg-neonBlue-400'
    : 'bg-slate-400';

  return (
    <div
      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
        isMe ? 'bg-white/10 border border-white/15' : 'bg-obsidian-950/55 border border-white/5'
      } ${!player.connected ? 'opacity-55' : ''}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
        <span className="truncate font-medium text-slate-100">
          {player.nickname}
          {isMe && <span className="text-slate-400 font-normal"> (ти)</span>}
        </span>
        {player.isHost && (
          <span title="Хост кімнати" className="text-neonGold-400 shrink-0">
            <Crown className="w-3.5 h-3.5" />
          </span>
        )}
        {!player.connected && (
          <span title="Відключено" className="text-slate-400 shrink-0">
            <WifiOff className="w-3 h-3" />
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isMe && (
          <button
            onClick={onRename}
            title="Змінити нікнейм"
            aria-label="Змінити нікнейм"
            className="p-1 rounded text-slate-400 hover:text-neonBlue-400 hover:bg-neonBlue-500/15 transition"
          >
            <Pencil className="w-3 h-3" />
          </button>
        )}

        {canKick && (
          <button
            onClick={onKick}
            title={`Вилучити ${player.nickname}`}
            className="p-1 rounded text-slate-500 hover:text-neonRed-400 hover:bg-neonRed-500/15 transition"
          >
            <UserX className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
