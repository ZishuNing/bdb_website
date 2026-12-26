import { isAuthenticatedRequest } from './_lib/auth.js';
import {
  PayloadTooLargeError,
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
    sendJson(res, 401, { error: '401 未授权：请先登录编辑模式。' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendJson(res, 413, { error: err.message });
      return;
    }
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : '请求 JSON 格式无效。',
    });
    return;
  }

  const parsed = UploadPayloadSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, {
      error: '不支持的文件格式或参数无效。',
      details: parsed.error.flatten(),
    });
    return;
  }

  if (!resolveUploadExtension(parsed.data.filename, parsed.data.contentType)) {
    sendJson(res, 400, {
      error:
        '不支持的二进制文件后缀：仅允许上传 .woff2、.ttf、.otf 字体文件。',
    });
    return;
  }

  const cleanBase64 = parsed.data.base64
    .replace(/^data:[^;]+;base64,/i, '')
    .replace(/\s+/g, '');
  const decoded = Buffer.from(cleanBase64, 'base64');

  if (decoded.length === 0) {
    sendJson(res, 400, { error: '文件内容为空，无法上传。' });
    return;
  }

  if (decoded.length > MAX_UPLOAD_BYTES) {
    sendJson(res, 413, { error: '文件超过 6 MB 上传限制。' });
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
      error: err instanceof Error ? err.message : '上传失败，请稍后重试。',
    });
  }
}
