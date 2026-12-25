import { parse, serialize } from 'cookie';
import type { CfEnv } from './types.js';

const COOKIE_NAME = 'bdb_editor_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function utf8ToBytes(text: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(text);
  const copy = new Uint8Array(encoded.byteLength);
  copy.set(encoded);
  return copy;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const binary = atob(normalized + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

function getAdminPassword(env: CfEnv): string {
  const configured = env.ADMIN_PASSWORD?.trim();
  if (configured) return configured;
  throw new Error('ADMIN_PASSWORD environment variable is not configured.');
}

async function getSessionSecretBytes(
  env: CfEnv,
): Promise<Uint8Array<ArrayBuffer>> {
  const configured = env.SESSION_SECRET?.trim();
  if (configured) return utf8ToBytes(configured);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    utf8ToBytes(`bdb-session-key:${getAdminPassword(env)}`),
  );
  return utf8ToBytes(bytesToHex(new Uint8Array(digest)));
}

async function signPayload(payload: string, env: CfEnv): Promise<string> {
  const secretBytes = await getSessionSecretBytes(env);
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    utf8ToBytes(payload),
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

export function verifyPassword(candidate: string, env: CfEnv): boolean {
  const expected = getAdminPassword(env);
  return constantTimeEqual(utf8ToBytes(candidate), utf8ToBytes(expected));
}

export async function createSessionCookie(
  env: CfEnv,
  isHttps: boolean,
): Promise<string> {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const payload = bytesToBase64Url(
    utf8ToBytes(JSON.stringify({ role: 'editor', exp })),
  );
  const signature = await signPayload(payload, env);
  const value = `${payload}.${signature}`;

  return serialize(COOKIE_NAME, value, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(isHttps: boolean): string {
  return serialize(COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function isAuthenticatedRequest(
  request: Request,
  env: CfEnv,
): Promise<boolean> {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return false;

  try {
    const cookies = parse(cookieHeader);
    const token = cookies[COOKIE_NAME];
    if (!token) return false;

    const dotIndex = token.indexOf('.');
    if (dotIndex <= 0) return false;

    const payload = token.slice(0, dotIndex);
    const sig = token.slice(dotIndex + 1);
    const expectedSig = await signPayload(payload, env);

    if (!constantTimeEqual(utf8ToBytes(sig), utf8ToBytes(expectedSig))) {
      return false;
    }

    const parsed = JSON.parse(
      new TextDecoder('utf-8').decode(base64UrlToBytes(payload)),
    ) as { exp?: number };
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}
