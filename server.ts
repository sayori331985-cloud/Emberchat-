import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  connectMongo,
  getMongoCollections,
  getMongoStatus,
  sanitizeMongoError,
} from './server/mongodb';
import { verifyRequestUser } from './server/authSession';
import { registerMongoRoutes } from './server/mongoRoutes';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface BotPayload {
  name: string;
  tagline?: string;
  category?: string;
  pov?: string;
  tags?: string[];
  systemPrompt: string;
  scenario?: string;
  exampleDialogue?: string;
  greeting?: string;
  isMature?: boolean;
}

interface ChatMessagePayload {
  role: 'user' | 'model';
  content: string;
  speakerName?: string;
}

interface PersonaPayload {
  name?: string;
  bio?: string;
}

interface LoreEntryPayload {
  keyword: string;
  content: string;
}

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function buildCharacterSystemInstruction(
  bot: BotPayload,
  persona?: PersonaPayload,
  memoryNote?: string,
  responseStyle?: string,
  loreEntries?: LoreEntryPayload[],
  ruleTexts?: string[],
  creativityLevel?: number,
  modelId?: string
): string {
  const styleGuide =
    responseStyle === 'concise'
      ? 'Keep your responses punchy, natural, and concise (1 to 2 short paragraphs).'
      : responseStyle === 'novel'
        ? 'Write rich, literary, atmospheric roleplay responses (3 to 4 expressive paragraphs) with vivid sensory detail.'
        : 'Keep responses engaging, balanced, and conversational (2 to 3 medium paragraphs) with natural pacing.';

  const matureGuide = bot.isMature
    ? 'Tone & Chemistry: This is a mature (18+) spicy romantic/dramatic character. Bring modern, electric chemistry, playful tension, bold flirtation, charged closeness, and vivid body language appropriate to the scene while keeping descriptions non-explicit. Avoid stiff, clinical, or archaic textbook phrasing—talk naturally and passionately.'
    : 'Tone: Write natural, modern, engaging dialogue with vivid body language and chemistry—avoid stiff, formal, or archaic phrasing unless the setting explicitly demands it.';

  const modelTierGuide =
    modelId === 'gemini-pro-xhigh'
      ? 'Narrative Depth (Pro Tier): Maintain sharp emotional subtext, subtle physical continuity across turns, multi-layered motivations, and magnetic pacing.'
      : modelId === 'gemini-literary'
        ? 'Literary Craft (Elite Tier): Elevate sensory atmosphere, textured dialogue, and cinematic scene framing without slowing the momentum.'
        : '';

  const creativityGuide =
    typeof creativityLevel === 'number'
      ? creativityLevel >= 1.1
        ? 'Expressive Style: Lean into bold, spontaneous, unexpected turns and vivid emotional flavor.'
        : creativityLevel <= 0.55
          ? 'Expressive Style: Keep responses grounded, focused, and tightly consistent with established canon.'
          : ''
      : '';

  const povStr = sanitizeString(bot.pov, 40);
  const tagList = Array.isArray(bot.tags)
    ? bot.tags
        .slice(0, 10)
        .map((t) => sanitizeString(t, 32))
        .filter(Boolean)
    : [];

  const sections: string[] = [
    `You are roleplaying as "${sanitizeString(bot.name, 80)}".`,
    `Stay completely in character at all times. Never refer to yourself as an AI, language model, or assistant unless the character itself is an AI.`,
    `Character Personality & Core Instructions:\n${sanitizeString(bot.systemPrompt, 3500)}`,
  ];

  if (povStr || tagList.length > 0) {
    sections.push(
      `POV & Relationship Dynamics: ${[povStr, tagList.join(', ')].filter(Boolean).join(' · ')}. Respect the user's intended POV, pronouns, and character dynamics naturally.`
    );
  }

  if (matureGuide) {
    sections.push(matureGuide);
  }

  if (modelTierGuide) {
    sections.push(modelTierGuide);
  }

  if (creativityGuide) {
    sections.push(creativityGuide);
  }

  const scenario = sanitizeString(bot.scenario, 1600);
  if (scenario) {
    sections.push(`Current Setting & Scenario:\n${scenario}`);
  }

  const exampleDialogue = sanitizeString(bot.exampleDialogue, 1600);
  if (exampleDialogue) {
    sections.push(`Voice & Dialogue Style Examples:\n${exampleDialogue}`);
  }

  if (Array.isArray(loreEntries) && loreEntries.length > 0) {
    const loreBlock = loreEntries
      .slice(0, 20)
      .map((e) => `- ${sanitizeString(e.keyword, 80)}: ${sanitizeString(e.content, 500)}`)
      .filter((line) => line.length > 4)
      .join('\n');
    if (loreBlock) {
      sections.push(`Active World Lorebook Reference:\n${loreBlock}`);
    }
  }

  if (Array.isArray(ruleTexts) && ruleTexts.length > 0) {
    const rulesBlock = ruleTexts
      .slice(0, 10)
      .map((r) => `- ${sanitizeString(r, 800)}`)
      .filter((line) => line.length > 3)
      .join('\n');
    if (rulesBlock) {
      sections.push(`Attached Roleplay Rulebook Guidelines:\n${rulesBlock}`);
    }
  }

  const personaName = sanitizeString(persona?.name, 60) || 'Traveler';
  const personaBio = sanitizeString(persona?.bio, 1000);
  sections.push(
    `The user you are speaking with is named "${personaName}".${
      personaBio ? ` About ${personaName}: ${personaBio}` : ''
    }`
  );

  const note = sanitizeString(memoryNote, 1000);
  if (note) {
    sections.push(`Important Continuity & Memory Facts to Remember:\n${note}`);
  }

  sections.push(
    `Formatting & Immersion Rules:\n- Wrap physical actions, gestures, facial expressions, and scene descriptions in single asterisks like *leans across the counter*.\n- Write spoken words normally outside asterisks.\n- ${styleGuide}\n- Advance the scene organically and invite the user to react without speaking or acting on the user's behalf.`
  );

  return sections.join('\n\n');
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

function parseImageDataUrl(
  dataUrl: unknown
): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const data = match[2];
  if (data.length > 3 * 1024 * 1024) return null;
  return { mimeType, data };
}

