import { isAuthenticatedRequest } from '../../../shared/cf/auth.js';
import { getStorageMode } from '../../../shared/cf/github.js';
import { jsonResponse } from '../../../shared/cf/http.js';
import type { CfContext } from '../../../shared/cf/types.js';

export async function onRequestGet(context: CfContext): Promise<Response> {
  const authenticated = await isAuthenticatedRequest(
    context.request,
    context.env,
  );
  return jsonResponse(200, {
    authenticated,
    mode: getStorageMode(context.env),
  });
}
