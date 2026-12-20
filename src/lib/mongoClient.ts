import {
  AppUser,
  CharacterBot,
  ChatMessage,
  ChatSession,
  UserPersona,
  UserWallet,
  WalletTransaction,
} from '../types';

// Hold MongoDB session bearer token strictly in JS memory (never in localStorage or sessionStorage)
let inMemoryMongoToken: string | null = null;

export function setMongoToken(token: string | null) {
  inMemoryMongoToken = token;
}

export function getMongoToken(): string | null {
  return inMemoryMongoToken;
}

export function clearMongoToken() {
  inMemoryMongoToken = null;
}

function getMongoAuthHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(inMemoryMongoToken ? { Authorization: `Bearer ${inMemoryMongoToken}` } : {}),
  };
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

interface MongoAuthResponse {
  token: string;
  user: {
    uid: string;
    email: string;
    username: string;
    displayName: string;
    provider: 'mongodb';
  };
}

export async function registerWithMongo(input: {
  email: string;
  username: string;
  password: string;
}): Promise<AppUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim(),
      username: input.username.trim(),
      password: input.password,
    }),
  });
  const data = await parseJsonResponse<MongoAuthResponse>(res);
  setMongoToken(data.token);
  return {
    uid: data.user.uid,
    email: data.user.email,
    username: data.user.username,
    displayName: data.user.displayName || data.user.username,
    provider: 'mongodb',
  };
}

export async function loginWithMongo(input: {
  identifier: string;
  password: string;
}): Promise<AppUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: input.identifier.trim(),
      password: input.password,
    }),
  });
  const data = await parseJsonResponse<MongoAuthResponse>(res);
  setMongoToken(data.token);
  return {
    uid: data.user.uid,
    email: data.user.email,
    username: data.user.username,
    displayName: data.user.displayName || data.user.username,
    provider: 'mongodb',
  };
}

export async function fetchPublicMongoBots(): Promise<CharacterBot[]> {
  try {
    const res = await fetch('/api/db/bots');
    if (!res.ok) return [];
    const data = (await res.json()) as { bots?: CharacterBot[] };
    if (!Array.isArray(data.bots)) return [];
    return data.bots.map((b) => ({ ...b, isBuiltIn: false }));
  } catch {
    return [];
  }
}

export async function incrementMongoBotChatCount(botId: string): Promise<void> {
  try {
    await fetch(`/api/mongo/bots/${encodeURIComponent(botId)}/chat`, {
      method: 'POST',
      headers: getMongoAuthHeaders(),
    });
  } catch {
    // Non-blocking chat metric update
  }
}

export interface MongoBootstrapPayload {
  persona: UserPersona;
  favoriteBotIds: string[];
  bots: CharacterBot[];
  sessions: ChatSession[];
  wallet: UserWallet;
  transactions: WalletTransaction[];
}

export async function bootstrapMongoAccount(): Promise<MongoBootstrapPayload> {
  const res = await fetch('/api/mongo/bootstrap', {
    method: 'GET',
    headers: getMongoAuthHeaders(),
  });
  return parseJsonResponse<MongoBootstrapPayload>(res);
}

export async function saveMongoProfile(
  persona: UserPersona,
  favoriteBotIds: string[]
): Promise<void> {
  const res = await fetch('/api/mongo/profile', {
    method: 'PUT',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({ persona, favoriteBotIds }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function saveMongoBot(
  draft: Omit<
    CharacterBot,
    'id' | 'isBuiltIn' | 'chatCount' | 'creatorId' | 'creatorName'
  > & { id?: string }
): Promise<CharacterBot> {
  const res = await fetch('/api/mongo/bots', {
    method: 'POST',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify(draft),
  });
  const data = await parseJsonResponse<{ bot: CharacterBot }>(res);
  return data.bot;
}

export async function deleteMongoBot(botId: string): Promise<void> {
  const res = await fetch(`/api/mongo/bots/${encodeURIComponent(botId)}`, {
    method: 'DELETE',
    headers: getMongoAuthHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function createMongoSession(
  bot: CharacterBot
): Promise<{ session: ChatSession; initialMessage: ChatMessage }> {
  const res = await fetch('/api/mongo/chats', {
    method: 'POST',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({
      botId: bot.id,
      botName: bot.name,
      botCategory: bot.category,
      greeting: bot.greeting,
    }),
  });
  return parseJsonResponse<{ session: ChatSession; initialMessage: ChatMessage }>(res);
}

export async function fetchMongoMessages(chatId: string): Promise<ChatMessage[]> {
  const res = await fetch(`/api/mongo/chats/${encodeURIComponent(chatId)}/messages`, {
    method: 'GET',
    headers: getMongoAuthHeaders(),
  });
  const data = await parseJsonResponse<{ messages: ChatMessage[] }>(res);
  return data.messages;
}

export async function addMongoMessage(
  chatId: string,
  role: 'user' | 'model',
  content: string
): Promise<ChatMessage> {
  const res = await fetch(`/api/mongo/chats/${encodeURIComponent(chatId)}/messages`, {
    method: 'POST',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({ role, content }),
  });
  const data = await parseJsonResponse<{ message: ChatMessage }>(res);
  return data.message;
}

export async function updateMongoMessage(
  chatId: string,
  msgId: string,
  content: string
): Promise<void> {
  const res = await fetch(
    `/api/mongo/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(msgId)}`,
    {
      method: 'PATCH',
      headers: getMongoAuthHeaders(),
      body: JSON.stringify({ content }),
    }
  );
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function deleteMongoMessage(chatId: string, msgId: string): Promise<void> {
  const res = await fetch(
    `/api/mongo/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(msgId)}`,
    {
      method: 'DELETE',
      headers: getMongoAuthHeaders(),
    }
  );
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function updateMongoMemory(chatId: string, memoryNote: string): Promise<void> {
  const res = await fetch(`/api/mongo/chats/${encodeURIComponent(chatId)}/memory`, {
    method: 'PATCH',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({ memoryNote }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function deleteMongoSession(chatId: string): Promise<void> {
  const res = await fetch(`/api/mongo/chats/${encodeURIComponent(chatId)}`, {
    method: 'DELETE',
    headers: getMongoAuthHeaders(),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function rechargeMongoWallet(
  planId: string,
  paymentNote?: string
): Promise<{ wallet: UserWallet; transaction: WalletTransaction }> {
  const res = await fetch('/api/mongo/wallet/recharge', {
    method: 'POST',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({ planId, paymentNote }),
  });
  return parseJsonResponse<{ wallet: UserWallet; transaction: WalletTransaction }>(res);
}

export async function deductMongoWalletTokens(
  modelId: string,
  modelName: string,
  tokenCost: number
): Promise<{ ok: boolean; wallet: UserWallet; transaction?: WalletTransaction }> {
  const res = await fetch('/api/mongo/wallet/deduct', {
    method: 'POST',
    headers: getMongoAuthHeaders(),
    body: JSON.stringify({ modelId, modelName, tokenCost }),
  });
  return parseJsonResponse<{
    ok: boolean;
    wallet: UserWallet;
    transaction?: WalletTransaction;
  }>(res);
}
