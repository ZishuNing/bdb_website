import { isValidMediaFilename, readMedia } from '../../shared/cf/github.js';
import { jsonResponse } from '../../shared/cf/http.js';
import type { CfContext } from '../../shared/cf/types.js';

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

    const headers = new Headers({
      'Content-Type': asset.contentType,
      'Content-Length': String(asset.bytes.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    if (asset.contentType === 'image/svg+xml') {
      headers.set('Content-Security-Policy', 'sandbox');
    }
    if (asset.contentType.startsWith('font/')) {
      headers.set('Access-Control-Allow-Origin', '*');
    }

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
