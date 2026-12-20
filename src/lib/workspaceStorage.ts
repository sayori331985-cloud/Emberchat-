import {
  GroupChatRoom,
  Lorebook,
  Rulebook,
  UserPersona,
} from '../types';

function scopeKey(base: string, uid?: string): string {
  return `${base}_${uid || 'guest'}`;
}

export function loadUserLorebooks(uid?: string): Lorebook[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_lorebooks_v1', uid));
    return raw ? (JSON.parse(raw) as Lorebook[]) : [];
  } catch {
    return [];
  }
}

export function saveUserLorebooks(list: Lorebook[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_lorebooks_v1', uid), JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadUserRulebooks(uid?: string): Rulebook[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_rulebooks_v1', uid));
    return raw ? (JSON.parse(raw) as Rulebook[]) : [];
  } catch {
    return [];
  }
}

export function saveUserRulebooks(list: Rulebook[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_rulebooks_v1', uid), JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadGroupRooms(uid?: string): GroupChatRoom[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_groups_v1', uid));
    const list = raw ? (JSON.parse(raw) as GroupChatRoom[]) : [];
    return list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch {
    return [];
  }
}

export function saveGroupRooms(rooms: GroupChatRoom[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_groups_v1', uid), JSON.stringify(rooms));
  } catch {
    // ignore
  }
}

export function loadLikedBotIds(uid?: string): string[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_liked_bots_v1', uid));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveLikedBotIds(ids: string[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_liked_bots_v1', uid), JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadSavedPersonas(uid?: string): UserPersona[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_personas_list_v1', uid));
    return raw ? (JSON.parse(raw) as UserPersona[]) : [];
  } catch {
    return [];
  }
}

export function saveSavedPersonas(list: UserPersona[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_personas_list_v1', uid), JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function loadChatAttachments(
  chatId: string
): { lorebookIds: string[]; rulebookIds: string[] } {
  try {
    const raw = localStorage.getItem(`emberchat_attach_${chatId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lorebookIds: Array.isArray(parsed.lorebookIds) ? parsed.lorebookIds : [],
        rulebookIds: Array.isArray(parsed.rulebookIds) ? parsed.rulebookIds : [],
      };
    }
  } catch {
    // ignore
  }
  return { lorebookIds: [], rulebookIds: [] };
}

export function saveChatAttachments(
  chatId: string,
  lorebookIds: string[],
  rulebookIds: string[]
) {
  try {
    localStorage.setItem(
      `emberchat_attach_${chatId}`,
      JSON.stringify({ lorebookIds, rulebookIds })
    );
  } catch {
    // ignore
  }
}

export interface ChatAppearanceSettings {
  theme: 'purple' | 'midnight' | 'obsidian';
  actionColor: 'lavender' | 'cyan' | 'rose';
  fontSize: 'sm' | 'base' | 'lg';
  compactBubbles: boolean;
}

export const DEFAULT_CHAT_APPEARANCE: ChatAppearanceSettings = {
  theme: 'purple',
  actionColor: 'lavender',
  fontSize: 'base',
  compactBubbles: false,
};

export function loadChatAppearance(uid?: string): ChatAppearanceSettings {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_appearance_v1', uid));
    if (raw) {
      return { ...DEFAULT_CHAT_APPEARANCE, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CHAT_APPEARANCE;
}

export function saveChatAppearance(settings: ChatAppearanceSettings, uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_appearance_v1', uid), JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export interface GenerationSettings {
  responseStyle: 'concise' | 'balanced' | 'novel';
  temperature: number;
  maxContextMessages: number;
}

export const DEFAULT_GENERATION_SETTINGS: GenerationSettings = {
  responseStyle: 'balanced',
  temperature: 0.9,
  maxContextMessages: 24,
};

export function loadGenerationSettings(uid?: string): GenerationSettings {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_generation_v1', uid));
    if (raw) {
      return { ...DEFAULT_GENERATION_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_GENERATION_SETTINGS;
}

export function saveGenerationSettings(settings: GenerationSettings, uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_generation_v1', uid), JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export interface VoiceSettings {
  autoSpeak: boolean;
  pitchOffset: number;
  rate: number;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  autoSpeak: false,
  pitchOffset: 0,
  rate: 1.0,
};

export function loadVoiceSettings(uid?: string): VoiceSettings {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_voice_v1', uid));
    if (raw) {
      return { ...DEFAULT_VOICE_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_VOICE_SETTINGS;
}

export function saveVoiceSettings(settings: VoiceSettings, uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_voice_v1', uid), JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadBlockedCreators(uid?: string): string[] {
  try {
    const raw = localStorage.getItem(scopeKey('emberchat_blocked_creators_v1', uid));
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveBlockedCreators(creators: string[], uid?: string) {
  try {
    localStorage.setItem(scopeKey('emberchat_blocked_creators_v1', uid), JSON.stringify(creators));
  } catch {
    // ignore
  }
}

