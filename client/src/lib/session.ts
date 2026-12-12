const TOKEN_KEY = 'codenames_ua_session_token';
const NICK_KEY = 'codenames_ua_nickname';
const MUTE_KEY = 'codenames_ua_muted';

function generateToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;
}

export function getOrCreateSessionToken(): string {
  try {
    let token = sessionStorage.getItem(TOKEN_KEY);
    if (!token || token.length < 8) {
      token = generateToken();
      sessionStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  } catch {
    return generateToken();
  }
}

export function getSavedNickname(): string {
  try {
    return localStorage.getItem(NICK_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(nickname: string): void {
  try {
    localStorage.setItem(NICK_KEY, nickname.trim());
  } catch {
    // ignore storage errors
  }
}

export function getSavedMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
