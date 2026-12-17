import crypto from 'crypto';
import {
  ActionResponse,
  CardType,
  CardView,
  ChatMessage,
  Clue,
  ClueBreakdownEntry,
  ClueCount,
  LogEntry,
  PlayerStatsView,
  PlayerView,
  ReactionEmoji,
  Role,
  RoomReactionEvent,
  RoomSettings,
  RoomStateView,
  RoomStatus,
  Team,
  TurnPhase,
  WinInfo,
  WordPackId,
} from '../shared/types';
import { getAvailablePacks, sampleBoardWords, shuffleArray } from './words';
import { generateBotClue, isGeminiConfigured } from './aiSpymaster';

export type SoundEffect =
  | 'clue'
  | 'correct'
  | 'neutral'
  | 'enemy'
  | 'assassin'
  | 'win'
  | 'turn';

interface ServerPlayer {
  id: string;
  sessionToken: string;
  socketId: string | null;
  nickname: string;
  team: Team | null;
  role: Role;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
}

interface ServerCard {
  id: number;
  word: string;
  type: CardType;
  revealed: boolean;
  revealedByNickname?: string;
  suggestions: Set<string>;
}

interface ServerRoom {
  code: string;
  createdAt: number;
  lastActivityAt: number;
  status: RoomStatus;
  settings: RoomSettings;
  players: Map<string, ServerPlayer>; // keyed by playerId
  cards: ServerCard[];
  startingTeam: Team;
  hasPlayedRound: boolean;
  currentTurn: Team;
  turnPhase: TurnPhase;
  currentClue: Clue | null;
  guessesRemaining: number | null;
  redRemaining: number;
  blueRemaining: number;
  redWins: number;
  blueWins: number;
  botSpymasters: Record<Team, boolean>;
  aiThinkingTeam: Team | null;
  usedClues: string[];
  botTurnGeneration: number;
  lastBotCallAt: number;
  lastStartAt: number;
  turnDeadline: number | null;
  timerHandle: NodeJS.Timeout | null;
  hostTransferHandle: NodeJS.Timeout | null;
  roundSpymasterIds: Set<string>;
  logs: LogEntry[];
  clueBreakdown: ClueBreakdownEntry[];
  playerStats: Map<string, PlayerStatsView>;
  lastReactionAt: Map<string, number>;
  lastChatAt: Map<string, number>;
  chat: ChatMessage[];
  winInfo: WinInfo | null;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_PACKS: WordPackId[] = ['classic', 'adult18', 'vulgar', 'itGeek', 'popCulture'];
const ALLOWED_TIMERS = new Set<number | null>([null, 60, 90, 120]);
const ALLOWED_REACTIONS = new Set<ReactionEmoji>(['🔥', '😂', '😱', '💀', '👏']);
const MAX_ROOMS = 500;
const BOT_CALL_COOLDOWN_MS = 2500;
const START_GAME_COOLDOWN_MS = 1200;
const CHAT_COOLDOWN_MS = 400;
const CREATE_ROOM_COOLDOWN_MS = 1500;

function makeId(prefix = ''): string {
  return `${prefix}${crypto.randomBytes(6).toString('hex')}`;
}

function normalizeWord(word: string): string {
  return word.trim().toLocaleLowerCase('uk-UA').replace(/[’'`]/g, "'");
}

function sanitizeNickname(raw: string): string | null {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 1 || cleaned.length > 20) return null;
  return cleaned;
}

function otherTeam(team: Team): Team {
  return team === 'red' ? 'blue' : 'red';
}

function teamLabel(team: Team): string {
  return team === 'red' ? 'Червоні' : 'Сині';
}

export interface EngineHooks {
  onRoomUpdated: (roomCode: string) => void;
  onSound: (roomCode: string, sound: SoundEffect) => void;
  onReaction: (roomCode: string, reaction: RoomReactionEvent) => void;
  onPlayerKicked: (socketId: string, reason: string) => void;
}

export class GameEngine {
  private rooms = new Map<string, ServerRoom>();
  private socketToPlayer = new Map<string, { roomCode: string; playerId: string }>();
  private lastCreateRoomAt = new Map<string, number>();
  private hooks: EngineHooks;
  private gcInterval: NodeJS.Timeout;

  constructor(hooks: EngineHooks) {
    this.hooks = hooks;
    // Cleanup inactive/empty rooms every 5 minutes
    this.gcInterval = setInterval(() => this.cleanupOldRooms(), 5 * 60 * 1000);
  }

  destroy(): void {
    clearInterval(this.gcInterval);
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
    }
  }

  private clearTimers(room: ServerRoom): void {
    if (room.timerHandle) {
      clearTimeout(room.timerHandle);
      room.timerHandle = null;
    }
    if (room.hostTransferHandle) {
      clearTimeout(room.hostTransferHandle);
      room.hostTransferHandle = null;
    }
  }

  private cleanupOldRooms(): void {
    const now = Date.now();
    const EMPTY_ROOM_TTL = 10 * 60 * 1000;
    const DISCONNECTED_ROOM_TTL = 2 * 60 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      if (room.players.size === 0 && now - room.lastActivityAt > EMPTY_ROOM_TTL) {
        this.clearTimers(room);
        this.rooms.delete(code);
        continue;
      }
      const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
      if (!anyConnected && now - room.lastActivityAt > DISCONNECTED_ROOM_TTL) {
        this.clearTimers(room);
        this.rooms.delete(code);
      }
    }
    for (const [sockId, ts] of this.lastCreateRoomAt.entries()) {
      if (now - ts > 60_000) {
        this.lastCreateRoomAt.delete(sockId);
      }
    }
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 30; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
  }

