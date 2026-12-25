import type { SiteContent, UploadPayload } from '../../shared/schema';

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

const ALLOWED_UPLOAD_TYPES = new Set<UploadPayload['contentType']>([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
]);

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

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

function inferContentType(file: File): UploadPayload['contentType'] | null {
  if (ALLOWED_UPLOAD_TYPES.has(file.type as UploadPayload['contentType'])) {
    return file.type as UploadPayload['contentType'];
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return null;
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

export async function uploadMedia(file: File): Promise<UploadResponse> {
  const contentType = inferContentType(file);
  if (!contentType) {
    throw new ApiError(
      400,
      'Unsupported file type. Allowed formats: PNG, JPG, GIF, WebP, SVG.',
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(413, 'File exceeds 4 MB upload limit.');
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
