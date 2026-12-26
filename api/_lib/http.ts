import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export type ApiResponse = ServerResponse & {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
};

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
  extraHeaders?: Record<string, string | string[]>,
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      res.setHeader(key, value);
    }
  }
  res.end(JSON.stringify(body));
}

const MAX_BODY_BYTES = 9 * 1024 * 1024; // 9 MB (covers ~6MB binary in base64)

export class PayloadTooLargeError extends Error {
  constructor(message = '请求体超过大小限制（单文件最大 6 MB）。') {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

export async function readJsonBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new PayloadTooLargeError();
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

export function getQueryParam(req: ApiRequest, key: string): string | null {
  if (req.query && key in req.query) {
    const val = req.query[key];
    return Array.isArray(val) ? (val[0] ?? null) : (val ?? null);
  }
  if (!req.url) return null;
  const parsed = new URL(req.url, 'http://localhost');
  return parsed.searchParams.get(key);
}