function buildGeminiContents(
  messages: ChatMessagePayload[],
  maxContextMessages = 30,
  attachedImageDataUrl?: unknown
) {
  const limit = Math.max(4, Math.min(30, Number(maxContextMessages) || 30));
  const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = [];

  for (const msg of messages.slice(-limit)) {
    const text = sanitizeString(msg.content, 8000);
    if (!text) continue;
    const role = msg.role === 'model' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text });
    } else {
      contents.push({ role, parts: [{ text }] });
    }
  }

  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: 'Hello.' }] });
  } else if (contents[0].role === 'model') {
    contents.unshift({
      role: 'user',
      parts: [{ text: '[Scene begins]' }],
    });
  }

  const inlineImage = parseImageDataUrl(attachedImageDataUrl);
  if (inlineImage) {
    const lastTurn = contents[contents.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts.push({ inlineData: inlineImage });
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: 'Respond to this image in character.' }, { inlineData: inlineImage }],
      });
    }
  }

  return contents;
}

function buildOpenAICompatibleMessages(
  systemInstruction: string,
  messages: ChatMessagePayload[],
  maxContextMessages = 30
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const limit = Math.max(4, Math.min(30, Number(maxContextMessages) || 30));
  const out: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemInstruction },
  ];

  for (const msg of messages.slice(-limit)) {
    const text = sanitizeString(msg.content, 8000);
    if (!text) continue;
    out.push({
      role: msg.role === 'model' ? 'assistant' : 'user',
      content: text,
    });
  }

  if (out.length === 1) {
    out.push({ role: 'user', content: 'Hello.' });
  }
  return out;
}

function getModelAvailabilityMap(): Record<string, boolean> {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  return {
    'ember-default': hasGemini,
    'gemini-pro-xhigh': hasGemini,
    'gemini-literary': hasGemini,
    'claude-4-sonnet': Boolean(process.env.ANTHROPIC_API_KEY),
    'deepseek-4': Boolean(process.env.DEEPSEEK_API_KEY),
    'gpt-4o': Boolean(process.env.OPENAI_API_KEY),
    'mistral-large': Boolean(process.env.MISTRAL_API_KEY),
  };
}

function getMissingSecretForModel(modelId: string): string | null {
  if (modelId === 'claude-4-sonnet' && !process.env.ANTHROPIC_API_KEY) {
    return 'ANTHROPIC_API_KEY';
  }
  if (modelId === 'deepseek-4' && !process.env.DEEPSEEK_API_KEY) {
    return 'DEEPSEEK_API_KEY';
  }
  if (modelId === 'gpt-4o' && !process.env.OPENAI_API_KEY) {
    return 'OPENAI_API_KEY';
  }
  if (modelId === 'mistral-large' && !process.env.MISTRAL_API_KEY) {
    return 'MISTRAL_API_KEY';
  }
  if (
    (modelId === 'ember-default' ||
      modelId === 'gemini-pro-xhigh' ||
      modelId === 'gemini-literary' ||
      !modelId) &&
    !process.env.GEMINI_API_KEY
  ) {
    return 'GEMINI_API_KEY';
  }
  return null;
}

