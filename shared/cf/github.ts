import fallbackContent from '../../content/site-content.json';
import {
  SiteContentSchema,
  type SiteContent,
  type UploadPayload,
} from '../schema.js';
import type { CfEnv } from './types.js';

const CONTENT_REPO_PATH = 'content/site-content.json';
const UPLOADS_REPO_DIR = 'public/uploads';
const GITHUB_API_BASE = 'https://api.github.com';

export type StorageMode = 'github' | 'local';

export interface CfMediaAsset {
  bytes: Uint8Array<ArrayBuffer>;
  contentType: string;
}

const EXT_CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
};

const MIME_TO_EXT: Partial<Record<UploadPayload['contentType'], string>> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
  'font/woff2': '.woff2',
  'application/font-woff2': '.woff2',
  'font/ttf': '.ttf',
  'application/x-font-ttf': '.ttf',
  'font/otf': '.otf',
  'application/x-font-otf': '.otf',
  'audio/mpeg': '.mp3',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/webm': '.webm',
};

const OCTET_FONT_EXTS = new Set(['.woff2', '.ttf', '.otf']);

export function resolveUploadExtension(
  original: string,
  contentType: UploadPayload['contentType'],
): string | null {
  if (contentType === 'application/octet-stream') {
    const basename = original.split(/[\\/]/).pop() ?? original;
    const dotIdx = basename.lastIndexOf('.');
    const ext = dotIdx >= 0 ? basename.slice(dotIdx).toLowerCase() : '';
    return OCTET_FONT_EXTS.has(ext) ? ext : null;
  }
  return MIME_TO_EXT[contentType] ?? null;
}

export function getStorageMode(env: CfEnv): StorageMode {
  return env.GITHUB_TOKEN?.trim() ? 'github' : 'local';
}

export function bytesToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function utf8ToBase64(text: string): string {
  return bytesToBase64(new TextEncoder().encode(text));
}

export function base64ToUtf8(base64: string): string {
  return new TextDecoder('utf-8').decode(base64ToBytes(base64));
}

export function isValidMediaFilename(filename: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(filename) && !filename.includes('..');
}

