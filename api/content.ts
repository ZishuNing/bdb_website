import { isAuthenticatedRequest } from './_lib/auth.js';
import {
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.js';
import { getStorage } from './_lib/storage.js';
import {
  SiteContentSchema,
  computeSizeKo,
  type PageItem,
  type SiteContent,
} from '../shared/schema.js';

export default async function handler(
  req: ApiRequest,
  res: ApiResponse,
): Promise<void> {
  const storage = getStorage();

  if (req.method === 'GET') {
    try {
      const content = await storage.readContent();
      sendJson(res, 200, { content, mode: storage.mode });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Failed to load content',
      });
    }
    return;
  }

  if (req.method === 'PUT') {
    if (!isAuthenticatedRequest(req.headers.cookie)) {
      sendJson(res, 401, { error: '401 Unauthorized: editor session required' });
      return;
    }

    let body: unknown;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Invalid JSON request body';
      const status = message.toLowerCase().includes('too large') ? 413 : 400;
      sendJson(res, status, { error: message });
      return;
    }

    const parsed = SiteContentSchema.safeParse(body);
    if (!parsed.success) {
      sendJson(res, 400, {
        error: 'Invalid site content payload',
        details: parsed.error.flatten(),
      });
      return;
    }

    let prevBySlug = new Map<string, PageItem>();
    try {
      const current = await storage.readContent();
      prevBySlug = new Map(current.pages.map((page) => [page.slug, page]));
    } catch {
      // No existing content to diff against; treat all pages as updated.
    }

    const now = new Date().toISOString();
    const next: SiteContent = {
      ...parsed.data,
      pages: parsed.data.pages.map((page) => {
        const prev = prevBySlug.get(page.slug);
        const changed =
          !prev ||
          prev.html !== page.html ||
          prev.title !== page.title ||
          prev.dirName !== page.dirName;

        return {
          ...page,
          sizeKo: computeSizeKo(page.html),
          updatedAt: changed ? now : prev.updatedAt,
        };
      }),
    };

    try {
      await storage.writeContent(next);
      sendJson(res, 200, { content: next, mode: storage.mode });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Failed to save content',
      });
    }
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, PUT' });
}
