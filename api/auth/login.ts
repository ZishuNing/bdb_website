import { createSessionCookie, verifyPassword } from '../_lib/auth.js';
import {
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/http.js';
import { getStorage } from '../_lib/storage.js';
import { LoginPayloadSchema } from '../../shared/schema.js';

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Invalid JSON request body',
    });
    return;
  }

  const parsed = LoginPayloadSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Password is required' });
    return;
  }

  try {
    if (!verifyPassword(parsed.data.password)) {
      sendJson(res, 401, { error: '401 Unauthorized: invalid archive key' });
      return;
    }

    const cookie = createSessionCookie();
    sendJson(
      res,
      200,
      { authenticated: true, mode: getStorage().mode },
      { 'Set-Cookie': cookie },
    );
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Authentication error',
    });
  }
}
