import React, { useState } from 'react';
import { Shield, Users, Sparkles, ArrowRight, Link2, Smartphone } from 'lucide-react';

interface HomeScreenProps {
  initialNickname: string;
  initialRoomCode?: string;
  busy: boolean;
  error: string | null;
  onCreateRoom: (nickname: string) => void;
  onJoinRoom: (code: string, nickname: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  initialNickname,
  initialRoomCode = '',
  busy,
  error,
  onCreateRoom,
  onJoinRoom,
}) => {
  const [nickname, setNickname] = useState(initialNickname);
  const [roomInput, setRoomInput] = useState(initialRoomCode);

  const extractRoomCode = (input: string): string => {
    const trimmed = input.trim();
    const match = trimmed.match(/\/room\/([A-Za-z0-9]+)/i);
    if (match) return match[1].toUpperCase();
    return trimmed.toUpperCase();
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    onCreateRoom(nickname.trim());
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const code = extractRoomCode(roomInput);
    if (!nickname.trim() || !code) return;
    onJoinRoom(code, nickname.trim());
  };

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between px-4 py-6 sm:py-10">
      <div className="max-w-3xl w-full mx-auto my-auto space-y-6 sm:space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono tracking-widest uppercase text-neonBlue-400">
            <Shield className="w-3.5 h-3.5" />
            <span>Секретна операція • Онлайн</span>
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-neonRed-400 via-white to-neonBlue-400 bg-clip-text text-transparent">
              КОДОВІ ІМЕНА
            </span>
          </h1>

          <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto">
            Грайте з друзями в реальному часі прямо в браузері. Створіть кімнату,
            надішліть посилання — і починайте шпигунську дуель.
          </p>
        </div>

        {/* Main Card */}
        <div className="glass-panel rounded-2xl p-5 sm:p-7 space-y-6 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -left-24 w-52 h-52 rounded-full bg-neonRed-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-52 h-52 rounded-full bg-neonBlue-500/15 blur-3xl" />

          {/* Nickname input */}
          <div className="relative space-y-2">
            <label
              htmlFor="home-nickname"
              className="block text-xs font-mono uppercase tracking-wider text-slate-400"
            >
              Твій позивний (нікнейм)
            </label>
            <input
              id="home-nickname"
              type="text"
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Наприклад: Агент_007"
              autoComplete="nickname"
              className="w-full rounded-xl bg-obsidian-950/90 border border-white/15 focus:border-neonBlue-400 focus:ring-2 focus:ring-neonBlue-500/25 px-4 py-3 text-base text-white placeholder:text-slate-500 outline-none transition"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-neonRed-500/15 border border-neonRed-500/40 px-4 py-2.5 text-sm text-neonRed-400">
              {error}
            </div>
          )}

          {/* Create vs Join grid */}
          <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Create */}
            <form
              onSubmit={handleCreate}
              className="rounded-xl bg-obsidian-950/60 border border-neonRed-500/25 p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-neonRed-400 font-semibold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Нова кімната</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Створи приватну гру, обери тематичні паки слів (Класика, 18+, IT, Поп) та запроси друзів за лінком.
                </p>
              </div>
              <button
                type="submit"
                disabled={busy || !nickname.trim()}
                className="btn-red w-full py-3 text-sm"
              >
                <span>{busy ? 'Створюємо...' : 'Створити кімнату'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Join */}
            <form
              onSubmit={handleJoin}
              className="rounded-xl bg-obsidian-950/60 border border-neonBlue-500/25 p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-neonBlue-400 font-semibold text-sm">
                  <Link2 className="w-4 h-4" />
                  <span>Приєднатися за кодом</span>
                </div>
                <input
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="Код (напр. K7M9QX) або лінк"
                  className="w-full rounded-lg bg-obsidian-900 border border-white/15 focus:border-neonBlue-400 px-3 py-2 text-sm font-mono uppercase text-white placeholder:text-slate-500 placeholder:normal-case placeholder:font-sans outline-none transition"
                />
              </div>
              <button
                type="submit"
                disabled={busy || !nickname.trim() || !roomInput.trim()}
                className="btn-blue w-full py-3 text-sm"
              >
                <span>{busy ? 'Підключення...' : 'Увійти в кімнату'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-400">
          <div className="glass-panel-subtle rounded-xl p-3.5 flex items-start gap-3">
            <Users className="w-4 h-4 text-neonRed-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-200 mb-0.5">Без реєстрації</p>
              <p>Просто відкрий посилання, введи нік і грай із друзями.</p>
            </div>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3.5 flex items-start gap-3">
            <Shield className="w-4 h-4 text-neonBlue-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-200 mb-0.5">Чесна серверна логіка</p>
              <p>Кольори карток захищені на сервері й доступні тільки Капітанам.</p>
            </div>
          </div>
          <div className="glass-panel-subtle rounded-xl p-3.5 flex items-start gap-3">
            <Smartphone className="w-4 h-4 text-neonGold-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-200 mb-0.5">Телефон і ПК</p>
              <p>Адаптивне поле 5×5, двокрокове відкриття без випадкових кліків.</p>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-[11px] text-slate-500 pt-6">
        Кодові Імена Онлайн • Українські словники + кастомні слова
      </footer>
    </div>
  );
};
