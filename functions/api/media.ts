import { isValidMediaFilename, readMedia } from '../../shared/cf/github.js';
import { jsonResponse } from '../../shared/cf/http.js';
import type { CfContext } from '../../shared/cf/types.js';

function parseByteRange(
  header: string | null,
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

async function handleMedia(
  context: CfContext,
  headOnly: boolean,
): Promise<Response> {
  const file = new URL(context.request.url).searchParams.get('file');
  if (!file || !isValidMediaFilename(file)) {
    return jsonResponse(404, { error: 'Media not found' });
  }

  try {
    const asset = await readMedia(context.env, file);
    if (!asset) {
      return jsonResponse(404, { error: 'Media not found' });
    }

    const total = asset.bytes.byteLength;
    const headers = new Headers({
      'Content-Type': asset.contentType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    if (asset.contentType === 'image/svg+xml') {
      headers.set('Content-Security-Policy', 'sandbox');
    }
    if (asset.contentType.startsWith('font/')) {
      headers.set('Access-Control-Allow-Origin', '*');
    }

    const range = parseByteRange(context.request.headers.get('range'), total);
    if (range === 'invalid') {
      headers.set('Content-Range', `bytes */${total}`);
      return new Response(null, { status: 416, headers });
    }

    if (range) {
      const slice = asset.bytes.slice(range.start, range.end + 1);
      headers.set('Content-Range', `bytes ${range.start}-${range.end}/${total}`);
      headers.set('Content-Length', String(slice.byteLength));
      return new Response(headOnly ? null : slice, {
        status: 206,
        headers,
      });
    }

    headers.set('Content-Length', String(total));
    return new Response(headOnly ? null : asset.bytes, {
      status: 200,
      headers,
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Failed to load media',
    });
  }
}

export async function onRequestGet(context: CfContext): Promise<Response> {
  return handleMedia(context, false);
}

export async function onRequestHead(context: CfContext): Promise<Response> {
  return handleMedia(context, true);
}
