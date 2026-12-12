import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, ScrollText, Send, Smile } from 'lucide-react';
import type { PlayerView, RoomStateView } from '@shared/types';

interface ChatLogPanelProps {
  room: RoomStateView;
  me: PlayerView | null;
  onSendChat: (text: string) => void;
}

const EMOJI_GROUPS: Array<{ label: string; items: string[] }> = [
  {
    label: 'Реакції',
    items: ['😂', '🤣', '😅', '🤯', '😱', '🤔', '🤫', '😈', '🙈', '🥳', '😎', '🤡'],
  },
  {
    label: 'Гра',
    items: ['🕵️', '🎯', '🔥', '💀', '💥', '🏆', '🚩', '⚡', '🧠', '👀', '💣', '🎲'],
  },
  {
    label: 'Жести',
    items: ['👏', '👍', '👎', '🫡', '🤝', '❤️', '💙', '🫶', '💯', '🎉', '🙏', '💩'],
  },
];

// Check if a chat message contains only 1-3 emojis so we can render them large like Telegram
function isBigEmojiOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 16) return false;
  const withoutEmojiAndSpaces = trimmed.replace(
    /[\p{Extended_Pictographic}\uFE0F\u200D\s]/gu,
    ''
  );
  return withoutEmojiAndSpaces.length === 0;
}

export const ChatLogPanel: React.FC<ChatLogPanelProps> = ({
  room,
  me,
  onSendChat,
}) => {
  const [subTab, setSubTab] = useState<'log' | 'chat'>('log');
  const [message, setMessage] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(room.chat.length);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (subTab === 'chat') {
      setLastReadChatCount(room.chat.length);
    } else {
      setEmojiOpen(false);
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
    setEmojiOpen(false);
  };

  const handleInsertEmoji = (emoji: string) => {
    setMessage((prev) => `${prev}${emoji}`.slice(0, 280));
    inputRef.current?.focus();
  };

  const handleQuickSendEmoji = (emoji: string) => {
    onSendChat(emoji);
    setEmojiOpen(false);
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="glass-panel rounded-2xl flex flex-col h-[440px] lg:h-[calc(100dvh-104px)] lg:max-h-[760px] overflow-hidden">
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
            Поки немає повідомлень. Напиши щось або кинь смайлик друзям!
          </p>
        ) : (
          room.chat.map((msg) => {
            const nameColor =
              msg.team === 'red'
                ? 'text-neonRed-400'
                : msg.team === 'blue'
                ? 'text-neonBlue-400'
                : 'text-slate-300';
            const bigEmoji = isBigEmojiOnly(msg.text);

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
                <p
                  className={
                    bigEmoji
                      ? 'text-2xl leading-snug pt-0.5 select-text'
                      : 'text-slate-200 break-words leading-relaxed'
                  }
                >
                  {msg.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Chat input bar + Emoji Picker (visible in Chat tab) */}
      {subTab === 'chat' && (
        <div className="relative border-t border-white/10 bg-obsidian-950/70">
          {/* Emoji Picker Popover */}
          {emojiOpen && (
            <div className="absolute bottom-full inset-x-2 mb-2 z-20 glass-panel rounded-2xl p-2.5 border-white/15 shadow-2xl space-y-2 animate-cardPop max-h-56 overflow-y-auto">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Клік — додати • Двічі — миттєво
                </span>
                <button
                  type="button"
                  onClick={() => setEmojiOpen(false)}
                  className="text-[11px] text-slate-400 hover:text-white px-1"
                >
                  ✕
                </button>
              </div>
              {EMOJI_GROUPS.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="text-[10px] text-slate-500 px-1">{group.label}</p>
                  <div className="grid grid-cols-6 gap-1">
                    {group.items.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleInsertEmoji(emoji)}
                        onDoubleClick={() => handleQuickSendEmoji(emoji)}
                        className="h-8 rounded-lg bg-white/5 hover:bg-white/15 active:scale-90 flex items-center justify-center text-lg transition"
                        title={`Додати ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick one-tap reactions strip */}
          <div className="flex items-center gap-1 px-2.5 pt-2 overflow-x-auto">
            {['😂', '🔥', '🤯', '👏', '💀', '🎯', '❤️', '👀'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleQuickSendEmoji(emoji)}
                title={`Швидко надіслати ${emoji}`}
                className="shrink-0 px-1.5 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 active:scale-90 text-sm transition"
              >
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-2.5 pt-1.5 space-y-1.5">
            {me?.role === 'spymaster' && room.status === 'playing' && (
              <p className="text-[10px] text-neonGold-400/85 px-1">
                Обережно: чат спільний для всіх — не підказуй зайвого 😉
              </p>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEmojiOpen((prev) => !prev)}
                className={`p-2 rounded-xl border transition shrink-0 ${
                  emojiOpen
                    ? 'bg-neonBlue-500/20 border-neonBlue-400/50 text-neonBlue-400'
                    : 'bg-obsidian-900 border-white/15 text-slate-400 hover:text-white'
                }`}
                title="Обрати смайлик"
                aria-label="Обрати смайлик"
              >
                <Smile className="w-4 h-4" />
              </button>
              <input
                ref={inputRef}
                type="text"
                maxLength={280}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Написати в чат..."
                className="flex-1 min-w-0 rounded-xl bg-obsidian-900 border border-white/15 focus:border-neonBlue-400 px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                disabled={!message.trim()}
                className="p-2 rounded-xl bg-neonBlue-600 hover:bg-neonBlue-500 disabled:opacity-40 text-white transition shrink-0"
                aria-label="Надіслати"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