  private addLog(
    room: ServerRoom,
    entry: Omit<LogEntry, 'id' | 'timestamp'>
  ): void {
    room.logs.push({
      ...entry,
      id: makeId('log_'),
      timestamp: Date.now(),
    });
    if (room.logs.length > 120) {
      room.logs = room.logs.slice(-120);
    }
  }

  private schedulePhaseTimer(room: ServerRoom): void {
    if (room.timerHandle) {
      clearTimeout(room.timerHandle);
      room.timerHandle = null;
    }
    room.turnDeadline = null;

    if (room.status !== 'playing' || !room.settings.timerSeconds) {
      return;
    }

    const ms = room.settings.timerSeconds * 1000;
    room.turnDeadline = Date.now() + ms;
    room.timerHandle = setTimeout(() => {
      this.handleTimerExpired(room.code);
    }, ms);
  }

  private handleTimerExpired(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.status !== 'playing') return;

    const expiredTeam = room.currentTurn;
    const phaseText =
      room.turnPhase === 'giving_clue' ? 'на підказку' : 'на відгадування';

    this.addLog(room, {
      type: 'timer_expired',
      team: expiredTeam,
      message: `Час ${phaseText} команди «${teamLabel(expiredTeam)}» вичерпано. Хід переходить далі.`,
    });