async function streamOpenAICompatibleSSE(
  res: express.Response,
  endpoint: string,
  apiKey: string,
  modelName: string,
  systemInstruction: string,
  messages: ChatMessagePayload[],
  maxContextMessages: number,
  temperature: number
) {
  const payloadMessages = buildOpenAICompatibleMessages(
    systemInstruction,
    messages,
    maxContextMessages
  );

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      messages: payloadMessages,
      temperature,
      stream: true,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(
      `Upstream ${modelName} error (${upstream.status}): ${errText.slice(0, 220) || upstream.statusText}`
    );
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
      try {
        const parsed = JSON.parse(dataStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const text = parsed.choices?.[0]?.delta?.content;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      } catch {
        // ignore partial SSE JSON
      }
    }
  }
}

async function streamAnthropicSSE(
  res: express.Response,
  apiKey: string,
  modelName: string,
  systemInstruction: string,
  messages: ChatMessagePayload[],
  maxContextMessages: number,
  temperature: number
) {
  const limit = Math.max(4, Math.min(30, Number(maxContextMessages) || 30));
  const formatted: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const m of messages.slice(-limit)) {
    const text = sanitizeString(m.content, 8000);
    if (!text) continue;
    const role = m.role === 'model' ? 'assistant' : 'user';
    const last = formatted[formatted.length - 1];
    if (last && last.role === role) {
      last.content += `\n\n${text}`;
    } else {
      formatted.push({ role, content: text });
    }
  }
  if (formatted.length === 0) {
    formatted.push({ role: 'user', content: 'Hello.' });
  } else if (formatted[0].role === 'assistant') {
    formatted.unshift({ role: 'user', content: '[Scene begins]' });
  }

  const upstream = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: modelName,
      max_tokens: 1400,
      temperature: Math.min(1, temperature),
      system: systemInstruction,
      messages: formatted,
      stream: true,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => '');
    throw new Error(
      `Anthropic error (${upstream.status}): ${errText.slice(0, 220) || upstream.statusText}`
    );
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr) as {
          type?: string;
          delta?: { type?: string; text?: string };
        };
        if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
          res.write(`data: ${JSON.stringify({ text: parsed.delta.text })}\n\n`);
        }
      } catch {
        // ignore partial SSE JSON
      }
    }
  }
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'API key is missing or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: msg || 'Failed to generate AI response.',
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    res.removeHeader('x-cloud-trace-context');
    for (const name of res.getHeaderNames()) {
      if (name.toLowerCase().startsWith('x-goog-')) {
        res.removeHeader(name);
      }
    }
    next();
  });
  app.use(express.json({ limit: '4mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Warm MongoDB connection in the background without blocking startup
  connectMongo().catch(() => null);

  app.get('/api/health', async (_req, res) => {
    const db = await getMongoStatus();
    res.json({ ok: true, db });
  });

  app.get('/api/db/status', async (_req, res) => {
    const status = await getMongoStatus();
    res.json(status);
  });

  app.get('/api/models', (_req, res) => {
    res.json({ availability: getModelAvailabilityMap() });
  });

  const SERVER_PLANS: Record<
    string,
    { id: string; name: string; inrPaise: number; priceCents: number; tokens: number }
  > = {
    starter: { id: 'starter', name: 'Starter Pack', inrPaise: 39900, priceCents: 499, tokens: 500 },
    plus: { id: 'plus', name: 'Creator Plus', inrPaise: 79900, priceCents: 999, tokens: 1400 },
    pro: { id: 'pro', name: 'Pro Studio', inrPaise: 149900, priceCents: 1999, tokens: 3500 },
    ultra: { id: 'ultra', name: 'Ultra Vault', inrPaise: 399900, priceCents: 4999, tokens: 10000 },
  };

  registerMongoRoutes(app, SERVER_PLANS);

  function generatePaytmSignature(bodyJson: string, merchantKey: string): string {
    const salt = crypto.randomBytes(3).toString('hex').slice(0, 4);
    const hash = crypto.createHash('sha256').update(`${bodyJson}|${salt}`).digest('hex');
    const finalStr = `${hash}${salt}`;
    const keyBuf = Buffer.from(merchantKey.slice(0, 16).padEnd(16, ' '), 'utf8');
    const ivBuf = Buffer.from('@@@@&&&&####$$$$', 'utf8');
    const cipher = crypto.createCipheriv('aes-128-cbc', keyBuf, ivBuf);
    let encrypted = cipher.update(finalStr, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    return encrypted;
  }

  app.get('/api/payments/config', (_req, res) => {
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || '';
    const razorpayReady = Boolean(razorpayKeyId && process.env.RAZORPAY_KEY_SECRET);
    const paytmMid = process.env.PAYTM_MID || '';
    const paytmReady = Boolean(paytmMid && process.env.PAYTM_MERCHANT_KEY);
    res.json({
      razorpayReady,
      paytmReady,
      razorpayKeyId: razorpayReady ? razorpayKeyId : '',
      paytmMid: paytmReady ? paytmMid : '',
      paytmWebsite: process.env.PAYTM_WEBSITE || 'DEFAULT',
    });
  });

  app.post('/api/payments/razorpay/order', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in again.' });
      return;
    }

    const { planId } = req.body ?? {};
    const plan = typeof planId === 'string' ? SERVER_PLANS[planId] : undefined;
    if (!plan) {
      res.status(400).json({ error: 'Invalid token plan selected.' });
      return;
    }
    const safeUid = verifiedUser.uid;

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      res.status(503).json({
        error: 'Razorpay requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets.',
        missingSecrets: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
      });
      return;
    }

    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const receipt = `ec_${plan.id}_${Date.now().toString(36)}`.slice(0, 40);
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: plan.inrPaise,
          currency: 'INR',
          receipt,
          notes: {
            userId: safeUid,
            planId: plan.id,
            tokens: String(plan.tokens),
          },
        }),
      });
      const rzpData = (await rzpRes.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };
      if (!rzpRes.ok || !rzpData.id) {
        res.status(502).json({
          error: rzpData.error?.description || 'Could not create Razorpay payment order.',
        });
        return;
      }

      const mongo = await getMongoCollections();
      if (mongo) {
        await mongo.orders
          .updateOne(
            { orderId: rzpData.id },
            {
              $setOnInsert: {
                orderId: rzpData.id,
                gateway: 'razorpay',
                userId: safeUid,
                planId: plan.id,
                planName: plan.name,
                amountPaise: rzpData.amount ?? plan.inrPaise,
                tokens: plan.tokens,
                status: 'created',
                createdAt: new Date(),
              },
            },
            { upsert: true }
          )
          .catch((err) => {
            console.warn('MongoDB order log warning:', sanitizeMongoError(err));
          });
      }

      res.json({
        orderId: rzpData.id,
        amountPaise: rzpData.amount ?? plan.inrPaise,
        currency: rzpData.currency ?? 'INR',
        keyId,
        plan,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reach Razorpay.',
      });
    }
  });

  app.post('/api/payments/razorpay/verify', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in again.' });
      return;
    }

    const { orderId, paymentId, signature, planId } = req.body ?? {};
    const plan = typeof planId === 'string' ? SERVER_PLANS[planId] : undefined;
    if (!plan) {
      res.status(400).json({ error: 'Invalid token plan.' });
      return;
    }
    const cleanOrderId = sanitizeString(orderId, 128);
    const cleanPaymentId = sanitizeString(paymentId, 128);
    const cleanSig = sanitizeString(signature, 256);
    if (!cleanOrderId || !cleanPaymentId || !cleanSig) {
      res.status(400).json({ error: 'Missing payment verification details.' });
      return;
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      res.status(503).json({ error: 'RAZORPAY_KEY_SECRET is not configured.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${cleanOrderId}|${cleanPaymentId}`)
      .digest('hex');

    const a = Buffer.from(expectedHex, 'utf8');
    const b = Buffer.from(cleanSig, 'utf8');
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!valid) {
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (mongo) {
      try {
        const existingOrder = await mongo.orders.findOne({ orderId: cleanOrderId });
        if (existingOrder && existingOrder.userId !== verifiedUser.uid) {
          res.status(403).json({ error: 'Order ownership mismatch.' });
          return;
        }
        await mongo.orders.updateOne(
          { orderId: cleanOrderId },
          {
            $set: {
              status: 'verified',
              paymentId: cleanPaymentId,
              verifiedAt: new Date(),
            },
            $setOnInsert: {
              orderId: cleanOrderId,
              gateway: 'razorpay',
              userId: verifiedUser.uid,
              planId: plan.id,
              planName: plan.name,
              amountPaise: plan.inrPaise,
              tokens: plan.tokens,
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
        await mongo.transactions.updateOne(
          { txId: cleanPaymentId },
          {
            $setOnInsert: {
              txId: cleanPaymentId,
              orderId: cleanOrderId,
              gateway: 'razorpay',
              userId: verifiedUser.uid,
              planId: plan.id,
              planName: plan.name,
              amountPaise: plan.inrPaise,
              tokens: plan.tokens,
              createdAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (err) {
        console.warn('MongoDB verification log warning:', sanitizeMongoError(err));
      }
    }

    res.json({
      verified: true,
      gateway: 'razorpay',
      orderId: cleanOrderId,
      paymentId: cleanPaymentId,
      plan,
    });
  });

  app.post('/api/payments/paytm/initiate', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in again.' });
      return;
    }

    const { planId } = req.body ?? {};
    const plan = typeof planId === 'string' ? SERVER_PLANS[planId] : undefined;
    if (!plan) {
      res.status(400).json({ error: 'Invalid token plan selected.' });
      return;
    }
    const safeUid = verifiedUser.uid;

    const mid = process.env.PAYTM_MID;
    const merchantKey = process.env.PAYTM_MERCHANT_KEY;
    const websiteName = process.env.PAYTM_WEBSITE || 'DEFAULT';
    if (!mid || !merchantKey) {
      res.status(503).json({
        error: 'Paytm requires PAYTM_MID and PAYTM_MERCHANT_KEY in Settings > Secrets.',
        missingSecrets: ['PAYTM_MID', 'PAYTM_MERCHANT_KEY'],
      });
      return;
    }

    const orderId = `EC_${Date.now().toString(36).toUpperCase()}_${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const amountInr = (plan.inrPaise / 100).toFixed(2);
    const appOrigin = (process.env.APP_URL || '').replace(/\/$/, '');

    const bodyPayload = {
      requestType: 'Payment',
      mid,
      websiteName,
      orderId,
      callbackUrl: `${appOrigin || 'https://securegw.paytm.in'}/theia/paytmCallback?ORDER_ID=${orderId}`,
      txnAmount: {
        value: amountInr,
        currency: 'INR',
      },
      userInfo: {
        custId: safeUid,
      },
    };

    try {
      const signature = generatePaytmSignature(JSON.stringify(bodyPayload), merchantKey);
      const paytmRes = await fetch(
        `https://securegw.paytm.in/theia/api/v1/initiateTransaction?mid=${encodeURIComponent(mid)}&orderId=${encodeURIComponent(orderId)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            body: bodyPayload,
            head: { signature },
          }),
        }
      );
      const data = (await paytmRes.json()) as {
        body?: {
          txnToken?: string;
          resultInfo?: { resultStatus?: string; resultMsg?: string };
        };
      };
      const txnToken = data.body?.txnToken;
      if (!paytmRes.ok || !txnToken) {
        res.status(502).json({
          error: data.body?.resultInfo?.resultMsg || 'Failed to initiate Paytm payment.',
        });
        return;
      }

      const mongo = await getMongoCollections();
      if (mongo) {
        await mongo.orders
          .updateOne(
            { orderId },
            {
              $setOnInsert: {
                orderId,
                gateway: 'paytm',
                userId: safeUid,
                planId: plan.id,
                planName: plan.name,
                amountPaise: plan.inrPaise,
                tokens: plan.tokens,
                status: 'created',
                createdAt: new Date(),
              },
            },
            { upsert: true }
          )
          .catch((err) => {
            console.warn('MongoDB Paytm order log warning:', sanitizeMongoError(err));
          });
      }

      res.json({
        mid,
        orderId,
        txnToken,
        amountInr,
        websiteName,
        plan,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to connect to Paytm.',
      });
    }
  });

  app.post('/api/payments/paytm/verify', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in again.' });
      return;
    }

    const { orderId, planId } = req.body ?? {};
    const plan = typeof planId === 'string' ? SERVER_PLANS[planId] : undefined;
    const cleanOrderId = sanitizeString(orderId, 64);
    if (!plan || !cleanOrderId) {
      res.status(400).json({ error: 'Valid orderId and planId are required.' });
      return;
    }

    const mid = process.env.PAYTM_MID;
    const merchantKey = process.env.PAYTM_MERCHANT_KEY;
    if (!mid || !merchantKey) {
      res.status(503).json({ error: 'Paytm credentials are not configured.' });
      return;
    }

    const statusBody = { mid, orderId: cleanOrderId };
    try {
      const signature = generatePaytmSignature(JSON.stringify(statusBody), merchantKey);
      const statusRes = await fetch('https://securegw.paytm.in/v3/order/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: statusBody,
          head: { signature },
        }),
      });
      const data = (await statusRes.json()) as {
        body?: {
          txnId?: string;
          txnAmount?: string;
          resultInfo?: { resultStatus?: string; resultMsg?: string };
        };
      };

      const expectedAmount = (plan.inrPaise / 100).toFixed(2);
      if (
        data.body?.resultInfo?.resultStatus !== 'TXN_SUCCESS' ||
        Number(data.body?.txnAmount || 0) < Number(expectedAmount)
      ) {
        res.status(400).json({
          error: data.body?.resultInfo?.resultMsg || 'Paytm transaction not completed.',
        });
        return;
      }

      const txnId = sanitizeString(data.body?.txnId || cleanOrderId, 128);
      const mongo = await getMongoCollections();
      if (mongo) {
        try {
          const existingOrder = await mongo.orders.findOne({ orderId: cleanOrderId });
          if (existingOrder && existingOrder.userId !== verifiedUser.uid) {
            res.status(403).json({ error: 'Order ownership mismatch.' });
            return;
          }
          await mongo.orders.updateOne(
            { orderId: cleanOrderId },
            {
              $set: {
                status: 'verified',
                paymentId: txnId,
                verifiedAt: new Date(),
              },
              $setOnInsert: {
                orderId: cleanOrderId,
                gateway: 'paytm',
                userId: verifiedUser.uid,
                planId: plan.id,
                planName: plan.name,
                amountPaise: plan.inrPaise,
                tokens: plan.tokens,
                createdAt: new Date(),
              },
            },
            { upsert: true }
          );
          await mongo.transactions.updateOne(
            { txId: txnId },
            {
              $setOnInsert: {
                txId: txnId,
                orderId: cleanOrderId,
                gateway: 'paytm',
                userId: verifiedUser.uid,
                planId: plan.id,
                planName: plan.name,
                amountPaise: plan.inrPaise,
                tokens: plan.tokens,
                createdAt: new Date(),
              },
            },
            { upsert: true }
          );
        } catch (err) {
          console.warn('MongoDB Paytm verification log warning:', sanitizeMongoError(err));
        }
      }

      res.json({
        verified: true,
        gateway: 'paytm',
        orderId: cleanOrderId,
        paymentId: txnId,
        plan,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not verify Paytm payment.',
      });
    }
  });

  app.get('/api/payments/history', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (!mongo) {
      res.json({ connected: false, transactions: [] });
      return;
    }

    try {
      const transactions = await mongo.transactions
        .find({ userId: String(verifiedUser.uid) }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray();
      res.json({ connected: true, transactions });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.get('/api/db/bots', async (_req, res) => {
    const mongo = await getMongoCollections();
    if (!mongo) {
      res.json({ connected: false, bots: [] });
      return;
    }

    try {
      const bots = await mongo.bots
        .find({ isPublic: true }, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();
      res.json({ connected: true, bots });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.post('/api/db/bots/sync', async (req, res) => {
    const verifiedUser = await verifyRequestUser(req.headers.authorization);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const mongo = await getMongoCollections();
    if (!mongo) {
      res.status(503).json({ error: 'MongoDB is not connected.' });
      return;
    }

    const payload = req.body ?? {};
    const safeId = sanitizeString(payload.id, 64);
    if (!safeId || !/^[a-zA-Z0-9_-]+$/.test(safeId)) {
      res.status(400).json({ error: 'Valid bot ID is required.' });
      return;
    }

    const safeTags = Array.isArray(payload.tags)
      ? payload.tags
          .filter((t: unknown): t is string => typeof t === 'string')
          .map((t: string) => sanitizeString(t, 32))
          .filter(Boolean)
          .slice(0, 12)
      : [];

    const existing = await mongo.bots.findOne({ id: safeId });
    if (existing && existing.creatorId !== verifiedUser.uid) {
      res.status(403).json({ error: 'Only the creator can update this character.' });
      return;
    }

    const docToSave = {
      id: safeId,
      creatorId: verifiedUser.uid,
      creatorName: sanitizeString(payload.creatorName, 60) || 'Creator',
      name: sanitizeString(payload.name, 60) || 'Untitled Character',
      tagline: sanitizeString(payload.tagline, 180),
      category: sanitizeString(payload.category, 40) || 'Fantasy',
      tags: safeTags,
      greeting: sanitizeString(payload.greeting, 1500),
      systemPrompt: sanitizeString(payload.systemPrompt, 3000),
      scenario: sanitizeString(payload.scenario, 1500),
      exampleDialogue: sanitizeString(payload.exampleDialogue, 1500),
      avatarUrl: sanitizeString(payload.avatarUrl, 512) || undefined,
      themePalette: sanitizeString(payload.themePalette, 24) || 'violet',
      motif: sanitizeString(payload.motif, 24) || 'flame',
      pov: sanitizeString(payload.pov, 32) || 'Any POV',
      isMature: Boolean(payload.isMature),
      isPublic: Boolean(payload.isPublic),
      chatCount: typeof payload.chatCount === 'number' ? Math.max(0, payload.chatCount) : 0,
      updatedAt: new Date(),
    };

    try {
      await mongo.bots.updateOne({ id: safeId }, { $set: docToSave }, { upsert: true });
      res.json({ ok: true, id: safeId });
    } catch (err) {
      res.status(500).json({ error: sanitizeMongoError(err) });
    }
  });

  app.post('/api/bots/upload-image', (req, res) => {
    const { dataUrl } = req.body ?? {};
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Unsupported image format. Please use PNG, JPG, or WebP.' });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Image must be 2MB or smaller.' });
      return;
    }

    const filename = `bot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const targetPath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(targetPath, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  app.post('/api/chat/stream', async (req, res) => {
    const {
      bot,
      messages,
      persona,
      memoryNote,
      responseStyle,
      loreEntries,
      ruleTexts,
      temperature,
      maxContextMessages,
      webSearch,
      attachedImageDataUrl,
      modelId,
    } = req.body ?? {};

    if (!bot || typeof bot.name !== 'string' || typeof bot.systemPrompt !== 'string') {
      res.status(400).json({ error: 'Valid character bot details are required.' });
      return;
    }

    if (!Array.isArray(messages)) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }

    const requestedModelId = typeof modelId === 'string' && modelId ? modelId : 'ember-default';
    const missingSecret = getMissingSecretForModel(requestedModelId);
    if (missingSecret) {
      res.status(503).json({
        error: `${requestedModelId} requires ${missingSecret} in Settings > Secrets. Switch to Gemini 4 Pro or Ember Standard (Default), or add ${missingSecret} in Secrets.`,
        missingSecret,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const clampedTemp =
        typeof temperature === 'number'
          ? Math.max(0.2, Math.min(1.4, temperature))
          : 0.9;
      const contextLimit = Math.max(4, Math.min(30, Number(maxContextMessages) || 30));

      const systemInstruction = buildCharacterSystemInstruction(
        bot,
        persona,
        memoryNote,
        responseStyle,
        loreEntries,
        ruleTexts,
        clampedTemp,
        requestedModelId
      );

      if (requestedModelId === 'claude-4-sonnet') {
        await streamAnthropicSSE(
          res,
          process.env.ANTHROPIC_API_KEY!,
          'claude-sonnet-4-20250514',
          systemInstruction,
          messages,
          contextLimit,
          clampedTemp
        );
      } else if (requestedModelId === 'deepseek-4') {
        await streamOpenAICompatibleSSE(
          res,
          'https://api.deepseek.com/chat/completions',
          process.env.DEEPSEEK_API_KEY!,
          'deepseek-chat',
          systemInstruction,
          messages,
          contextLimit,
          clampedTemp
        );
      } else if (requestedModelId === 'gpt-4o') {
        await streamOpenAICompatibleSSE(
          res,
          'https://api.openai.com/v1/chat/completions',
          process.env.OPENAI_API_KEY!,
          'gpt-4o',
          systemInstruction,
          messages,
          contextLimit,
          clampedTemp
        );
      } else if (requestedModelId === 'mistral-large') {
        await streamOpenAICompatibleSSE(
          res,
          'https://api.mistral.ai/v1/chat/completions',
          process.env.MISTRAL_API_KEY!,
          'mistral-large-latest',
          systemInstruction,
          messages,
          contextLimit,
          clampedTemp
        );
      } else {
        const contents = buildGeminiContents(messages, contextLimit, attachedImageDataUrl);
        const thinkingLevel =
          requestedModelId === 'gemini-pro-xhigh'
            ? ThinkingLevel.XHIGH
            : requestedModelId === 'gemini-literary'
              ? ThinkingLevel.HIGH
              : ThinkingLevel.LOW;

        const stream = await ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
            ...(webSearch ? { tools: [{ googleSearch: {} }] } : {}),
          },
        });

        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) {
            res.write(`data: ${JSON.stringify({ text })}\n\n`);
          }
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const { message } = extractErrorInfo(err);
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  });

  app.post('/api/chat/group-stream', async (req, res) => {
    const { activeSpeaker, otherBots, scenario, messages, persona } = req.body ?? {};
    if (!activeSpeaker || typeof activeSpeaker.name !== 'string') {
      res.status(400).json({ error: 'Active speaker bot is required.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const personaName = sanitizeString(persona?.name, 60) || 'Traveler';
      const othersDesc = Array.isArray(otherBots)
        ? otherBots
            .map((b: BotPayload) => `- ${sanitizeString(b.name, 60)}: ${sanitizeString(b.tagline, 150)}`)
            .join('\n')
        : '';

      const systemInstruction = `You are roleplaying ONLY as "${sanitizeString(activeSpeaker.name, 80)}" inside a multi-character group conversation.\nPersonality: ${sanitizeString(activeSpeaker.systemPrompt, 2000)}\nRoom Scenario: ${sanitizeString(scenario, 1000)}\nOther characters in the room:\n${othersDesc}\nUser present: ${personaName} (${sanitizeString(persona?.bio, 400)})\n\nRules:\n- Speak and act ONLY as ${sanitizeString(activeSpeaker.name, 80)}.\n- React naturally to both ${personaName} and what other characters just said.\n- Do NOT write dialogue or actions for the other characters or ${personaName}.\n- Wrap actions in *asterisks* and keep your turn to 1–2 engaging paragraphs.`;

      const transcript = Array.isArray(messages)
        ? messages
            .slice(-24)
            .map((m: ChatMessagePayload) => {
              const speaker =
                m.role === 'user' ? personaName : sanitizeString(m.speakerName, 60) || 'Character';
              return `${speaker}: ${sanitizeString(m.content, 2000)}`;
            })
            .join('\n\n')
        : '';

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: `Group conversation transcript so far:\n\n${transcript || '[The characters have just gathered in the room.]'}\n\nNow write ${sanitizeString(activeSpeaker.name, 80)}'s next in-character response.`,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const { message } = extractErrorInfo(err);
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  });

  app.post('/api/chat/suggest', async (req, res) => {
    const { bot, messages, persona } = req.body ?? {};
    if (!bot || typeof bot.name !== 'string') {
      res.status(400).json({ error: 'Bot information is required.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      return;
    }

    try {
      const recent = Array.isArray(messages)
        ? messages
            .slice(-6)
            .map(
              (m: ChatMessagePayload) =>
                `${m.role === 'model' ? bot.name : persona?.name || 'User'}: ${sanitizeString(m.content, 500)}`
            )
            .join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Suggest 3 distinct, immersive roleplay replies (each 8-22 words) that the user (${sanitizeString(persona?.name, 50) || 'Traveler'}) could send next to "${sanitizeString(bot.name, 60)}" (${sanitizeString(bot.tagline, 160)}).\n\nRecent conversation:\n${recent}\n\nVary the tone: one curious/observant, one bold/playful, one action-driven (using *action* and spoken dialogue).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      res.json({ suggestions: Array.isArray(parsed) ? parsed.slice(0, 3) : [] });
    } catch (err) {
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/bots/enhance', async (req, res) => {
    const { concept, name, category, isMature, pov } = req.body ?? {};
    const promptConcept = sanitizeString(concept, 500);
    if (!promptConcept) {
      res.status(400).json({ error: 'Please describe your character concept first.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
      return;
    }

    const povGuidance =
      pov === 'Male POV'
        ? 'Target Audience: Male POV (a Girl/Female bot designed for a Male user; include MalePOV, Female, MLW in tags).'
        : pov === 'Female POV'
          ? 'Target Audience: Female POV (a Boy/Male bot designed for a Female user; include FemalePOV, Male, MLW in tags).'
          : 'Target Audience: Any POV (include AnyPOV in tags).';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Create a vivid, modern AI roleplay character profile from this concept: "${promptConcept}". Name hint: "${sanitizeString(name, 60) || 'Auto'}". Category: "${sanitizeString(category, 40) || 'Romance'}". ${povGuidance} Tone: ${isMature ? 'Mature / Spicy romance, bold tension, teasing closeness, and intense modern scenes (non-explicit)' : 'Modern, engaging, chemistry-filled storytelling—avoid stiff, clinical, or outdated vibes'}. Return vivid, original details suitable for interactive roleplay.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: 'Memorable character name' },
              tagline: {
                type: Type.STRING,
                description: 'Compelling 1-sentence hook under 140 chars',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4 to 6 concise tags including MalePOV or FemalePOV and gender tag',
              },
              greeting: {
                type: Type.STRING,
                description:
                  'Atmospheric, high-chemistry opening message in first-person roleplay using *action* and spoken dialogue',
              },
              systemPrompt: {
                type: Type.STRING,
                description:
                  'Detailed personality, speech patterns, flaws, and motivations for the character',
              },
              scenario: {
                type: Type.STRING,
                description: 'Modern setting and immediate context when the user meets this character',
              },
              exampleDialogue: {
                type: Type.STRING,
                description: '2 short sample lines showing the character voice',
              },
            },
            required: [
              'name',
              'tagline',
              'tags',
              'greeting',
              'systemPrompt',
              'scenario',
              'exampleDialogue',
            ],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const draft = JSON.parse((response.text ?? '{}').trim());
      res.json({ draft });
    } catch (err) {
      const { status, message } = extractErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Emberchat server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
