import { isAuthenticatedRequest } from '../../shared/cf/auth.js';
import {
  getStorageMode,
  readContent,
  writeContent,
} from '../../shared/cf/github.js';
import {
  PayloadTooLargeError,
  jsonResponse,
  readJsonBody,
} from '../../shared/cf/http.js';
import type { CfContext } from '../../shared/cf/types.js';
import {
  SiteContentSchema,
  computeTreeMetrics,
  type ArchiveNode,
  type SiteContent,
} from '../../shared/schema.js';

export async function onRequestGet(context: CfContext): Promise<Response> {
  try {
    const content = await readContent(context.env);
    return jsonResponse(200, {
      content,
      mode: getStorageMode(context.env),
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Failed to load content',
    });
  }
}

export async function onRequestPut(context: CfContext): Promise<Response> {
  if (!(await isAuthenticatedRequest(context.request, context.env))) {
    return jsonResponse(401, {
      error: '401 Unauthorized: editor session required',
    });
  }

  let body: unknown;
  try {
    body = await readJsonBody(context.request);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return jsonResponse(413, { error: err.message });
    }
    return jsonResponse(400, {
      error: err instanceof Error ? err.message : 'Invalid JSON request body',
    });
  }

  const parsed = SiteContentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(400, {
      error: 'Invalid site content payload',
      details: parsed.error.flatten(),
    });
  }

  let prevById = new Map<string, ArchiveNode>();
  try {
    const current = await readContent(context.env);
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
    await writeContent(context.env, next);
    return jsonResponse(200, {
      content: next,
      mode: getStorageMode(context.env),
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err instanceof Error ? err.message : 'Failed to save content',
    });
  }
}