function contentTypeFromFilename(filename: string): string {
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
  return EXT_CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

export function sanitizeFilename(
  original: string,
  contentType: UploadPayload['contentType'],
): string {
  const basename = original.split(/[\\/]/).pop() ?? original;
  const dotIdx = basename.lastIndexOf('.');
  const rawName = dotIdx > 0 ? basename.slice(0, dotIdx) : basename;
  const safeBase =
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'media';
  const ext = resolveUploadExtension(original, contentType) ?? '.bin';
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${rand}-${safeBase}${ext}`;
}

function getRepoConfig(env: CfEnv): {
  token: string;
  owner: string;
  repo: string;
  branch: string;
} {
  return {
    token: env.GITHUB_TOKEN?.trim() ?? '',
    owner: env.GITHUB_OWNER?.trim() || 'ZishuNing',
    repo: env.GITHUB_REPO?.trim() || 'bdb_website',
    branch: env.GITHUB_BRANCH?.trim() || 'main',
  };
}

function githubHeaders(token: string, hasBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'Cache-Control': 'no-cache',
    'User-Agent': 'bracketdotbracket-archive',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (hasBody) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
  }
  return headers;
}

function githubFetch(
  url: string,
  init: Omit<RequestInit, 'cache'>,
): Promise<Response> {
  const requestInit = {
    ...init,
    cache: 'no-store',
  } as RequestInit;
  return fetch(url, requestInit);
}

interface GitHubContentFile {
  type?: string;
  sha?: string;
  content?: string;
}

interface GitHubBlobResponse {
  content?: string;
}

async function readGitHubError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string };
    if (data.message) return `GitHub API ${res.status}: ${data.message}`;
  } catch {
    // Ignore non-JSON error body
  }
  return `GitHub API request failed with status ${res.status}`;
}

export async function readContent(env: CfEnv): Promise<SiteContent> {
  const { token, owner, repo, branch } = getRepoConfig(env);
  if (!token) {
    return SiteContentSchema.parse(fallbackContent);
  }

  try {
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${CONTENT_REPO_PATH}?ref=${encodeURIComponent(branch)}`;
    const res = await githubFetch(url, {
      method: 'GET',
      headers: githubHeaders(token),
    });

    if (!res.ok) {
      return SiteContentSchema.parse(fallbackContent);
    }

    const data = (await res.json()) as GitHubContentFile;
    if (data.type === 'file') {
      if (data.content) {
        return SiteContentSchema.parse(JSON.parse(base64ToUtf8(data.content)));
      }
      if (data.sha) {
        const blobUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(data.sha)}`;
        const blobRes = await githubFetch(blobUrl, {
          method: 'GET',
          headers: githubHeaders(token),
        });
        if (blobRes.ok) {
          const blob = (await blobRes.json()) as GitHubBlobResponse;
          if (blob.content) {
            return SiteContentSchema.parse(
              JSON.parse(base64ToUtf8(blob.content)),
            );
          }
        }
      }
    }

    return SiteContentSchema.parse(fallbackContent);
  } catch {
    return SiteContentSchema.parse(fallbackContent);
  }
}

export async function writeContent(
  env: CfEnv,
  content: SiteContent,
  message = 'chore(content): update archive content via web editor',
): Promise<void> {
  const { token, owner, repo, branch } = getRepoConfig(env);
  if (!token) {
    throw new Error(
      'GITHUB_TOKEN environment variable is required to save content on Cloudflare Pages.',
    );
  }

  const validated = SiteContentSchema.parse(content);
  const serialized = `${JSON.stringify(validated, null, 2)}\n`;
  const baseUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${CONTENT_REPO_PATH}`;

  let existingSha: string | undefined;
  try {
    const getRes = await githubFetch(
      `${baseUrl}?ref=${encodeURIComponent(branch)}`,
      {
        method: 'GET',
        headers: githubHeaders(token),
      },
    );
    if (getRes.ok) {
      const existing = (await getRes.json()) as GitHubContentFile;
      if (existing.type === 'file' && existing.sha) {
        existingSha = existing.sha;
      }
    }
  } catch {
    existingSha = undefined;
  }

  const putRes = await githubFetch(baseUrl, {
    method: 'PUT',
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      message,
      content: utf8ToBase64(serialized),
      branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    throw new Error(await readGitHubError(putRes));
  }
}

export async function saveUpload(
  env: CfEnv,
  payload: UploadPayload,
): Promise<{ filename: string; url: string }> {
  const { token, owner, repo, branch } = getRepoConfig(env);
  if (!token) {
    throw new Error(
      'GITHUB_TOKEN environment variable is required to upload media on Cloudflare Pages.',
    );
  }

  const filename = sanitizeFilename(payload.filename, payload.contentType);
  const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${UPLOADS_REPO_DIR}/${encodeURIComponent(filename)}`;

  const putRes = await githubFetch(url, {
    method: 'PUT',
    headers: githubHeaders(token, true),
    body: JSON.stringify({
      message: `chore(media): upload ${filename} via web editor`,
      content: payload.base64,
      branch,
    }),
  });

  if (!putRes.ok) {
    throw new Error(await readGitHubError(putRes));
  }

  return {
    filename,
    url: `/api/media?file=${encodeURIComponent(filename)}`,
  };
}

export async function readMedia(
  env: CfEnv,
  filename: string,
): Promise<CfMediaAsset | null> {
  if (!isValidMediaFilename(filename)) return null;

  const { token, owner, repo, branch } = getRepoConfig(env);
  if (!token) return null;

  try {
    const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${UPLOADS_REPO_DIR}/${encodeURIComponent(filename)}?ref=${encodeURIComponent(branch)}`;
    const res = await githubFetch(url, {
      method: 'GET',
      headers: githubHeaders(token),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as GitHubContentFile;
    if (data.type !== 'file') return null;

    if (data.content) {
      return {
        bytes: base64ToBytes(data.content),
        contentType: contentTypeFromFilename(filename),
      };
    }

    if (data.sha) {
      const blobUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(data.sha)}`;
      const blobRes = await githubFetch(blobUrl, {
        method: 'GET',
        headers: githubHeaders(token),
      });
      if (!blobRes.ok) return null;

      const blob = (await blobRes.json()) as GitHubBlobResponse;
      if (blob.content) {
        return {
          bytes: base64ToBytes(blob.content),
          contentType: contentTypeFromFilename(filename),
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}
