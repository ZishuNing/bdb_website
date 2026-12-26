import {
  getQueryParam,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.js';
import { getStorage, isValidMediaFilename } from './_lib/storage.js';

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    return;
  }

  const file = getQueryParam(req, 'file');
  if (!file || !isValidMediaFilename(file)) {
    sendJson(res, 404, { error: 'Media not found' });
    return;
  }

  try {
    const asset = await getStorage().readMedia(file);
    if (!asset) {
      sendJson(res, 404, { error: 'Media not found' });
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Content-Length', String(asset.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (asset.contentType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    if (asset.contentType.startsWith('font/')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.end(req.method === 'HEAD' ? undefined : asset.buffer);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to load media',
    });
  }
}
