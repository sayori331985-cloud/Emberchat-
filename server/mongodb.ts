import { Collection, Db, MongoClient } from 'mongodb';

export interface MongoUserAccount {
  id: string;
  email: string;
  emailLower: string;
  username: string;
  usernameLower: string;
  passwordHash?: string;
  authProvider: 'password' | 'google';
  personaName: string;
  personaBio: string;
  favoriteBotIds: string[];
  loginCount: number;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date;
}

export interface MongoChatSession {
  id: string;
  ownerId: string;
  botId: string;
  botName: string;
  botCategory: string;
  lastMessagePreview: string;
  memoryNote: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MongoChatMessage {
  id: string;
  sessionId: string;
  ownerId: string;
  role: 'user' | 'model';
  content: string;
  createdAtMs: number;
}

export interface MongoWalletRecord {
  ownerId: string;
  tokenBalance: number;
  activePlanId: 'free' | 'starter' | 'plus' | 'pro' | 'ultra';
  totalRechargedCents: number;
  totalTokensPurchased: number;
  totalTokensUsed: number;
  updatedAtMs: number;
}

export interface MongoWalletTransaction {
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

export interface MongoPaymentOrder {
  orderId: string;
  gateway: 'razorpay' | 'paytm';
  userId: string;
  planId: string;
  planName: string;
  amountPaise: number;
  tokens: number;
  status: 'created' | 'verified';
  paymentId?: string;
  createdAt: Date;
  verifiedAt?: Date;
}

export interface MongoPaymentTransaction {
  txId: string;
  orderId: string;
  gateway: 'razorpay' | 'paytm';
  userId: string;
  planId: string;
  planName: string;
  amountPaise: number;
  tokens: number;
  createdAt: Date;
}

export interface MongoBotRecord {
  id: string;
  creatorId: string;
  creatorName: string;
  name: string;
  tagline: string;
  category: string;
  tags: string[];
  greeting: string;
  systemPrompt: string;
  scenario: string;
  exampleDialogue: string;
  avatarUrl?: string;
  themePalette: string;
  motif: string;
  pov: string;
  isMature: boolean;
  isPublic: boolean;
  chatCount: number;
  createdAtMs?: number;
  updatedAt: Date;
}

export interface MongoStatus {
  configured: boolean;
  connected: boolean;
  database: string;
  error?: string;
}

const DEFAULT_DB_NAME = 'emberchat';

let cachedClient: MongoClient | null = null;
let connectPromise: Promise<Db | null> | null = null;
let indexesEnsured = false;
let lastError: string | undefined;
let lastLoggedError: string | undefined;

export function sanitizeMongoError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'MongoDB connection failed');
  const redacted = raw.replace(/mongodb(?:\+srv)?:\/\/[^\s@]+@/gi, 'mongodb+srv://***:***@');
  if (/tlsv1 alert internal error|SSL alert number 80/i.test(redacted)) {
    return 'MongoDB Atlas blocked this server IP (TLS Alert 80). In MongoDB Atlas, open Security > Network Access and add 0.0.0.0/0 (Allow Access from Anywhere).';
  }
  if (/bad auth|authentication failed/i.test(redacted)) {
    return 'MongoDB authentication failed. Verify the database username and URL-encoded password in MONGODB_URI (Settings > Secrets).';
  }
  if (/querySrv|ENOTFOUND/i.test(redacted)) {
    return 'MongoDB cluster host could not be resolved. Check MONGODB_URI in Settings > Secrets.';
  }
  return redacted;
}

