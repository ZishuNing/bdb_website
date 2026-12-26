import fs from 'node:fs/promises';
import path from 'node:path';
import { Octokit } from '@octokit/rest';
import {
  SiteContentSchema,
  type SiteContent,
  type UploadPayload,
} from '../../shared/schema.js';

const CONTENT_REPO_PATH = 'content/site-content.json';
const UPLOADS_REPO_DIR = 'public/uploads';

export type StorageMode = 'github' | 'local';

export interface MediaAsset {
  buffer: Buffer;
  contentType: string;
}

export interface ContentStorage {
  readonly mode: StorageMode;
  readContent(): Promise<SiteContent>;
  writeContent(content: SiteContent, message?: string): Promise<void>;
  saveUpload(payload: UploadPayload): Promise<{ filename: string; url: string }>;
  readMedia(filename: string): Promise<MediaAsset | null>;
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
    const ext = path.extname(original).toLowerCase();
    return OCTET_FONT_EXTS.has(ext) ? ext : null;
  }
  return MIME_TO_EXT[contentType] ?? null;
}

export function sanitizeFilename(
  original: string,
  contentType: UploadPayload['contentType'],
): string {
  const parsed = path.parse(original);
  const safeBase =
    parsed.name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'media';
  const ext = resolveUploadExtension(original, contentType) ?? '.bin';
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${rand}-${safeBase}${ext}`;
}

export function isValidMediaFilename(filename: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(filename) && !filename.includes('..');
}

function contentTypeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return EXT_CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

class LocalFsStorage implements ContentStorage {
  readonly mode: StorageMode = 'local';
  private readonly rootDir: string;

  constructor(rootDir = process.cwd()) {
    this.rootDir = rootDir;
  }

  private get contentFilePath(): string {
    return path.join(this.rootDir, CONTENT_REPO_PATH);
  }

  private get uploadsDirPath(): string {
    return path.join(this.rootDir, UPLOADS_REPO_DIR);
  }

  async readContent(): Promise<SiteContent> {
    const raw = await fs.readFile(this.contentFilePath, 'utf8');
    return SiteContentSchema.parse(JSON.parse(raw));
  }

  async writeContent(content: SiteContent): Promise<void> {
    const validated = SiteContentSchema.parse(content);
    await fs.mkdir(path.dirname(this.contentFilePath), { recursive: true });
    await fs.writeFile(
      this.contentFilePath,
      `${JSON.stringify(validated, null, 2)}\n`,
      'utf8',
    );
  }

  async saveUpload(
    payload: UploadPayload,
  ): Promise<{ filename: string; url: string }> {
    const filename = sanitizeFilename(payload.filename, payload.contentType);
    const buffer = Buffer.from(payload.base64, 'base64');
    await fs.mkdir(this.uploadsDirPath, { recursive: true });
    await fs.writeFile(path.join(this.uploadsDirPath, filename), buffer);
    return {
      filename,
      url: `/api/media?file=${encodeURIComponent(filename)}`,
    };
  }

  async readMedia(filename: string): Promise<MediaAsset | null> {
    if (!isValidMediaFilename(filename)) return null;
    try {
      const buffer = await fs.readFile(path.join(this.uploadsDirPath, filename));
      return {
        buffer,
        contentType: contentTypeFromFilename(filename),
      };
    } catch {
      return null;
    }
  }
}

class GitHubStorage implements ContentStorage {
  readonly mode: StorageMode = 'github';
  private readonly octokit: Octokit;
  private readonly owner: string;
  private readonly repo: string;
  private readonly branch: string;
  private readonly fallback = new LocalFsStorage();

  constructor(options: {
    token: string;
    owner: string;
    repo: string;
    branch: string;
  }) {
    this.octokit = new Octokit({ auth: options.token });
    this.owner = options.owner;
    this.repo = options.repo;
    this.branch = options.branch;
  }

  async readContent(): Promise<SiteContent> {
    try {
      const { data } = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: CONTENT_REPO_PATH,
        ref: this.branch,
      });

      if (!Array.isArray(data) && data.type === 'file' && 'content' in data) {
        const decoded = Buffer.from(data.content, 'base64').toString('utf8');
        return SiteContentSchema.parse(JSON.parse(decoded));
      }
      throw new Error('Unexpected GitHub content response');
    } catch {
      return this.fallback.readContent();
    }
  }

  async writeContent(
    content: SiteContent,
    message = 'chore(content): update archive content via web editor',
  ): Promise<void> {
    const validated = SiteContentSchema.parse(content);
    const serialized = `${JSON.stringify(validated, null, 2)}\n`;

    let existingSha: string | undefined;
    try {
      const { data } = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: CONTENT_REPO_PATH,
        ref: this.branch,
      });
      if (!Array.isArray(data) && data.type === 'file') {
        existingSha = data.sha;
      }
    } catch {
      existingSha = undefined;
    }

    await this.octokit.repos.createOrUpdateFileContents({
      owner: this.owner,
      repo: this.repo,
      path: CONTENT_REPO_PATH,
      branch: this.branch,
      message,
      content: Buffer.from(serialized, 'utf8').toString('base64'),
      sha: existingSha,
    });
  }

  async saveUpload(
    payload: UploadPayload,
  ): Promise<{ filename: string; url: string }> {
    const filename = sanitizeFilename(payload.filename, payload.contentType);
    const repoPath = `${UPLOADS_REPO_DIR}/${filename}`;

    await this.octokit.repos.createOrUpdateFileContents({
      owner: this.owner,
      repo: this.repo,
      path: repoPath,
      branch: this.branch,
      message: `chore(media): upload ${filename} via web editor`,
      content: payload.base64,
    });

    return {
      filename,
      url: `/api/media?file=${encodeURIComponent(filename)}`,
    };
  }

  async readMedia(filename: string): Promise<MediaAsset | null> {
    if (!isValidMediaFilename(filename)) return null;
    try {
      const { data } = await this.octokit.repos.getContent({
        owner: this.owner,
        repo: this.repo,
        path: `${UPLOADS_REPO_DIR}/${filename}`,
        ref: this.branch,
      });

      if (!Array.isArray(data) && data.type === 'file') {
        if ('content' in data && data.content) {
          return {
            buffer: Buffer.from(data.content, 'base64'),
            contentType: contentTypeFromFilename(filename),
          };
        }
        // Files > 1MB return empty content in Contents API; fetch blob by SHA
        const blob = await this.octokit.git.getBlob({
          owner: this.owner,
          repo: this.repo,
          file_sha: data.sha,
        });
        return {
          buffer: Buffer.from(blob.data.content, 'base64'),
          contentType: contentTypeFromFilename(filename),
        };
      }
      return null;
    } catch {
      return this.fallback.readMedia(filename);
    }
  }
}

export function getStorage(): ContentStorage {
  const token = process.env.GITHUB_TOKEN?.trim();
  const owner = process.env.GITHUB_OWNER?.trim() || 'ZishuNing';
  const repo = process.env.GITHUB_REPO?.trim() || 'bdb_website';
  const branch = process.env.GITHUB_BRANCH?.trim() || 'main';

  if (token) {
    return new GitHubStorage({ token, owner, repo, branch });
  }
  return new LocalFsStorage();
}
