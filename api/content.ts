import { isAuthenticatedRequest } from './_lib/auth.js';
import {
  PayloadTooLargeError,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './_lib/http.js';
import { getStorage } from './_lib/storage.js';
import {
  SiteContentSchema,
  computeTreeMetrics,
  type ArchiveNode,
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
      if (err instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: err.message });
        return;
      }
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : '请求 JSON 格式无效。',
      });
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

    let prevById = new Map<string, ArchiveNode>();
    try {
      const current = await storage.readContent();
      prevById = new Map(current.nodes.map((node) => [node.id, node]));
    } catch {
      // No existing content to diff against; treat all nodes as updated.
    }

    const now = new Date().toISOString();
    const updatedNodes: ArchiveNode[] = parsed.data.nodes.map((node) => {
      const prev = prevById.get(node.id);
      const changed =
        !prev ||
        prev.html !== node.html ||
        prev.title !== node.title ||
        prev.dirName !== node.dirName ||
        prev.slug !== node.slug ||
        prev.kind !== node.kind ||
        prev.parentId !== node.parentId ||
        (prev.meta ?? '') !== (node.meta ?? '') ||
        JSON.stringify(prev.pageStyle ?? null) !==
          JSON.stringify(node.pageStyle ?? null) ||
        JSON.stringify(prev.stickers ?? null) !==
          JSON.stringify(node.stickers ?? null);

      return {
        ...node,
        updatedAt: changed ? now : prev.updatedAt,
      };
    });

    const next: SiteContent = {
      ...parsed.data,
      nodes: computeTreeMetrics(updatedNodes),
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
