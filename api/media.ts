import {
  getQueryParam,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.js';
import { getStorage, isValidMediaFilename } from './_lib/storage.js';

function parseByteRange(
  header: string | undefined,
  totalLength: number,
): { start: number; end: number } | 'invalid' | null {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return 'invalid';

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return 'invalid';

  let start: number;
  let end: number;

  if (!rawStart) {
    const suffix = Number.parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return 'invalid';
    start = Math.max(0, totalLength - suffix);
    end = totalLength - 1;
  } else {
    start = Number.parseInt(rawStart, 10);
    end = rawEnd ? Number.parseInt(rawEnd, 10) : totalLength - 1;
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      start >= totalLength ||
      end < start
    ) {
      return 'invalid';
    }
    end = Math.min(end, totalLength - 1);
  }

  return { start, end };
}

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

    const total = asset.buffer.length;
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (asset.contentType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', 'sandbox');
    }
    if (asset.contentType.startsWith('font/')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }

    const range = parseByteRange(req.headers.range, total);
    if (range === 'invalid') {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${total}`);
      res.end();
      return;
    }

    if (range) {
      const slice = asset.buffer.subarray(range.start, range.end + 1);
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${total}`);
      res.setHeader('Content-Length', String(slice.length));
      res.end(req.method === 'HEAD' ? undefined : slice);
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Length', String(total));
    res.end(req.method === 'HEAD' ? undefined : asset.buffer);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Failed to load media',
    });
  }
}
