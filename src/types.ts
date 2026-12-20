export type BotCategory =
  | 'Fantasy'
  | 'Sci-Fi'
  | 'Mystery'
  | 'Drama'
  | 'Romance'
  | 'Slice of Life'
  | 'Mentors'
  | 'Comedy';

export type ThemePalette =
  | 'violet'
  | 'plum'
  | 'crimson'
  | 'amber'
  | 'emerald'
  | 'slate';

export type MotifType =
  | 'crown'
  | 'compass'
  | 'flame'
  | 'moon'
  | 'quill'
  | 'blade';

export type BotPov = 'Any POV' | 'Female POV' | 'Male POV';

export type ResponseStyle = 'concise' | 'balanced' | 'novel';

export interface CharacterBot {
  id: string;
  name: string;
  tagline: string;
  category: BotCategory;
  tags: string[];
  creatorName: string;
  creatorId?: string;
  greeting: string;
  systemPrompt: string;
  scenario: string;
  exampleDialogue: string;
  avatarUrl?: string;
  themePalette: ThemePalette;
  motif: MotifType;
  pov: BotPov;
  isMature: boolean;
  chatCount: number;
  isPublic: boolean;
  isBuiltIn: boolean;
  createdAtMs?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  speakerName?: string;
  speakerBotId?: string;
  createdAtMs: number;
}

export interface ChatSession {
  id: string;
  botId: string;
  botName: string;
  botCategory: string;
  lastMessagePreview: string;
  memoryNote: string;
  messageCount: number;
  updatedAtMs: number;
  createdAtMs: number;
}

export interface UserPersona {
  id?: string;
  name: string;
  bio: string;
}

export interface LorebookEntry {
  id: string;
  keyword: string;
  content: string;
}

export interface Lorebook {
  id: string;
  title: string;
  description: string;
  entries: LorebookEntry[];
  isBuiltIn: boolean;
  createdAtMs: number;
}

export interface Rulebook {
  id: string;
  title: string;
  description: string;
  rulesText: string;
  isBuiltIn: boolean;
  createdAtMs: number;
}

export interface GroupChatRoom {
  id: string;
  title: string;
  scenario: string;
  botIds: string[];
  messages: ChatMessage[];
  updatedAtMs: number;
  createdAtMs: number;
}

export interface UserWallet {
  ownerId: string;
  tokenBalance: number;
  activePlanId: 'free' | 'starter' | 'plus' | 'pro' | 'ultra';
  totalRechargedCents: number;
  totalTokensPurchased: number;
  totalTokensUsed: number;
  updatedAtMs: number;
}

export interface WalletTransaction {
  id: string;
  ownerId: string;
  kind: 'recharge' | 'usage';
  planId: string;
  modelId: string;
  amountCents: number;
  tokensDelta: number;
  description: string;
  createdAtMs: number;
}

export type AppView =
  | 'home'
  | 'chats'
  | 'lorebooks'
  | 'rulebooks'
  | 'plans'
  | 'create'
  | 'my-chatbots'
  | 'my-lorebooks'
  | 'my-rulebooks'
  | 'groups'
  | 'favorites'
  | 'recommendations'
  | 'persona'
  | 'leaderboard';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  username?: string;
  provider: 'mongodb';
}

