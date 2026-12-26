import { isAuthenticatedRequest } from '../../shared/cf/auth.js';
import {
  base64ToBytes,
  resolveUploadExtension,
  saveUpload,
} from '../../shared/cf/github.js';
import {
  PayloadTooLargeError,
  jsonResponse,
  readJsonBody,
} from '../../shared/cf/http.js';
import type { CfContext } from '../../shared/cf/types.js';
import { UploadPayloadSchema } from '../../shared/schema.js';

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB

export async function onRequestPost(context: CfContext): Promise<Response> {
  if (!(await isAuthenticatedRequest(context.request, context.env))) {
    return jsonResponse(401, {
      error: '401 未授权：请先登录编辑模式。',
    });
  }

  let body: unknown;
  try {
    body = await readJsonBody(context.request);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return jsonResponse(413, { error: err.message });
    }
    return jsonResponse(400, {
      error: err instanceof Error ? err.message : '请求 JSON 格式无效。',
    });
  }

  const parsed = UploadPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, {
      error: '不支持的文件格式或参数无效。',
      details: parsed.error.flatten(),
    });
  }

  if (!resolveUploadExtension(parsed.data.filename, parsed.data.contentType)) {
    return jsonResponse(400, {
      error:
        '不支持的二进制文件后缀：仅允许上传 .woff2、.ttf、.otf 字体文件。',
    });
  }

  const cleanBase64 = parsed.data.base64
    .replace(/^data:[^;]+;base64,/i, '')
    .replace(/\s+/g, '');

  let decoded: Uint8Array;
  try {
    decoded = base64ToBytes(cleanBase64);
  } catch {
    return jsonResponse(400, { error: '文件 Base64 编码无效。' });
  }

  if (decoded.byteLength === 0) {
    return jsonResponse(400, { error: '文件内容为空，无法上传。' });
  }

  if (decoded.byteLength > MAX_UPLOAD_BYTES) {
    return jsonResponse(413, {
      error: '文件超过 6 MB 上传限制。',
    });
  }

  try {
    const { url, filename } = await saveUpload(context.env, {
      ...parsed.data,
      base64: cleanBase64,
    });
    return jsonResponse(200, { url, filename });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : '上传失败，请稍后重试。',
    });
  }
}
