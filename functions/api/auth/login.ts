import { createSessionCookie, verifyPassword } from '../../../shared/cf/auth.js';
import { getStorageMode } from '../../../shared/cf/github.js';
import {
  isHttpsRequest,
  jsonResponse,
  readJsonBody,
} from '../../../shared/cf/http.js';
import type { CfContext } from '../../../shared/cf/types.js';
import { LoginPayloadSchema } from '../../../shared/schema.js';

export async function onRequestPost(context: CfContext): Promise<Response> {
  let body: unknown;
  try {
    body = await readJsonBody(context.request);
  } catch (err) {
    return jsonResponse(400, {
      error: err instanceof Error ? err.message : 'Invalid JSON request body',
    });
  }

  const parsed = LoginPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Password is required' });
  }

  try {
    if (!verifyPassword(parsed.data.password, context.env)) {
      return jsonResponse(401, {
        error: '401 Unauthorized: invalid archive key',
      });
    }

    const cookie = await createSessionCookie(
      context.env,
      isHttpsRequest(context.request),
    );
    return jsonResponse(
      200,
      {
        authenticated: true,
        mode: getStorageMode(context.env),
      },
      { 'Set-Cookie': cookie },
    );
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Authentication error',
    });
  }
}
