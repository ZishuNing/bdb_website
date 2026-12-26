import {
  ALLOWED_UPLOAD_CONTENT_TYPES,
  type SiteContent,
  type UploadContentType,
  type UploadPayload,
} from '../../shared/schema';

export type StorageMode = 'github' | 'local';

export interface ContentResponse {
  content: SiteContent;
  mode: StorageMode;
}

export interface SessionResponse {
  authenticated: boolean;
  mode: StorageMode;
}

export interface LoginResponse {
  authenticated: true;
  mode: StorageMode;
}

export interface LogoutResponse {
  authenticated: false;
}

export interface UploadResponse {
  url: string;
  filename: string;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const ALLOWED_IMAGE_TYPES = new Set<UploadContentType>([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

const ALLOWED_ASSET_TYPES = new Set<UploadContentType>(
  ALLOWED_UPLOAD_CONTENT_TYPES,
);

const EXT_TO_ASSET_TYPE: Record<string, UploadContentType> = {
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

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown; message?: unknown };
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message;
    }
  } catch {
    // Non-JSON error body; fall through to HTTP status text.
  }
  return `${response.status} ${response.statusText || 'Request failed'}`.trim();
}

async function requestJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    credentials: 'same-origin',
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(response.status, message);
  }

  return (await response.json()) as T;
}

export async function fetchContent(): Promise<ContentResponse> {
  return requestJson<ContentResponse>('/api/content', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function saveContent(content: SiteContent): Promise<ContentResponse> {
  return requestJson<ContentResponse>('/api/content', {
    method: 'PUT',
    body: JSON.stringify(content),
  });
}

export async function fetchSession(): Promise<SessionResponse> {
  return requestJson<SessionResponse>('/api/auth/session', {
    method: 'GET',
    cache: 'no-store',
  });
}

export async function login(password: string): Promise<LoginResponse> {
  return requestJson<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export async function logout(): Promise<LogoutResponse> {
  return requestJson<LogoutResponse>('/api/auth/logout', {
    method: 'POST',
  });
}

function getFileExtension(filename: string): string {
  const lower = filename.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  return dotIdx >= 0 ? lower.slice(dotIdx) : '';
}

function inferImageContentType(file: File): UploadContentType | null {
  if (ALLOWED_IMAGE_TYPES.has(file.type as UploadContentType)) {
    return file.type as UploadContentType;
  }
  const ext = getFileExtension(file.name);
  const mapped = EXT_TO_ASSET_TYPE[ext];
  return mapped && ALLOWED_IMAGE_TYPES.has(mapped) ? mapped : null;
}

function inferAssetContentType(file: File): UploadContentType | null {
  const ext = getFileExtension(file.name);
  const byExt = EXT_TO_ASSET_TYPE[ext];

  // Prefer explicit font/audio/image extension mapping when browser reports empty or octet-stream
  if (!file.type || file.type === 'application/octet-stream') {
    return byExt ?? null;
  }

  if (ALLOWED_ASSET_TYPES.has(file.type as UploadContentType)) {
    return file.type as UploadContentType;
  }

  return byExt ?? null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Failed to read file data'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Invalid base64 encoding'));
        return;
      }
      resolve(reader.result.slice(commaIndex + 1));
    };
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    reader.readAsDataURL(file);
  });
}

async function performUpload(
  file: File,
  contentType: UploadContentType,
): Promise<UploadResponse> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, '文件超过 6 MB 上传限制。');
  }

  const base64 = await fileToBase64(file);
  const payload: UploadPayload = {
    filename: file.name || 'upload',
    contentType,
    base64,
  };

  return requestJson<UploadResponse>('/api/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadMedia(file: File): Promise<UploadResponse> {
  const contentType = inferImageContentType(file);
  if (!contentType) {
    throw new ApiError(
      400,
      '不支持的图片格式，仅支持 PNG、JPG、GIF、WebP、SVG、ICO。',
    );
  }
  return performUpload(file, contentType);
}

/**
 * Upload any supported creative archive asset: images/GIFs/ICO, custom fonts
 * (.woff2/.ttf/.otf), or audio (.mp3/.ogg/.wav/.webm), up to 6 MB.
 */
export async function uploadAsset(file: File): Promise<UploadResponse> {
  const contentType = inferAssetContentType(file);
  if (!contentType) {
    throw new ApiError(
      400,
      '不支持的文件格式，支持图片（PNG/JPG/GIF/WebP/SVG/ICO）、字体（WOFF2/TTF/OTF）及音频（MP3/OGG/WAV/WEBM）。',
    );
  }
  return performUpload(file, contentType);
}
