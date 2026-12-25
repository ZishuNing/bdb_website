import { clearSessionCookie } from '../../../shared/cf/auth.js';
import { isHttpsRequest, jsonResponse } from '../../../shared/cf/http.js';
import type { CfContext } from '../../../shared/cf/types.js';

export async function onRequestPost(context: CfContext): Promise<Response> {
  return jsonResponse(
    200,
    { authenticated: false },
    { 'Set-Cookie': clearSessionCookie(isHttpsRequest(context.request)) },
  );
}
