export type Team = 'red' | 'blue';
export type Role = 'spymaster' | 'operative' | 'spectator';
export type CardType = 'red' | 'blue' | 'neutral' | 'assassin';
export type ClientCardType = CardType | 'hidden';

export type WordPackId = 'classic' | 'adult18' | 'vulgar' | 'itGeek' | 'popCulture';

export type RoomStatus = 'lobby' | 'playing' | 'finished';
export type TurnPhase = 'giving_clue' | 'guessing';
export type ClueCount = number | 'unlimited';
export type ReactionEmoji = '🔥' | '😂' | '😱' | '💀' | '👏';

export interface RoomReactionEvent {
  id: string;
  emoji: ReactionEmoji;
  nickname: string;
  team: Team | null;
  timestamp: number;
}

export interface PlayerStatsView {
  playerId: string;
  nickname: string;
  team: Team | null;
  correctReveals: number;
  totalReveals: number;
  assassinHits: number;
  currentStreak: number;
  bestStreak: number;
}

export interface WordPackInfo {
  id: WordPackId;
  name: string;
  description: string;
  badge: string;
  wordCount: number;
}

export interface RoomSettings {
  selectedPacks: WordPackId[];
  customWordsText: string;
  timerSeconds: number | null; // null = disabled; 60, 90, 120
}

export interface PlayerView {
  id: string;
  nickname: string;
  team: Team | null;
  role: Role;
  isHost: boolean;
  connected: boolean;
  lockedSpymasterThisRound: boolean;
}

export interface CardView {
  id: number;
  word: string;
  type: ClientCardType;
  revealed: boolean;
  revealedByNickname?: string;
  suggestions: string[]; // player IDs who marked this card
}

export interface Clue {
  id: string;
  word: string;
  count: ClueCount;
  team: Team;
  spymasterNickname: string;
  timestamp: number;
}

export type LogEntryType =
  | 'system'
  | 'clue'
  | 'reveal'
  | 'turn_end'
  | 'timer_expired'
  | 'win';

export interface LogEntry {
  id: string;
  type: LogEntryType;
  team?: Team;
  cardType?: CardType;
  message: string;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  team: Team | null;
  role: Role;
  text: string;
  timestamp: number;
}

export interface ClueBreakdownReveal {
  word: string;
  type: CardType;
  byNickname: string;
}

export interface ClueBreakdownEntry {
  id: string;
  turnNumber: number;
  team: Team;
  spymasterNickname: string;
  word: string;
  count: ClueCount;
  intendedWords: string[];
  revealedCards: ClueBreakdownReveal[];
}

export interface WinInfo {
  winner: Team;
  reason: 'all_cards' | 'assassin';
  assassinRevealedBy?: Team;
}

export interface RoomStateView {
  code: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: PlayerView[];
  cards: CardView[];
  startingTeam: Team;
  currentTurn: Team;
  turnPhase: TurnPhase;
  currentClue: Clue | null;
  guessesRemaining: number | null; // null = unlimited (0 or ∞)
  redRemaining: number;
  blueRemaining: number;
  redTotal: number;
  blueTotal: number;
  redFound: number;
  blueFound: number;
  redWins: number;
  blueWins: number;
  botSpymasters: Record<Team, boolean>;
  aiThinkingTeam: Team | null;
  aiEnabled: boolean;
  turnDeadline: number | null; // epoch ms when current phase expires
  logs: LogEntry[];
  clueBreakdown: ClueBreakdownEntry[];
  playerStats: PlayerStatsView[];
  chat: ChatMessage[];
  winInfo: WinInfo | null;
  availablePacks: WordPackInfo[];
  serverTime: number; // for clock skew adjustment on timer
}

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateRoomPayload {
  nickname: string;
  sessionToken: string;
}

export interface JoinRoomPayload {
  code: string;
  nickname: string;
  sessionToken: string;
}

export interface SetRolePayload {
  team: Team | null;
  role: Role;
}

export interface SubmitCluePayload {
  word: string;
  count: ClueCount;
  intendedWords?: string[];
}

export interface ClientToServerEvents {
  'room:create': (
    payload: CreateRoomPayload,
    cb: (res: ActionResponse<{ code: string; playerId: string }>) => void
  ) => void;
  'room:join': (
    payload: JoinRoomPayload,
    cb: (res: ActionResponse<{ code: string; playerId: string }>) => void
  ) => void;
  'room:leave': (cb?: (res: ActionResponse) => void) => void;
  'player:setRole': (
    payload: SetRolePayload,
    cb?: (res: ActionResponse) => void
  ) => void;
  'player:rename': (
    payload: { nickname: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'host:updateSettings': (
    payload: Partial<RoomSettings>,
    cb?: (res: ActionResponse) => void
  ) => void;
  'host:shuffleTeams': (cb?: (res: ActionResponse) => void) => void;
  'host:kickPlayer': (
    payload: { targetPlayerId: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'bot:setSpymaster': (
    payload: { team: Team; enabled: boolean },
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:start': (
    payload?: { resetRoles?: boolean },
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:submitClue': (
    payload: SubmitCluePayload,
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:toggleSuggestion': (
    payload: { cardId: number },
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:revealCard': (
    payload: { cardId: number },
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:endTurn': (cb?: (res: ActionResponse) => void) => void;
  'chat:send': (
    payload: { text: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'reaction:send': (
    payload: { emoji: ReactionEmoji },
    cb?: (res: ActionResponse) => void
  ) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomStateView) => void;
  'room:kicked': (payload: { reason: string }) => void;
  'room:reaction': (reaction: RoomReactionEvent) => void;
  'room:sound': (payload: {
    sound: 'clue' | 'correct' | 'neutral' | 'enemy' | 'assassin' | 'win' | 'turn';
  }) => void;
}