    this.switchTurn(room);
    this.hooks.onSound(room.code, 'turn');
    this.hooks.onRoomUpdated(room.code);
  }

  private switchTurn(room: ServerRoom): void {
    room.currentTurn = otherTeam(room.currentTurn);
    room.turnPhase = 'giving_clue';
    room.currentClue = null;
    room.guessesRemaining = null;
    room.aiThinkingTeam = null;
    room.botTurnGeneration += 1;
    for (const card of room.cards) {
      card.suggestions.clear();
    }
    this.schedulePhaseTimer(room);
    this.maybeTriggerBotClue(room);
  }

  private maybeTriggerBotClue(room: ServerRoom): void {
    if (room.status !== 'playing' || room.turnPhase !== 'giving_clue') return;
    const team = room.currentTurn;
    if (!room.botSpymasters[team] || room.aiThinkingTeam === team) return;

    const teamWords = room.cards
      .filter((c) => !c.revealed && c.type === team)
      .map((c) => c.word);
    if (teamWords.length === 0) return;

    const enemy = otherTeam(team);
    const enemyWords = room.cards
      .filter((c) => !c.revealed && c.type === enemy)
      .map((c) => c.word);
    const neutralWords = room.cards
      .filter((c) => !c.revealed && c.type === 'neutral')
      .map((c) => c.word);
    const assassinCard = room.cards.find((c) => !c.revealed && c.type === 'assassin');
    const allUnrevealedWords = room.cards
      .filter((c) => !c.revealed)
      .map((c) => c.word);

    room.aiThinkingTeam = team;
    const myGen = ++room.botTurnGeneration;
    const roomCode = room.code;
    const startedAt = Date.now();

    void (async () => {
      try {
        // Guard Gemini quota against rapid restarts / bot toggling
        const sinceLastCall = Date.now() - room.lastBotCallAt;
        if (sinceLastCall < BOT_CALL_COOLDOWN_MS) {
          await new Promise((r) => setTimeout(r, BOT_CALL_COOLDOWN_MS - sinceLastCall));
        }

        const beforeCallRoom = this.rooms.get(roomCode);
        if (
          !beforeCallRoom ||
          beforeCallRoom.botTurnGeneration !== myGen ||
          beforeCallRoom.status !== 'playing' ||
          beforeCallRoom.turnPhase !== 'giving_clue' ||
          beforeCallRoom.currentTurn !== team ||
          !beforeCallRoom.botSpymasters[team]
        ) {
          return;
        }
        beforeCallRoom.lastBotCallAt = Date.now();

        const result = await generateBotClue({
          team,
          teamWords,
          enemyWords,
          neutralWords,
          assassinWord: assassinCard ? assassinCard.word : null,
          allUnrevealedWords,
          previousClues: [...beforeCallRoom.usedClues],
        });

        // Brief minimum pacing only for instant offline fallback so UI doesn't flash abruptly
        if (result.source === 'offline') {
          const elapsed = Date.now() - startedAt;
          if (elapsed < 350) {
            await new Promise((r) => setTimeout(r, 350 - elapsed));
          }
        }

        const latest = this.rooms.get(roomCode);
        if (
          !latest ||
          latest.botTurnGeneration !== myGen ||
          latest.status !== 'playing' ||
          latest.turnPhase !== 'giving_clue' ||
          latest.currentTurn !== team ||
          !latest.botSpymasters[team]
        ) {
          return;
        }

        latest.aiThinkingTeam = null;
        const botName =
          result.source === 'gemini' ? '🤖 ШІ-Капітан' : '🤖 Бот-Капітан';
        this.applyClue(
          latest,
          team,
          botName,
          result.word,
          result.count,
          result.targets
        );
      } catch (err) {
        console.error('[GameEngine] Bot clue error:', err);
        const latest = this.rooms.get(roomCode);
        if (latest && latest.botTurnGeneration === myGen) {
          latest.aiThinkingTeam = null;
          this.hooks.onRoomUpdated(roomCode);
        }
      }
    })();
  }

  private getContext(socketId: string): { room: ServerRoom; player: ServerPlayer } | null {
    const mapping = this.socketToPlayer.get(socketId);
    if (!mapping) return null;
    const room = this.rooms.get(mapping.roomCode);
    if (!room) return null;
    const player = room.players.get(mapping.playerId);
    if (!player) return null;
    return { room, player };
  }

  getRoomSockets(roomCode: string): Array<{ socketId: string; playerId: string }> {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    const list: Array<{ socketId: string; playerId: string }> = [];
    for (const p of room.players.values()) {
      if (p.connected && p.socketId) {
        list.push({ socketId: p.socketId, playerId: p.id });
      }
    }
    return list;
  }

  private buildBaseView(room: ServerRoom) {
    const players: PlayerView[] = Array.from(room.players.values())
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        team: p.team,
        role: p.role,
        isHost: p.isHost,
        connected: p.connected,
        lockedSpymasterThisRound:
          room.status === 'playing' && room.roundSpymasterIds.has(p.id),
      }));

    let redTotal = 0;
    let blueTotal = 0;
    let redRemaining = 0;
    let blueRemaining = 0;
    for (const c of room.cards) {
      if (c.type === 'red') {
        redTotal += 1;
        if (!c.revealed) redRemaining += 1;
      } else if (c.type === 'blue') {
        blueTotal += 1;
        if (!c.revealed) blueRemaining += 1;
      }
    }

    const playerStats = Array.from(room.playerStats.values())
      .filter((s) => s.totalReveals > 0)
      .sort((a, b) => b.correctReveals - a.correctReveals || b.bestStreak - a.bestStreak);

    return {
      code: room.code,
      status: room.status,
      settings: {
        selectedPacks: [...room.settings.selectedPacks],
        customWordsText: room.settings.customWordsText,
        timerSeconds: room.settings.timerSeconds,
      },
      players,
      startingTeam: room.startingTeam,
      currentTurn: room.currentTurn,
      turnPhase: room.turnPhase,
      currentClue: room.currentClue,
      guessesRemaining: room.guessesRemaining,
      redRemaining,
      blueRemaining,
      redTotal,
      blueTotal,
      redFound: redTotal - redRemaining,
      blueFound: blueTotal - blueRemaining,
      redWins: room.redWins,
      blueWins: room.blueWins,
      botSpymasters: { ...room.botSpymasters },
      aiThinkingTeam: room.aiThinkingTeam,
      aiEnabled: isGeminiConfigured(),
      turnDeadline: room.turnDeadline,
      logs: room.logs,
      clueBreakdown: room.status === 'finished' ? room.clueBreakdown : [],
      playerStats,
      chat: room.chat,
      winInfo: room.winInfo,
      availablePacks: getAvailablePacks(),
      serverTime: Date.now(),
    };
  }

  private buildCardsForView(room: ServerRoom, canSeeSecretKey: boolean): CardView[] {
    return room.cards.map((c) => ({
      id: c.id,
      word: c.word,
      type: c.revealed || canSeeSecretKey ? c.type : 'hidden',
      revealed: c.revealed,
      revealedByNickname: c.revealedByNickname,
      suggestions: Array.from(c.suggestions),
    }));
  }

  getBroadcastStates(roomCode: string): Array<{ socketId: string; state: RoomStateView }> {
    const room = this.rooms.get(roomCode);
    if (!room) return [];

    const recipients: Array<{ socketId: string; canSeeSecret: boolean }> = [];
    for (const p of room.players.values()) {
      if (p.connected && p.socketId) {
        const canSeeSecret =
          room.status === 'finished' ||
          (room.status === 'playing' && p.role === 'spymaster');
        recipients.push({ socketId: p.socketId, canSeeSecret });
      }
    }
    if (recipients.length === 0) return [];

    const base = this.buildBaseView(room);
    let secretView: RoomStateView | null = null;
    let hiddenView: RoomStateView | null = null;

    return recipients.map(({ socketId, canSeeSecret }) => {
      if (canSeeSecret) {
        if (!secretView) {
          secretView = { ...base, cards: this.buildCardsForView(room, true) };
        }
        return { socketId, state: secretView };
      }
      if (!hiddenView) {
        hiddenView = { ...base, cards: this.buildCardsForView(room, false) };
      }
      return { socketId, state: hiddenView };
    });
  }

  getStateViewForPlayer(roomCode: string, playerId: string): RoomStateView | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const viewer = room.players.get(playerId);
    if (!viewer) return null;

    const canSeeSecretKey =
      room.status === 'finished' ||
      (room.status === 'playing' && viewer.role === 'spymaster');

    return {
      ...this.buildBaseView(room),
      cards: this.buildCardsForView(room, canSeeSecretKey),
    };
  }

  createRoom(
    socketId: string,
    nicknameRaw: string,
    sessionToken: string
  ): ActionResponse<{ code: string; playerId: string }> {
    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return { ok: false, error: 'Введи коректний нікнейм (від 1 до 20 символів).' };
    }
    if (!sessionToken || sessionToken.length < 8) {
      return { ok: false, error: 'Недійсний токен сесії.' };
    }

    const now = Date.now();
    const lastCreate = this.lastCreateRoomAt.get(socketId) ?? 0;
    if (now - lastCreate < CREATE_ROOM_COOLDOWN_MS) {
      return { ok: false, error: 'Зачекай секунду перед створенням нової кімнати.' };
    }
    if (this.rooms.size >= MAX_ROOMS) {
      this.cleanupOldRooms();
      if (this.rooms.size >= MAX_ROOMS) {
        return { ok: false, error: 'Сервер переповнений кімнатами. Спробуй трохи пізніше.' };
      }
    }
    this.lastCreateRoomAt.set(socketId, now);

    // Leave previous room if socket was in one
    this.leaveRoom(socketId);

    const code = this.generateRoomCode();
    const playerId = makeId('p_');

    const hostPlayer: ServerPlayer = {
      id: playerId,
      sessionToken,
      socketId,
      nickname,
      team: 'red',
      role: 'operative',
      isHost: true,
      connected: true,
      joinedAt: now,
    };

    const room: ServerRoom = {
      code,
      createdAt: now,
      lastActivityAt: now,
      status: 'lobby',
      settings: {
        selectedPacks: ['classic'],
        customWordsText: '',
        timerSeconds: null,
      },
      players: new Map([[playerId, hostPlayer]]),
      cards: [],
      startingTeam: 'red',
      hasPlayedRound: false,
      currentTurn: 'red',
      turnPhase: 'giving_clue',
      currentClue: null,
      guessesRemaining: null,
      redRemaining: 0,
      blueRemaining: 0,
      redWins: 0,
      blueWins: 0,
      botSpymasters: { red: false, blue: false },
      aiThinkingTeam: null,
      usedClues: [],
      botTurnGeneration: 0,
      lastBotCallAt: 0,
      lastStartAt: 0,
      turnDeadline: null,
      timerHandle: null,
      hostTransferHandle: null,
      roundSpymasterIds: new Set(),
      logs: [],
      clueBreakdown: [],
      playerStats: new Map(),
      lastReactionAt: new Map(),
      lastChatAt: new Map(),
      chat: [],
      winInfo: null,
    };

    this.addLog(room, {
      type: 'system',
      message: `${nickname} створив(ла) кімнату ${code}.`,
    });

    this.rooms.set(code, room);
    this.socketToPlayer.set(socketId, { roomCode: code, playerId });
    this.hooks.onRoomUpdated(code);

    return { ok: true, data: { code, playerId } };
  }

  joinRoom(
    socketId: string,
    codeRaw: string,
    nicknameRaw: string,
    sessionToken: string
  ): ActionResponse<{ code: string; playerId: string }> {
    const code = codeRaw.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Кімнату «${code}» не знайдено. Перевір посилання або код.` };
    }

    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return { ok: false, error: 'Введи коректний нікнейм (від 1 до 20 символів).' };
    }

    // Check if already in another room on this socket
    const prev = this.socketToPlayer.get(socketId);
    if (prev && prev.roomCode !== code) {
      this.leaveRoom(socketId);
    }

    room.lastActivityAt = Date.now();

    // Check reconnect via sessionToken
    let existing: ServerPlayer | undefined;
    for (const p of room.players.values()) {
      if (p.sessionToken === sessionToken) {
        existing = p;
        break;
      }
    }

    if (existing) {
      if (existing.socketId && existing.socketId !== socketId) {
        this.socketToPlayer.delete(existing.socketId);
      }
      existing.socketId = socketId;
      existing.connected = true;
      existing.nickname = nickname;

      // Cancel pending host transfer if host reconnected
      if (existing.isHost && room.hostTransferHandle) {
        clearTimeout(room.hostTransferHandle);
        room.hostTransferHandle = null;
      }

      // Ensure someone is host if none currently
      const hasHost = Array.from(room.players.values()).some((p) => p.isHost && p.connected);
      if (!hasHost) {
        for (const p of room.players.values()) p.isHost = false;
        existing.isHost = true;
      }

      this.socketToPlayer.set(socketId, { roomCode: code, playerId: existing.id });
      this.hooks.onRoomUpdated(code);
      return { ok: true, data: { code, playerId: existing.id } };
    }

    // New player joining room
    const playerId = makeId('p_');
    const hasConnectedHost = Array.from(room.players.values()).some(
      (p) => p.isHost && p.connected
    );

    // Auto-balance team in lobby; join as spectator if mid-game (can switch to operative anytime)
    let defaultTeam: Team | null = null;
    let defaultRole: Role = 'spectator';

    if (room.status === 'lobby') {
      const redCount = Array.from(room.players.values()).filter(
        (p) => p.team === 'red'
      ).length;
      const blueCount = Array.from(room.players.values()).filter(
        (p) => p.team === 'blue'
      ).length;
      defaultTeam = redCount <= blueCount ? 'red' : 'blue';
      defaultRole = 'operative';
    }

    if (!hasConnectedHost) {
      for (const p of room.players.values()) p.isHost = false;
    }

    const newPlayer: ServerPlayer = {
      id: playerId,
      sessionToken,
      socketId,
      nickname,
      team: defaultTeam,
      role: defaultRole,
      isHost: !hasConnectedHost,
      connected: true,
      joinedAt: Date.now(),
    };

    room.players.set(playerId, newPlayer);
    this.socketToPlayer.set(socketId, { roomCode: code, playerId });

    this.addLog(room, {
      type: 'system',
      message: `${nickname} приєднався(лась) до кімнати.`,
    });

    this.hooks.onRoomUpdated(code);
    return { ok: true, data: { code, playerId } };
  }

  leaveRoom(socketId: string): void {
    const ctx = this.getContext(socketId);
    if (!ctx) return;
    const { room, player } = ctx;

    this.socketToPlayer.delete(socketId);
    room.players.delete(player.id);
    room.lastReactionAt.delete(player.id);
    room.lastChatAt.delete(player.id);
    for (const card of room.cards) {
      card.suggestions.delete(player.id);
    }

    this.addLog(room, {
      type: 'system',
      message: `${player.nickname} залишив(ла) кімнату.`,
    });

    if (player.isHost) {
      this.assignNextHost(room);
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
  }

  handleDisconnect(socketId: string): void {
    this.lastCreateRoomAt.delete(socketId);
    const ctx = this.getContext(socketId);
    if (!ctx) return;
    const { room, player } = ctx;

    this.socketToPlayer.delete(socketId);
    if (player.socketId !== socketId) return;

    player.connected = false;
    player.socketId = null;
    room.lastActivityAt = Date.now();

    // Grace period of 10s before transferring host (prevents losing host on F5 refresh)
    if (player.isHost) {
      if (room.hostTransferHandle) clearTimeout(room.hostTransferHandle);
      room.hostTransferHandle = setTimeout(() => {
        const currentRoom = this.rooms.get(room.code);
        if (!currentRoom) return;
        const currentHost = Array.from(currentRoom.players.values()).find((p) => p.isHost);
        if (!currentHost || !currentHost.connected) {
          this.assignNextHost(currentRoom);
          this.hooks.onRoomUpdated(currentRoom.code);
        }
      }, 10_000);
    }

    this.hooks.onRoomUpdated(room.code);
  }

  private assignNextHost(room: ServerRoom): void {
    const next = Array.from(room.players.values())
      .filter((p) => p.connected)
      .sort((a, b) => a.joinedAt - b.joinedAt)[0];

    for (const p of room.players.values()) {
      p.isHost = false;
    }

    if (next) {
      next.isHost = true;
      this.addLog(room, {
        type: 'system',
        message: `${next.nickname} став(ла) новим хостом кімнати.`,
      });
    }
  }

  setRole(
    socketId: string,
    team: Team | null,
    role: Role
  ): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (role === 'spectator') {
      team = null;
    } else if (team !== 'red' && team !== 'blue') {
      return { ok: false, error: 'Обери команду: Червоні або Сині.' };
    }

    // Anti-peeking check: if player viewed Spymaster keycard during this active round,
    // they cannot become an operative until the round finishes.
    if (
      room.status === 'playing' &&
      role === 'operative' &&
      room.roundSpymasterIds.has(player.id)
    ) {
      return {
        ok: false,
        error:
          'Ти вже бачив(ла) ключ Капітана в цьому раунді, тому повернутися в оперативники можна лише в наступному раунді.',
      };
    }

    // Only one connected spymaster per team
    if (role === 'spymaster' && team) {
      const existingSpymaster = Array.from(room.players.values()).find(
        (p) => p.id !== player.id && p.team === team && p.role === 'spymaster'
      );
      if (existingSpymaster) {
        if (existingSpymaster.connected) {
          return {
            ok: false,
            error: `У команді «${teamLabel(team)}» вже є Капітан (${existingSpymaster.nickname}).`,
          };
        }
        // Take over from disconnected spymaster
        existingSpymaster.role = 'spectator';
        existingSpymaster.team = null;
      }

      if (room.status === 'playing') {
        room.roundSpymasterIds.add(player.id);
      }

      // Human taking over spymaster disables the bot for that team
      if (room.botSpymasters[team]) {
        room.botSpymasters[team] = false;
        if (room.aiThinkingTeam === team) {
          room.aiThinkingTeam = null;
          room.botTurnGeneration += 1;
        }
      }
    }

    // Clear suggestions if changing team or leaving operative
    if (player.team !== team || role !== 'operative') {
      for (const card of room.cards) {
        card.suggestions.delete(player.id);
      }
    }

    player.team = team;
    player.role = role;
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  renamePlayer(socketId: string, nicknameRaw: string): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname) {
      return { ok: false, error: 'Нікнейм має бути від 1 до 20 символів.' };
    }
    ctx.player.nickname = nickname;
    const existingStats = ctx.room.playerStats.get(ctx.player.id);
    if (existingStats) {
      existingStats.nickname = nickname;
    }
    ctx.room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(ctx.room.code);
    return { ok: true };
  }

  updateSettings(
    socketId: string,
    partial: Partial<RoomSettings>
  ): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;
    if (!player.isHost) {
      return { ok: false, error: 'Тільки хост може змінювати налаштування кімнати.' };
    }

    if (partial.selectedPacks !== undefined) {
      const valid = partial.selectedPacks.filter((p) => ALLOWED_PACKS.includes(p));
      room.settings.selectedPacks = Array.from(new Set(valid));
    }

    if (partial.customWordsText !== undefined) {
      room.settings.customWordsText = String(partial.customWordsText).slice(0, 8000);
    }

    if (partial.timerSeconds !== undefined) {
      const val = partial.timerSeconds === null ? null : Number(partial.timerSeconds);
      if (!ALLOWED_TIMERS.has(val)) {
        return { ok: false, error: 'Недопустиме значення таймера.' };
      }
      room.settings.timerSeconds = val;
      if (room.status === 'playing') {
        this.schedulePhaseTimer(room);
      }
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  shuffleTeams(socketId: string): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;
    if (!player.isHost) {
      return { ok: false, error: 'Тільки хост може перемішувати команди.' };
    }
    if (room.status === 'playing') {
      return {
        ok: false,
        error: 'Перемішати команди можна в лобі або після завершення раунду.',
      };
    }

    const activePlayers = shuffleArray(
      Array.from(room.players.values()).filter((p) => p.connected)
    );

    activePlayers.forEach((p, idx) => {
      p.team = idx % 2 === 0 ? 'red' : 'blue';
      p.role = 'operative';
    });

    // Assign a spymaster per team if there are >= 2 players on that team
    const reds = activePlayers.filter((p) => p.team === 'red');
    const blues = activePlayers.filter((p) => p.team === 'blue');
    if (reds.length >= 2 && !room.botSpymasters.red) reds[0].role = 'spymaster';
    if (blues.length >= 2 && !room.botSpymasters.blue) blues[0].role = 'spymaster';

    this.addLog(room, {
      type: 'system',
      message: `${player.nickname} випадково перемішав(ла) команди.`,
    });

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  kickPlayer(socketId: string, targetPlayerId: string): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;
    if (!player.isHost) {
      return { ok: false, error: 'Тільки хост може вилучати гравців.' };
    }
    if (targetPlayerId === player.id) {
      return { ok: false, error: 'Не можна вилучити самого себе.' };
    }

    const target = room.players.get(targetPlayerId);
    if (!target) {
      return { ok: false, error: 'Гравця не знайдено.' };
    }

    room.players.delete(targetPlayerId);
    room.lastReactionAt.delete(targetPlayerId);
    room.lastChatAt.delete(targetPlayerId);
    for (const card of room.cards) {
      card.suggestions.delete(targetPlayerId);
    }

    if (target.socketId) {
      this.socketToPlayer.delete(target.socketId);
      this.hooks.onPlayerKicked(
        target.socketId,
        'Хост вилучив тебе з кімнати.'
      );
    }

    this.addLog(room, {
      type: 'system',
      message: `Хост вилучив гравця ${target.nickname}.`,
    });

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  setBotSpymaster(socketId: string, team: Team, enabled: boolean): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (team !== 'red' && team !== 'blue') {
      return { ok: false, error: 'Невірна команда.' };
    }

    if (enabled) {
      const existingHuman = Array.from(room.players.values()).find(
        (p) => p.team === team && p.role === 'spymaster'
      );
      if (existingHuman && existingHuman.connected && !player.isHost && existingHuman.id !== player.id) {
        return {
          ok: false,
          error: `У команді «${teamLabel(team)}» вже є живий Капітан (${existingHuman.nickname}). Замінити його на бота може лише хост.`,
        };
      }
      if (existingHuman) {
        const locked = room.status === 'playing' && room.roundSpymasterIds.has(existingHuman.id);
        existingHuman.role = locked ? 'spectator' : 'operative';
        if (locked) existingHuman.team = null;
      }

      room.botSpymasters[team] = true;
      this.addLog(room, {
        type: 'system',
        team,
        message: `🤖 Увімкнено Бота-Капітана для команди «${teamLabel(team)}».`,
      });

      this.maybeTriggerBotClue(room);
    } else {
      room.botSpymasters[team] = false;
      if (room.aiThinkingTeam === team) {
        room.aiThinkingTeam = null;
        room.botTurnGeneration += 1;
      }
      this.addLog(room, {
        type: 'system',
        team,
        message: `🤖 Бота-Капітана вимкнено для команди «${teamLabel(team)}».`,
      });
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  startGame(socketId: string, resetRoles = false): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;
    if (!player.isHost) {
      return { ok: false, error: 'Тільки хост може почати або перезапустити гру.' };
    }

    const now = Date.now();
    if (now - room.lastStartAt < START_GAME_COOLDOWN_MS) {
      return { ok: false, error: 'Зачекай секунду перед новим запуском гри.' };
    }
    room.lastStartAt = now;

    const sampled = sampleBoardWords(
      room.settings.selectedPacks,
      room.settings.customWordsText,
      25
    );
    if (!sampled.ok) {
      return { ok: false, error: sampled.error };
    }

    if (resetRoles) {
      for (const p of room.players.values()) {
        if (p.role === 'spymaster') {
          p.role = 'operative';
        }
      }
    }

    const startingTeam: Team = room.hasPlayedRound
      ? otherTeam(room.startingTeam)
      : Math.random() < 0.5
        ? 'red'
        : 'blue';
    const secondTeam = otherTeam(startingTeam);

    const cardTypes: CardType[] = shuffleArray([
      ...Array<CardType>(9).fill(startingTeam),
      ...Array<CardType>(8).fill(secondTeam),
      ...Array<CardType>(7).fill('neutral'),
      'assassin',
    ]);

    room.cards = sampled.words.map((word, idx) => ({
      id: idx,
      word,
      type: cardTypes[idx],
      revealed: false,
      suggestions: new Set<string>(),
    }));

    room.status = 'playing';
    room.startingTeam = startingTeam;
    room.hasPlayedRound = true;
    room.currentTurn = startingTeam;
    room.turnPhase = 'giving_clue';
    room.currentClue = null;
    room.guessesRemaining = null;
    room.redRemaining = startingTeam === 'red' ? 9 : 8;
    room.blueRemaining = startingTeam === 'blue' ? 9 : 8;
    room.winInfo = null;
    room.usedClues = [];
    room.clueBreakdown = [];
    room.aiThinkingTeam = null;
    room.botTurnGeneration += 1;
    room.roundSpymasterIds = new Set(
      Array.from(room.players.values())
        .filter((p) => p.role === 'spymaster')
        .map((p) => p.id)
    );

    this.addLog(room, {
      type: 'system',
      team: startingTeam,
      message: `Нова гра почалася! Першими ходять «${teamLabel(startingTeam)}» (9 карток).`,
    });

    this.schedulePhaseTimer(room);
    this.maybeTriggerBotClue(room);
    room.lastActivityAt = Date.now();
    this.hooks.onSound(room.code, 'turn');
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  private applyClue(
    room: ServerRoom,
    team: Team,
    spymasterNickname: string,
    word: string,
    count: ClueCount,
    intendedWords: string[] = []
  ): void {
    const clue: Clue = {
      id: makeId('clue_'),
      word: word.toLocaleUpperCase('uk-UA'),
      count,
      team,
      spymasterNickname,
      timestamp: Date.now(),
    };

    room.currentClue = clue;
    room.usedClues.push(clue.word);
    room.clueBreakdown.push({
      id: clue.id,
      turnNumber: room.clueBreakdown.length + 1,
      team,
      spymasterNickname,
      word: clue.word,
      count,
      intendedWords: [...intendedWords],
      revealedCards: [],
    });
    room.turnPhase = 'guessing';
    room.guessesRemaining =
      count === 'unlimited' || count === 0 ? null : count + 1;

    for (const card of room.cards) {
      card.suggestions.clear();
    }

    const countDisplay = count === 'unlimited' ? '∞' : String(count);
    this.addLog(room, {
      type: 'clue',
      team,
      message: `${spymasterNickname} (${teamLabel(team)}): «${clue.word}» — ${countDisplay}`,
    });

    this.schedulePhaseTimer(room);
    room.lastActivityAt = Date.now();
    this.hooks.onSound(room.code, 'clue');
    this.hooks.onRoomUpdated(room.code);
  }

  submitClue(
    socketId: string,
    wordRaw: string,
    count: ClueCount,
    intendedWordsRaw?: string[]
  ): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (room.status !== 'playing') {
      return { ok: false, error: 'Гра зараз не активна.' };
    }
    if (room.turnPhase !== 'giving_clue') {
      return { ok: false, error: 'Підказку на цей хід уже дано.' };
    }
    if (player.role !== 'spymaster' || player.team !== room.currentTurn) {
      return { ok: false, error: 'Зараз підказку дає Капітан активної команди.' };
    }

    const word = wordRaw.trim();
    if (!word) {
      return { ok: false, error: 'Введи слово-підказку.' };
    }
    if (/\s/.test(word)) {
      return { ok: false, error: 'Підказка має складатися з одного слова (без пробілів).' };
    }
    if (word.length > 32) {
      return { ok: false, error: 'Слово-підказка занадто довге (макс. 32 символи).' };
    }

    const normClue = normalizeWord(word);
    const conflictCard = room.cards.find(
      (c) => !c.revealed && normalizeWord(c.word) === normClue
    );
    if (conflictCard) {
      return {
        ok: false,
        error: `Не можна використовувати слово «${conflictCard.word}», яке є серед невідкритих на полі.`,
      };
    }

    if (
      count !== 'unlimited' &&
      (!Number.isInteger(count) || count < 0 || count > 9)
    ) {
      return { ok: false, error: 'Обери число від 0 до 9 або ∞.' };
    }

    const teamUnrevealedByNorm = new Map<string, string>();
    for (const c of room.cards) {
      if (!c.revealed && c.type === room.currentTurn) {
        teamUnrevealedByNorm.set(normalizeWord(c.word), c.word);
      }
    }
    const intendedWords: string[] = [];
    const seenIntended = new Set<string>();
    if (Array.isArray(intendedWordsRaw)) {
      for (const raw of intendedWordsRaw) {
        const norm = normalizeWord(String(raw ?? ''));
        const exact = teamUnrevealedByNorm.get(norm);
        if (exact && !seenIntended.has(norm)) {
          seenIntended.add(norm);
          intendedWords.push(exact);
        }
      }
    }

    this.applyClue(
      room,
      room.currentTurn,
      player.nickname,
      word,
      count,
      intendedWords
    );
    return { ok: true };
  }

  toggleSuggestion(socketId: string, cardId: number): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (room.status !== 'playing' || room.turnPhase !== 'guessing') {
      return { ok: false, error: 'Зараз не фаза відгадування.' };
    }
    if (player.role !== 'operative' || player.team !== room.currentTurn) {
      return { ok: false, error: 'Обирати картки можуть лише оперативники активної команди.' };
    }

    const card = room.cards[cardId];
    if (!card || card.revealed) {
      return { ok: false, error: 'Ця картка вже відкрита.' };
    }

    if (card.suggestions.has(player.id)) {
      card.suggestions.delete(player.id);
    } else {
      card.suggestions.add(player.id);
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  revealCard(socketId: string, cardId: number): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (room.status !== 'playing' || room.turnPhase !== 'guessing') {
      return { ok: false, error: 'Зараз не фаза відгадування.' };
    }
    if (player.role !== 'operative' || player.team !== room.currentTurn) {
      return { ok: false, error: 'Відкривати картки можуть лише оперативники активної команди.' };
    }

    const card = room.cards[cardId];
    if (!card || card.revealed) {
      return { ok: false, error: 'Ця картка вже відкрита.' };
    }

    // Require strictly more than 50% of connected operatives on the active team to vote for this word
    const activeOperativeIds = new Set(
      Array.from(room.players.values())
        .filter(
          (p) =>
            p.connected &&
            p.team === room.currentTurn &&
            p.role === 'operative'
        )
        .map((p) => p.id)
    );
    const totalOperatives = Math.max(1, activeOperativeIds.size);
    const requiredVotes = Math.floor(totalOperatives / 2) + 1;
    const currentVotes = Array.from(card.suggestions).filter((id) =>
      activeOperativeIds.has(id)
    ).length;

    if (currentVotes < requiredVotes) {
      return {
        ok: false,
        error: `Для відкриття «${card.word}» потрібно більше 50% голосів оперативників (${currentVotes}/${requiredVotes}).`,
      };
    }

    card.revealed = true;
    card.revealedByNickname = player.nickname;
    card.suggestions.clear();

    if (room.currentClue) {
      const activeEntry = room.clueBreakdown.find(
        (entry) => entry.id === room.currentClue?.id
      );
      if (activeEntry) {
        activeEntry.revealedCards.push({
          word: card.word,
          type: card.type,
          byNickname: player.nickname,
        });
      }
    }

    const activeTeam = room.currentTurn;
    const enemyTeam = otherTeam(activeTeam);

    // Update room-level player statistics across rounds
    let stats = room.playerStats.get(player.id);
    if (!stats) {
      stats = {
        playerId: player.id,
        nickname: player.nickname,
        team: player.team,
        correctReveals: 0,
        totalReveals: 0,
        assassinHits: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
      room.playerStats.set(player.id, stats);
    }
    stats.nickname = player.nickname;
    stats.team = player.team;
    stats.totalReveals += 1;
    if (card.type === activeTeam) {
      stats.correctReveals += 1;
      stats.currentStreak += 1;
      if (stats.currentStreak > stats.bestStreak) {
        stats.bestStreak = stats.currentStreak;
      }
    } else {
      stats.currentStreak = 0;
      if (card.type === 'assassin') {
        stats.assassinHits += 1;
      }
    }

    room.redRemaining = room.cards.filter((c) => c.type === 'red' && !c.revealed).length;
    room.blueRemaining = room.cards.filter((c) => c.type === 'blue' && !c.revealed).length;

    const cardTypeLabel: Record<CardType, string> = {
      red: 'Червоний агент',
      blue: 'Синій агент',
      neutral: 'Мирний житель',
      assassin: 'УБИВЦЯ',
    };

    this.addLog(room, {
      type: 'reveal',
      team: activeTeam,
      cardType: card.type,
      message: `${player.nickname} відкрив(ла) «${card.word}» — ${cardTypeLabel[card.type]}`,
    });

    // 1. Assassin -> immediate loss
    if (card.type === 'assassin') {
      room.status = 'finished';
      if (enemyTeam === 'red') room.redWins += 1;
      else room.blueWins += 1;
      room.winInfo = {
        winner: enemyTeam,
        reason: 'assassin',
        assassinRevealedBy: activeTeam,
      };
      this.clearPhaseTimerOnly(room);
      this.addLog(room, {
        type: 'win',
        team: enemyTeam,
        message: `Команда «${teamLabel(activeTeam)}» натрапила на Вбивцю! Перемогли «${teamLabel(enemyTeam)}»!`,
      });
      this.hooks.onSound(room.code, 'assassin');
      this.hooks.onRoomUpdated(room.code);
      return { ok: true };
    }

    // 2. Check if either team reached 0 remaining cards
    if (room.redRemaining === 0 || room.blueRemaining === 0) {
      const winner: Team = room.redRemaining === 0 ? 'red' : 'blue';
      room.status = 'finished';
      if (winner === 'red') room.redWins += 1;
      else room.blueWins += 1;
      room.winInfo = {
        winner,
        reason: 'all_cards',
      };
      this.clearPhaseTimerOnly(room);
      this.addLog(room, {
        type: 'win',
        team: winner,
        message: `Усі агенти команди «${teamLabel(winner)}» розкриті! Перемога!`,
      });
      this.hooks.onSound(room.code, 'win');
      this.hooks.onRoomUpdated(room.code);
      return { ok: true };
    }

    // 3. Correct guess
    if (card.type === activeTeam) {
      this.hooks.onSound(room.code, 'correct');
      if (room.guessesRemaining !== null) {
        room.guessesRemaining -= 1;
        if (room.guessesRemaining <= 0) {
          this.addLog(room, {
            type: 'turn_end',
            team: activeTeam,
            message: `Спроби команди «${teamLabel(activeTeam)}» вичерпано. Хід переходить до «${teamLabel(enemyTeam)}».`,
          });
          this.switchTurn(room);
        }
      }
    } else if (card.type === 'neutral') {
      this.hooks.onSound(room.code, 'neutral');
      this.switchTurn(room);
    } else {
      this.hooks.onSound(room.code, 'enemy');
      this.switchTurn(room);
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  private clearPhaseTimerOnly(room: ServerRoom): void {
    if (room.timerHandle) {
      clearTimeout(room.timerHandle);
      room.timerHandle = null;
    }
    room.turnDeadline = null;
    room.aiThinkingTeam = null;
    room.botTurnGeneration += 1;
  }

  endTurn(socketId: string): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (room.status !== 'playing' || room.turnPhase !== 'guessing') {
      return { ok: false, error: 'Завершити хід можна лише під час відгадування.' };
    }
    if (player.role !== 'operative' || player.team !== room.currentTurn) {
      return { ok: false, error: 'Завершити хід можуть лише оперативники активної команди.' };
    }

    const endedTeam = room.currentTurn;
    this.addLog(room, {
      type: 'turn_end',
      team: endedTeam,
      message: `${player.nickname} завершив(ла) хід команди «${teamLabel(endedTeam)}».`,
    });

    this.switchTurn(room);
    room.lastActivityAt = Date.now();
    this.hooks.onSound(room.code, 'turn');
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  sendChat(socketId: string, textRaw: string): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    const text = textRaw.trim();
    if (!text) return { ok: false, error: 'Повідомлення порожнє.' };
    if (text.length > 280) {
      return { ok: false, error: 'Повідомлення занадто довге (макс. 280 символів).' };
    }

    const now = Date.now();
    const lastChat = room.lastChatAt.get(player.id) ?? 0;
    if (now - lastChat < CHAT_COOLDOWN_MS) {
      return { ok: true };
    }
    room.lastChatAt.set(player.id, now);

    const msg: ChatMessage = {
      id: makeId('msg_'),
      playerId: player.id,
      nickname: player.nickname,
      team: player.team,
      role: player.role,
      text,
      timestamp: now,
    };

    room.chat.push(msg);
    if (room.chat.length > 100) {
      room.chat = room.chat.slice(-100);
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room.code);
    return { ok: true };
  }

  sendReaction(socketId: string, emoji: ReactionEmoji): ActionResponse {
    const ctx = this.getContext(socketId);
    if (!ctx) return { ok: false, error: 'Ти не в кімнаті.' };
    const { room, player } = ctx;

    if (!ALLOWED_REACTIONS.has(emoji)) {
      return { ok: false, error: 'Непідтримувана реакція.' };
    }

    const now = Date.now();
    const lastAt = room.lastReactionAt.get(player.id) ?? 0;
    if (now - lastAt < 450) {
      return { ok: true };
    }
    room.lastReactionAt.set(player.id, now);
    room.lastActivityAt = now;

    this.hooks.onReaction(room.code, {
      id: makeId('rx_'),
      emoji,
      nickname: player.nickname,
      team: player.team,
      timestamp: now,
    });
    return { ok: true };
  }
}
