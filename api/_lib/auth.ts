import crypto from 'node:crypto';
import { parse, serialize } from 'cookie';

const COOKIE_NAME = 'bdb_editor_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAdminPassword(): string {
  const configured = process.env.ADMIN_PASSWORD?.trim();
  if (configured) return configured;
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    throw new Error('ADMIN_PASSWORD environment variable is not configured.');
  }
  return 'bracketdotbracket';
}

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  return crypto
    .createHash('sha256')
    .update(`bdb-session-key:${getAdminPassword()}`)
    .digest('hex');
}

export function verifyPassword(candidate: string): boolean {
  const expected = getAdminPassword();
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    // Run a dummy equal-length comparison to avoid leaking length via timing
    crypto.timingSafeEqual(b, b);
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
}

export function createSessionCookie(): string {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'editor', exp })).toString(
    'base64url',
  );
  const signature = signPayload(payload);
  const value = `${payload}.${signature}`;

  return serialize(COOKIE_NAME, value, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production'),
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(): string {
  return serialize(COOKIE_NAME, '', {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production'),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export function isAuthenticatedRequest(cookieHeader?: string): boolean {
  if (!cookieHeader) return false;
  try {
    const cookies = parse(cookieHeader);
    const token = cookies[COOKIE_NAME];
    if (!token) return false;

    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0) return false;

    const payload = token.slice(0, dotIndex);
    const sig = token.slice(dotIndex + 1);
    const expectedSig = signPayload(payload);

    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { exp?: number };
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
