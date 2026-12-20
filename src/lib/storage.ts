import { CharacterBot, ChatMessage, ChatSession, UserPersona } from '../types';

const LS_BOTS_KEY = 'emberchat_custom_bots_v1';
const LS_SESSIONS_KEY = 'emberchat_sessions_v1';
const LS_MESSAGES_PREFIX = 'emberchat_messages_v1_';
const LS_FAVORITES_KEY = 'emberchat_favorites_v1';
const LS_PERSONA_KEY = 'emberchat_persona_v1';
const LS_MATURE_KEY = 'emberchat_mature_filter_v1';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function loadMaturePreference(): boolean {
  try {
    return localStorage.getItem(LS_MATURE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMaturePreference(enabled: boolean) {
  try {
    localStorage.setItem(LS_MATURE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadGuestBots(): CharacterBot[] {
  try {
    const raw = localStorage.getItem(LS_BOTS_KEY);
    return raw ? (JSON.parse(raw) as CharacterBot[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestBots(bots: CharacterBot[]) {
  try {
    localStorage.setItem(LS_BOTS_KEY, JSON.stringify(bots));
  } catch {
    // ignore
  }
}

export function loadGuestFavorites(): string[] {
  try {
    const raw = localStorage.getItem(LS_FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestFavorites(ids: string[]) {
  try {
    localStorage.setItem(LS_FAVORITES_KEY, JSON.stringify(ids.slice(0, 100)));
  } catch {
    // ignore
  }
}

export function loadGuestPersona(): UserPersona {
  try {
    const raw = localStorage.getItem(LS_PERSONA_KEY);
    if (raw) return JSON.parse(raw) as UserPersona;
  } catch {
    // ignore
  }
  return {
    name: 'Traveler',
    bio: 'An observant newcomer curious about every story and secret.',
  };
}

export function saveGuestPersona(persona: UserPersona) {
  try {
    localStorage.setItem(LS_PERSONA_KEY, JSON.stringify(persona));
  } catch {
    // ignore
  }
}

export function loadGuestSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(LS_SESSIONS_KEY);
    const list = raw ? (JSON.parse(raw) as ChatSession[]) : [];
    return list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch {
    return [];
  }
}

export function saveGuestSessions(sessions: ChatSession[]) {
  try {
    localStorage.setItem(LS_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore
  }
}

export function loadGuestMessages(chatId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(LS_MESSAGES_PREFIX + chatId);
    const list = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    return list.sort((a, b) => a.createdAtMs - b.createdAtMs);
  } catch {
    return [];
  }
}

export function saveGuestMessages(chatId: string, messages: ChatMessage[]) {
  try {
    localStorage.setItem(LS_MESSAGES_PREFIX + chatId, JSON.stringify(messages));
  } catch {
    // ignore
  }
}

export function deleteGuestMessages(chatId: string) {
  try {
    localStorage.removeItem(LS_MESSAGES_PREFIX + chatId);
  } catch {
    // ignore
  }
}
