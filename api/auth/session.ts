import { isAuthenticatedRequest } from '../_lib/auth.js';
import {
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../_lib/http.js';
import { getStorage } from '../_lib/storage.js';

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET' });
    return;
  }

  sendJson(res, 200, {
    authenticated: isAuthenticatedRequest(req.headers.cookie),
    mode: getStorage().mode,
  });
}
