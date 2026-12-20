import crypto from 'node:crypto';

const RUNTIME_FALLBACK_KEY = crypto.randomBytes(32);

function getSessionSecret(): Buffer {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return RUNTIME_FALLBACK_KEY;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) {
    return false;
  }
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export interface SessionClaims {
  uid: string;
  email: string;
  username: string;
  exp: number;
}

export function issueSessionToken(claims: Omit<SessionClaims, 'exp'>): string {
  const payload: SessionClaims = {
    uid: claims.uid,
    email: claims.email,
    username: claims.username,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7, // 7 days
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `eb_${payloadB64}.${sig}`;
}

export function verifySessionToken(authHeader: string | undefined): SessionClaims | null {
  if (!authHeader || !authHeader.startsWith('Bearer eb_')) {
    return null;
  }
  const raw = authHeader.slice(10).trim();
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SessionClaims;
    if (
      !parsed.uid ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedActor {
  uid: string;
  email?: string;
  username?: string;
  provider: 'mongodb';
}

export async function verifyRequestUser(
  authHeader: string | undefined
): Promise<AuthenticatedActor | null> {
  const mongoClaims = verifySessionToken(authHeader);
  if (mongoClaims) {
    return {
      uid: mongoClaims.uid,
      email: mongoClaims.email,
      username: mongoClaims.username,
      provider: 'mongodb',
    };
  }

  return null;
}
