import { clearSessionCookie } from '../_lib/auth.js';
import {
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/http.js';

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
    return;
  }

  sendJson(
    res,
    200,
    { authenticated: false },
    { 'Set-Cookie': clearSessionCookie() },
  );
}
