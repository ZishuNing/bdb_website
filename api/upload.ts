import { isAuthenticatedRequest } from './_lib/auth.js';
import {
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.js';
import { getStorage, resolveUploadExtension } from './_lib/storage.js';
import { UploadPayloadSchema } from '../shared/schema.js';

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  if (!isAuthenticatedRequest(req.headers.cookie)) {
    sendJson(res, 401, { error: '401 Unauthorized: editor session required' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Invalid JSON request body';
    const status = message.toLowerCase().includes('too large') ? 413 : 400;
    sendJson(res, status, { error: message });
    return;
  }

  const parsed = UploadPayloadSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid upload payload',
      details: parsed.error.flatten(),
    });
    return;
  }

  if (!resolveUploadExtension(parsed.data.filename, parsed.data.contentType)) {
    sendJson(res, 400, {
      error:
        'Unsupported binary extension: application/octet-stream only allows .woff2, .ttf, .otf',
    });
    return;
  }

  const cleanBase64 = parsed.data.base64
    .replace(/^data:[^;]+;base64,/i, '')
    .replace(/\s+/g, '');
  const decoded = Buffer.from(cleanBase64, 'base64');

  if (decoded.length === 0) {
    sendJson(res, 400, { error: 'Empty file payload' });
    return;
  }

  if (decoded.length > MAX_UPLOAD_BYTES) {
    sendJson(res, 413, { error: 'Payload too large: maximum file size is 6MB' });
    return;
  }

  try {
    const storage = getStorage();
    const { url, filename } = await storage.saveUpload({
      ...parsed.data,
      base64: cleanBase64,
    });
    sendJson(res, 200, { url, filename });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to upload media',
    });
  }
}
