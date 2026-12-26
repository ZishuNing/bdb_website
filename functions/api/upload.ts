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
      error: '401 Unauthorized: editor session required',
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
      error: err instanceof Error ? err.message : 'Invalid JSON request body',
    });
  }

  const parsed = UploadPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, {
      error: 'Invalid upload payload',
      details: parsed.error.flatten(),
    });
  }

  if (!resolveUploadExtension(parsed.data.filename, parsed.data.contentType)) {
    return jsonResponse(400, {
      error:
        'Unsupported binary extension: application/octet-stream only allows .woff2, .ttf, .otf',
    });
  }

  const cleanBase64 = parsed.data.base64
    .replace(/^data:[^;]+;base64,/i, '')
    .replace(/\s+/g, '');

  let decoded: Uint8Array;
  try {
    decoded = base64ToBytes(cleanBase64);
  } catch {
    return jsonResponse(400, { error: 'Invalid base64 file payload' });
  }

  if (decoded.byteLength === 0) {
    return jsonResponse(400, { error: 'Empty file payload' });
  }

  if (decoded.byteLength > MAX_UPLOAD_BYTES) {
    return jsonResponse(413, {
      error: 'Payload too large: maximum file size is 6MB',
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
      error: err instanceof Error ? err.message : 'Failed to upload media',
    });
  }
}