function getConfiguredUri(): string {
  const raw = (process.env.MONGODB_URI || '').trim();
  if (!raw) return '';
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function getDatabaseName(): string {
  const explicit = (process.env.MONGODB_DB_NAME || '').trim();
  if (explicit && /^[a-zA-Z0-9_-]{1,64}$/.test(explicit)) {
    return explicit;
  }
  return DEFAULT_DB_NAME;
}

function validateMongoUri(uri: string): string | null {
  if (!uri) return 'MONGODB_URI is not configured in Settings > Secrets.';
  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    return 'MONGODB_URI must start with mongodb:// or mongodb+srv://.';
  }
  if (/\/\/[^/@]+:<[^>]+>@/.test(uri)) {
    return 'Remove angle brackets (< >) around the database password in MONGODB_URI (or URL-encode special characters).';
  }
  return null;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (indexesEnsured) return;
  try {
    await Promise.all([
      db.collection('users').createIndex({ id: 1 }, { unique: true }),
      db.collection('users').createIndex({ emailLower: 1 }, { unique: true }),
      db.collection('users').createIndex({ usernameLower: 1 }, { unique: true }),
      db.collection('payment_orders').createIndex({ orderId: 1 }, { unique: true }),
      db.collection('payment_orders').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('payment_transactions').createIndex({ txId: 1 }, { unique: true }),
      db.collection('payment_transactions').createIndex({ userId: 1, createdAt: -1 }),
      db.collection('bots').createIndex({ id: 1 }, { unique: true }),
      db.collection('bots').createIndex({ isPublic: 1, updatedAt: -1 }),
      db.collection('bots').createIndex({ creatorId: 1, updatedAt: -1 }),
      db.collection('chat_sessions').createIndex({ id: 1 }, { unique: true }),
      db.collection('chat_sessions').createIndex({ ownerId: 1, updatedAtMs: -1 }),
      db.collection('chat_messages').createIndex({ sessionId: 1, createdAtMs: 1 }),
      db.collection('wallets').createIndex({ ownerId: 1 }, { unique: true }),
      db.collection('wallet_transactions').createIndex({ ownerId: 1, createdAtMs: -1 }),
    ]);
    indexesEnsured = true;
  } catch (err) {
    console.warn('MongoDB index initialization warning:', sanitizeMongoError(err));
  }
}

export async function connectMongo(): Promise<Db | null> {
  const uri = getConfiguredUri();
  const validationError = validateMongoUri(uri);
  if (validationError) {
    lastError = validationError;
    return null;
  }

  const dbName = getDatabaseName();

  if (cachedClient) {
    try {
      const db = cachedClient.db(dbName);
      await db.admin().command({ ping: 1 });
      lastError = undefined;
      await ensureIndexes(db);
      return db;
    } catch {
      cachedClient = null;
      connectPromise = null;
      indexesEnsured = false;
    }
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    try {
      await client.connect();
      const db = client.db(dbName);
      await db.admin().command({ ping: 1 });
      cachedClient = client;
      lastError = undefined;
      lastLoggedError = undefined;
      await ensureIndexes(db);
      console.log(`MongoDB connected to database "${dbName}"`);
      return db;
    } catch (err) {
      lastError = sanitizeMongoError(err);
      if (lastLoggedError !== lastError) {
        lastLoggedError = lastError;
        console.log('MongoDB connection status:', lastError);
      }
      try {
        await client.close();
      } catch {
        // ignore close failure
      }
      return null;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

export async function getMongoDb(): Promise<Db | null> {
  return connectMongo();
}

export async function getMongoCollections(): Promise<{
  users: Collection<MongoUserAccount>;
  orders: Collection<MongoPaymentOrder>;
  transactions: Collection<MongoPaymentTransaction>;
  bots: Collection<MongoBotRecord>;
  sessions: Collection<MongoChatSession>;
  messages: Collection<MongoChatMessage>;
  wallets: Collection<MongoWalletRecord>;
  walletTransactions: Collection<MongoWalletTransaction>;
} | null> {
  const db = await getMongoDb();
  if (!db) return null;
  return {
    users: db.collection<MongoUserAccount>('users'),
    orders: db.collection<MongoPaymentOrder>('payment_orders'),
    transactions: db.collection<MongoPaymentTransaction>('payment_transactions'),
    bots: db.collection<MongoBotRecord>('bots'),
    sessions: db.collection<MongoChatSession>('chat_sessions'),
    messages: db.collection<MongoChatMessage>('chat_messages'),
    wallets: db.collection<MongoWalletRecord>('wallets'),
    walletTransactions: db.collection<MongoWalletTransaction>('wallet_transactions'),
  };
}

export async function getMongoStatus(): Promise<MongoStatus> {
  const uri = getConfiguredUri();
  const dbName = getDatabaseName();
  if (!uri) {
    return {
      configured: false,
      connected: false,
      database: dbName,
    };
  }

  const db = await connectMongo();
  if (!db) {
    return {
      configured: true,
      connected: false,
      database: dbName,
      error: lastError || 'Unable to connect to MongoDB.',
    };
  }

  return {
    configured: true,
    connected: true,
    database: dbName,
  };
}

export async function closeMongo(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close().catch(() => undefined);
    cachedClient = null;
    connectPromise = null;
    indexesEnsured = false;
  }
}
