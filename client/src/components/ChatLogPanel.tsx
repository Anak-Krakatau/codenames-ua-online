import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, ScrollText, Send } from 'lucide-react';
import type { PlayerView, RoomStateView } from '@shared/types';

interface ChatLogPanelProps {
  room: RoomStateView;
  me: PlayerView | null;
  onSendChat: (text: string) => void;
}

export const ChatLogPanel: React.FC<ChatLogPanelProps> = ({
  room,
  me,
  onSendChat,
}) => {
  const [subTab, setSubTab] = useState<'log' | 'chat'>('log');
  const [message, setMessage] = useState('');
  const [lastReadChatCount, setLastReadChatCount] = useState(room.chat.length);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (subTab === 'chat') {
      setLastReadChatCount(room.chat.length);
    }
  }, [subTab, room.chat.length]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.logs.length, room.chat.length, subTab]);

  const unreadChat = subTab === 'log' ? Math.max(0, room.chat.length - lastReadChatCount) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    onSendChat(message.trim());
    setMessage('');
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-[420px] lg:h-[calc(100dvh-104px)] lg:max-h-[760px] overflow-hidden">
      {/* Header tabs */}
      <div className="grid grid-cols-2 border-b border-white/10 p-1.5 gap-1.5 bg-obsidian-950/50">
        <button
          onClick={() => setSubTab('log')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
            subTab === 'log'
              ? 'bg-white/12 text-white border border-white/15'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ScrollText className="w-3.5 h-3.5" />
          <span>Лог гри</span>
        </button>

        <button
          onClick={() => setSubTab('chat')}
          className={`relative flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
            subTab === 'chat'
              ? 'bg-white/12 text-white border border-white/15'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Чат</span>
          {unreadChat > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-neonBlue-500 text-obsidian-950 text-[10px] font-bold leading-none">
              {unreadChat}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
        {subTab === 'log' ? (
          room.logs.length === 0 ? (
            <p className="text-center text-slate-500 py-8">Історія подій порожня</p>
          ) : (
            room.logs.map((entry) => {
              let rowStyle = 'bg-white/5 border-white/5 text-slate-300';
              if (entry.type === 'clue') {
                rowStyle =
                  entry.team === 'red'
                    ? 'bg-neonRed-500/15 border-neonRed-500/35 text-rose-100 font-semibold'
                    : 'bg-neonBlue-500/15 border-neonBlue-500/35 text-sky-100 font-semibold';
              } else if (entry.type === 'win') {
                rowStyle =
                  'bg-neonGold-500/15 border-neonGold-400/40 text-amber-100 font-semibold';
              } else if (entry.cardType === 'assassin') {
                rowStyle =
                  'bg-purple-500/20 border-purple-400/45 text-purple-100 font-semibold';
              } else if (entry.type === 'reveal') {
                rowStyle =
                  entry.cardType === 'red'
                    ? 'bg-neonRed-500/10 border-neonRed-500/20 text-rose-200'
                    : entry.cardType === 'blue'
                    ? 'bg-neonBlue-500/10 border-neonBlue-500/20 text-sky-200'
                    : 'bg-slate-800/70 border-white/10 text-slate-300';
              }

              return (
                <div
                  key={entry.id}
                  className={`rounded-xl px-2.5 py-2 border leading-relaxed ${rowStyle}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span>{entry.message}</span>
                    <span className="text-[10px] font-mono opacity-50 shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                </div>
              );
            })
          )
        ) : room.chat.length === 0 ? (
          <p className="text-center text-slate-500 py-8">
            Поки немає повідомлень. Напиши щось друзям!
          </p>
        ) : (
          room.chat.map((msg) => {
            const nameColor =
              msg.team === 'red'
                ? 'text-neonRed-400'
                : msg.team === 'blue'
                ? 'text-neonBlue-400'
                : 'text-slate-300';

            return (
              <div
                key={msg.id}
                className="rounded-xl bg-obsidian-950/70 border border-white/8 px-2.5 py-2 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`font-semibold truncate ${nameColor}`}>
                      {msg.nickname}
                    </span>
                    {msg.role === 'spymaster' && (
                      <span className="text-[9px] font-mono uppercase px-1 py-0.2 rounded bg-white/10 text-slate-300">
                        Капітан
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
                <p className="text-slate-200 break-words leading-relaxed">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Chat input bar (visible in Chat tab) */}
      {subTab === 'chat' && (
        <form
          onSubmit={handleSubmit}
          className="p-2.5 border-t border-white/10 bg-obsidian-950/60 space-y-1.5"
        >
          {me?.role === 'spymaster' && room.status === 'playing' && (
            <p className="text-[10px] text-neonGold-400/85 px-1">
              Обережно: чат спільний для всіх — не підказуй зайвого 😉
            </p>
          )}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={280}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Написати в чат..."
              className="flex-1 rounded-xl bg-obsidian-900 border border-white/15 focus:border-neonBlue-400 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
            />
            <button
              type="submit"
              disabled={!message.trim()}
              className="p-2 rounded-xl bg-neonBlue-600 hover:bg-neonBlue-500 disabled:opacity-40 text-white transition"
              aria-label="Надіслати"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
