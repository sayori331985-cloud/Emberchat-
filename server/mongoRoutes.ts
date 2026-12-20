import crypto from 'node:crypto';
import type express from 'express';
import {
  getMongoCollections,
  getMongoStatus,
  sanitizeMongoError,
} from './mongodb';
import {
  hashPassword,
  issueSessionToken,
  verifyPassword,
  verifyRequestUser,
} from './authSession';

export interface ServerPlanSpec {
  id: string;
  name: string;
  inrPaise: number;
  priceCents: number;
  tokens: number;
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function registerMongoRoutes(
  app: express.Application,
  serverPlans: Record<string, ServerPlanSpec>
) {
  // Register with email, username, and password -> saved in MongoDB
  app.post('/api/auth/register', async (req, res) => {
    const email = clampStr(req.body?.email, 120);
    const username = clampStr(req.body?.username, 32);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    // TEMP DEBUG LOGGING — remove after authentication testing
    if (process.env.NODE_ENV !== 'production') {
      console.log('[AUTH DEBUG][register] incoming request body fields:', {
        keys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : [],
        email: email || '(empty)',
        username: username || '(empty)',
        password: password ? '[REDACTED]' : '(empty)',
        passwordLength: password.length,
      });
    }
    // END TEMP DEBUG LOGGING

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!username || !/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
      res.status(400).json({
        error: 'Username must be 3–32 characters using letters, numbers, _, ., or -.',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (!mongo) {
      const status = await getMongoStatus();
      res.status(503).json({
        error:
          status.error ||
          'MongoDB is not connected yet. Add MONGODB_URI in Settings > Secrets to save accounts.',
      });
      return;
    }

    const emailLower = email.toLowerCase();
    const usernameLower = username.toLowerCase();

    try {
      const existing = await mongo.users.findOne({
        $or: [{ emailLower }, { usernameLower }],
      });
      if (existing) {
        res.status(409).json({
          error:
            existing.emailLower === emailLower
              ? 'An account with this email already exists.'
              : 'That username is already taken.',
        });
        return;
      }

      const now = new Date();
      const userId = makeId('usr');
      const passwordHash = hashPassword(password);

      await mongo.users.insertOne({
        id: userId,
        email,
        emailLower,
        username,
        usernameLower,
        passwordHash,
        authProvider: 'password',
        personaName: username,
        personaBio: 'An observant newcomer curious about every story and secret.',
        favoriteBotIds: [],
        loginCount: 1,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      });

      await mongo.wallets.updateOne(
        { ownerId: userId },
        {
          $setOnInsert: {
            ownerId: userId,
            tokenBalance: 0,
            activePlanId: 'free',
            totalRechargedCents: 0,
            totalTokensPurchased: 0,
            totalTokensUsed: 0,
            updatedAtMs: Date.now(),
          },
        },
        { upsert: true }
      );

      const token = issueSessionToken({
        uid: userId,
        email,
        username,
      });

      res.status(201).json({
        token,
        user: {
          uid: userId,
          email,
          username,
          displayName: username,
          provider: 'mongodb' as const,
        },
      });
    } catch (err) {
      if (
        err &&
        typeof err === 'object' &&
        'code' in err &&
        (err as { code?: unknown }).code === 11000
      ) {
        res.status(409).json({ error: 'An account with this email or username already exists.' });
        return;
      }
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Log in with email OR username + password -> verified & tracked in MongoDB
  app.post('/api/auth/login', async (req, res) => {
    const rawIdentifier =
      clampStr(req.body?.identifier, 120) ||
      clampStr(req.body?.email, 120) ||
      clampStr(req.body?.username, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    // TEMP DEBUG LOGGING — remove after authentication testing
    if (process.env.NODE_ENV !== 'production') {
      console.log('[AUTH DEBUG][login] incoming request body fields:', {
        keys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : [],
        identifier: rawIdentifier || '(empty)',
        password: password ? '[REDACTED]' : '(empty)',
        passwordLength: password.length,
      });
    }
    // END TEMP DEBUG LOGGING

    if (!rawIdentifier || !password) {
      res.status(400).json({ error: 'Email or username and password are required.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (!mongo) {
      const status = await getMongoStatus();
      res.status(503).json({
        error:
          status.error ||
          'MongoDB is not connected yet. Add MONGODB_URI in Settings > Secrets to log in.',
      });
      return;
    }

    const identifierLower = rawIdentifier.toLowerCase();

    try {
      const account = await mongo.users.findOne({
        $or: [{ emailLower: identifierLower }, { usernameLower: identifierLower }],
      });

      if (!account) {
        res.status(401).json({ error: 'Invalid email/username or password.' });
        return;
      }

      if (!account.passwordHash) {
        res.status(401).json({
          error: 'This account does not have a password configured. Please create a new account.',
        });
        return;
      }

      if (!verifyPassword(password, account.passwordHash)) {
        res.status(401).json({ error: 'Invalid email/username or password.' });
        return;
      }

      const now = new Date();
      await Promise.all([
        mongo.users.updateOne(
          { id: account.id },
          {
            $set: {
              lastLoginAt: now,
              updatedAt: now,
            },
            $inc: { loginCount: 1 },
          }
        ),
        mongo.wallets.updateOne(
          { ownerId: account.id },
          {
            $setOnInsert: {
              ownerId: account.id,
              tokenBalance: 0,
              activePlanId: 'free',
              totalRechargedCents: 0,
              totalTokensPurchased: 0,
              totalTokensUsed: 0,
              updatedAtMs: Date.now(),
            },
          },
          { upsert: true }
        ),
      ]);

      const token = issueSessionToken({
        uid: account.id,
        email: account.email,
        username: account.username,
      });

      res.json({
        token,
        user: {
          uid: account.id,
          email: account.email,
          username: account.username,
          displayName: account.username,
          provider: 'mongodb' as const,
        },
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Bootstrap all user data from MongoDB for authenticated users
  app.get('/api/mongo/bootstrap', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    try {
      const [account, publicBots, ownBots, sessions, wallet, walletTxs] = await Promise.all([
        mongo.users.findOne({ id: actor.uid }, { projection: { _id: 0, passwordHash: 0 } }),
        mongo.bots
          .find({ isPublic: true }, { projection: { _id: 0 } })
          .sort({ updatedAt: -1 })
          .limit(50)
          .toArray(),
        mongo.bots
          .find({ creatorId: actor.uid }, { projection: { _id: 0 } })
          .sort({ updatedAt: -1 })
          .limit(50)
          .toArray(),
        mongo.sessions
          .find({ ownerId: actor.uid }, { projection: { _id: 0 } })
          .sort({ updatedAtMs: -1 })
          .limit(50)
          .toArray(),
        mongo.wallets.findOne({ ownerId: actor.uid }, { projection: { _id: 0 } }),
        mongo.walletTransactions
          .find({ ownerId: actor.uid }, { projection: { _id: 0 } })
          .sort({ createdAtMs: -1 })
          .limit(30)
          .toArray(),
      ]);

      const botMap = new Map<string, (typeof publicBots)[number]>();
      for (const b of [...ownBots, ...publicBots]) {
        botMap.set(b.id, b);
      }

      res.json({
        persona: {
          name: account?.personaName || actor.username || 'Traveler',
          bio:
            account?.personaBio ||
            'An observant newcomer curious about every story and secret.',
        },
        favoriteBotIds: Array.isArray(account?.favoriteBotIds) ? account.favoriteBotIds : [],
        bots: Array.from(botMap.values()),
        sessions,
        wallet: wallet ?? {
          ownerId: actor.uid,
          tokenBalance: 0,
          activePlanId: 'free',
          totalRechargedCents: 0,
          totalTokensPurchased: 0,
          totalTokensUsed: 0,
          updatedAtMs: Date.now(),
        },
        transactions: walletTxs,
      });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Update persona & favorite bot IDs in MongoDB
  app.put('/api/mongo/profile', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const personaName = clampStr(req.body?.persona?.name, 60) || 'Traveler';
    const personaBio = clampStr(req.body?.persona?.bio, 1000);
    const favoriteBotIds = Array.isArray(req.body?.favoriteBotIds)
      ? req.body.favoriteBotIds
          .filter((id: unknown): id is string => typeof id === 'string' && id.length <= 128)
          .slice(0, 100)
      : [];

    try {
      await mongo.users.updateOne(
        { id: actor.uid },
        {
          $set: {
            personaName,
            personaBio,
            favoriteBotIds,
            updatedAt: new Date(),
          },
        }
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Save/update custom bot in MongoDB
  app.post('/api/mongo/bots', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const rawId = clampStr(req.body?.id, 64);
    const botId = rawId && /^[a-zA-Z0-9_-]+$/.test(rawId) ? rawId : makeId('bot');
    const existing = await mongo.bots.findOne({ id: botId });
    if (existing && existing.creatorId !== actor.uid) {
      res.status(403).json({ error: 'Only the creator can update this character.' });
      return;
    }

    const tags = Array.isArray(req.body?.tags)
      ? req.body.tags
          .filter((t: unknown): t is string => typeof t === 'string')
          .map((t: string) => clampStr(t, 32))
          .filter(Boolean)
          .slice(0, 12)
      : [];

    const now = new Date();
    const record = {
      id: botId,
      creatorId: actor.uid,
      creatorName: actor.username || clampStr(req.body?.creatorName, 60) || 'Creator',
      name: clampStr(req.body?.name, 60) || 'Untitled Character',
      tagline: clampStr(req.body?.tagline, 180) || 'An intriguing new persona.',
      category: clampStr(req.body?.category, 40) || 'Fantasy',
      tags,
      greeting: clampStr(req.body?.greeting, 1500) || 'Hello there.',
      systemPrompt: clampStr(req.body?.systemPrompt, 3000) || 'Stay in character.',
      scenario: clampStr(req.body?.scenario, 1500),
      exampleDialogue: clampStr(req.body?.exampleDialogue, 1500),
      avatarUrl: clampStr(req.body?.avatarUrl, 512) || undefined,
      themePalette: clampStr(req.body?.themePalette, 24) || 'violet',
      motif: clampStr(req.body?.motif, 24) || 'flame',
      pov: clampStr(req.body?.pov, 32) || 'Any POV',
      isMature: Boolean(req.body?.isMature),
      isPublic: Boolean(req.body?.isPublic),
      chatCount: existing?.chatCount ?? 0,
      createdAtMs: existing?.createdAtMs ?? Date.now(),
      updatedAt: now,
    };

    try {
      await mongo.bots.updateOne({ id: botId }, { $set: record }, { upsert: true });
      res.json({ bot: { ...record, isBuiltIn: false } });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.delete('/api/mongo/bots/:botId', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const botId = clampStr(req.params.botId, 64);
    try {
      await mongo.bots.deleteOne({ id: botId, creatorId: actor.uid });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.post('/api/mongo/bots/:botId/chat', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const botId = clampStr(req.params.botId, 64);
    try {
      await mongo.bots.updateOne({ id: botId, isPublic: true }, { $inc: { chatCount: 1 } });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Create chat session & opening greeting in MongoDB
  app.post('/api/mongo/chats', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const botId = clampStr(req.body?.botId, 128);
    const botName = clampStr(req.body?.botName, 80);
    const botCategory = clampStr(req.body?.botCategory, 40) || 'Fantasy';
    const greeting = clampStr(req.body?.greeting, 8000) || `Hello! I am ${botName || 'here'}.`;
    if (!botId || !botName) {
      res.status(400).json({ error: 'Valid bot details are required.' });
      return;
    }

    const now = Date.now();
    const chatId = makeId('chat');
    const msgId = makeId('msg');
    const preview = clampStr(greeting.replace(/\*/g, ''), 240);

    const session = {
      id: chatId,
      ownerId: actor.uid,
      botId,
      botName,
      botCategory,
      lastMessagePreview: preview,
      memoryNote: '',
      messageCount: 1,
      createdAtMs: now,
      updatedAtMs: now,
    };

    const initialMessage = {
      id: msgId,
      sessionId: chatId,
      ownerId: actor.uid,
      role: 'model' as const,
      content: greeting,
      createdAtMs: now,
    };

    try {
      await Promise.all([
        mongo.sessions.insertOne(session),
        mongo.messages.insertOne(initialMessage),
      ]);
      res.status(201).json({ session, initialMessage });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.get('/api/mongo/chats/:chatId/messages', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    try {
      const session = await mongo.sessions.findOne({ id: chatId, ownerId: actor.uid });
      if (!session) {
        res.status(404).json({ error: 'Chat session not found.' });
        return;
      }
      const messages = await mongo.messages
        .find({ sessionId: chatId, ownerId: actor.uid }, { projection: { _id: 0 } })
        .sort({ createdAtMs: 1 })
        .limit(150)
        .toArray();
      res.json({ messages });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.post('/api/mongo/chats/:chatId/messages', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    const role = req.body?.role === 'user' ? 'user' : 'model';
    const content = clampStr(req.body?.content, 8000);
    if (!content) {
      res.status(400).json({ error: 'Message content is required.' });
      return;
    }

    try {
      const session = await mongo.sessions.findOne({ id: chatId, ownerId: actor.uid });
      if (!session) {
        res.status(404).json({ error: 'Chat session not found.' });
        return;
      }
      const now = Date.now();
      const msg = {
        id: makeId('msg'),
        sessionId: chatId,
        ownerId: actor.uid,
        role: role as 'user' | 'model',
        content,
        createdAtMs: now,
      };
      await Promise.all([
        mongo.messages.insertOne(msg),
        mongo.sessions.updateOne(
          { id: chatId, ownerId: actor.uid },
          {
            $set: {
              lastMessagePreview: clampStr(content.replace(/\*/g, ''), 240),
              updatedAtMs: now,
            },
            $inc: { messageCount: 1 },
          }
        ),
      ]);
      res.status(201).json({ message: msg });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.patch('/api/mongo/chats/:chatId/messages/:msgId', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    const msgId = clampStr(req.params.msgId, 64);
    const content = clampStr(req.body?.content, 8000);
    if (!content) {
      res.status(400).json({ error: 'Message content is required.' });
      return;
    }

    try {
      await mongo.messages.updateOne(
        { id: msgId, sessionId: chatId, ownerId: actor.uid },
        { $set: { content } }
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.delete('/api/mongo/chats/:chatId/messages/:msgId', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    const msgId = clampStr(req.params.msgId, 64);
    try {
      await mongo.messages.deleteOne({ id: msgId, sessionId: chatId, ownerId: actor.uid });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.patch('/api/mongo/chats/:chatId/memory', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    const memoryNote = clampStr(req.body?.memoryNote, 1000);
    try {
      await mongo.sessions.updateOne(
        { id: chatId, ownerId: actor.uid },
        { $set: { memoryNote, updatedAtMs: Date.now() } }
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.delete('/api/mongo/chats/:chatId', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const chatId = clampStr(req.params.chatId, 64);
    try {
      await Promise.all([
        mongo.messages.deleteMany({ sessionId: chatId, ownerId: actor.uid }),
        mongo.sessions.deleteOne({ id: chatId, ownerId: actor.uid }),
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  // Wallet recharge & atomic token deduction in MongoDB
  app.post('/api/mongo/wallet/recharge', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const planId = clampStr(req.body?.planId, 32);
    const plan = serverPlans[planId];
    if (!plan) {
      res.status(400).json({ error: 'Invalid token plan.' });
      return;
    }

    const note = clampStr(req.body?.paymentNote, 60);
    const now = Date.now();
    try {
      const updated = await mongo.wallets.findOneAndUpdate(
        { ownerId: actor.uid },
        {
          $inc: {
            tokenBalance: plan.tokens,
            totalRechargedCents: plan.priceCents,
            totalTokensPurchased: plan.tokens,
          },
          $set: {
            activePlanId: plan.id as 'starter' | 'plus' | 'pro' | 'ultra',
            updatedAtMs: now,
          },
          $setOnInsert: {
            ownerId: actor.uid,
            totalTokensUsed: 0,
          },
        },
        { upsert: true, returnDocument: 'after', projection: { _id: 0 } }
      );

      const tx = {
        id: makeId('tx'),
        ownerId: actor.uid,
        kind: 'recharge' as const,
        planId: plan.id,
        modelId: '',
        amountCents: plan.priceCents,
        tokensDelta: plan.tokens,
        description: clampStr(
          `Recharged ${plan.name} (+${plan.tokens} tokens)${note ? ` (${note})` : ''}`,
          160
        ),
        createdAtMs: now,
      };
      await mongo.walletTransactions.insertOne(tx);

      res.json({ wallet: updated, transaction: tx });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.post('/api/mongo/wallet/deduct', async (req, res) => {
    const actor = await verifyRequestUser(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const modelId = clampStr(req.body?.modelId, 64);
    const modelName = clampStr(req.body?.modelName, 80) || modelId;
    const tokenCost = Math.max(0, Math.min(100, Math.floor(Number(req.body?.tokenCost) || 0)));

    try {
      if (tokenCost <= 0) {
        const current = await mongo.wallets.findOne(
          { ownerId: actor.uid },
          { projection: { _id: 0 } }
        );
        res.json({
          ok: true,
          wallet: current ?? {
            ownerId: actor.uid,
            tokenBalance: 0,
            activePlanId: 'free',
            totalRechargedCents: 0,
            totalTokensPurchased: 0,
            totalTokensUsed: 0,
            updatedAtMs: Date.now(),
          },
        });
        return;
      }

      const now = Date.now();
      const updated = await mongo.wallets.findOneAndUpdate(
        { ownerId: actor.uid, tokenBalance: { $gte: tokenCost } },
        {
          $inc: {
            tokenBalance: -tokenCost,
            totalTokensUsed: tokenCost,
          },
          $set: { updatedAtMs: now },
        },
        { returnDocument: 'after', projection: { _id: 0 } }
      );

      if (!updated) {
        const current = await mongo.wallets.findOne(
          { ownerId: actor.uid },
          { projection: { _id: 0 } }
        );
        res.json({
          ok: false,
          wallet: current ?? {
            ownerId: actor.uid,
            tokenBalance: 0,
            activePlanId: 'free',
            totalRechargedCents: 0,
            totalTokensPurchased: 0,
            totalTokensUsed: 0,
            updatedAtMs: now,
          },
        });
        return;
      }

      if (updated.tokenBalance === 0 && updated.activePlanId !== 'free') {
        await mongo.wallets.updateOne(
          { ownerId: actor.uid },
          { $set: { activePlanId: 'free' } }
        );
        updated.activePlanId = 'free';
      }

      const tx = {
        id: makeId('tx'),
        ownerId: actor.uid,
        kind: 'usage' as const,
        planId: '',
        modelId,
        amountCents: 0,
        tokensDelta: -tokenCost,
        description: clampStr(`${modelName} reply (-${tokenCost} tokens)`, 160),
        createdAtMs: now,
      };
      await mongo.walletTransactions.insertOne(tx);

      res.json({ ok: true, wallet: updated, transaction: tx });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });
}
