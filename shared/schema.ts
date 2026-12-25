import { z } from 'zod';

export const ArchiveNodeKindSchema = z.enum(['folder', 'page']);

export const ArchiveNodeSchema = z.object({
  id: z.string().min(1).max(64),
  slug: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric or hyphens'),
  dirName: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  kind: ArchiveNodeKindSchema,
  parentId: z.string().min(1).max(64).nullable(),
  updatedAt: z.string().min(1),
  sizeKo: z.number().nonnegative(),
  html: z.string(),
});

export type ArchiveNodeKind = z.infer<typeof ArchiveNodeKindSchema>;
export type ArchiveNode = z.infer<typeof ArchiveNodeSchema>;

export const SiteContentSchema = z
  .object({
    siteTitle: z.string().min(1).max(120),
    serverSignature: z.string().min(1).max(180),
    nodes: z.array(ArchiveNodeSchema).min(1),
  })
  .superRefine((data, ctx) => {
    const byId = new Map<string, ArchiveNode>();
    const slugsByParent = new Map<string, Set<string>>();

    for (let i = 0; i < data.nodes.length; i++) {
      const node = data.nodes[i];

      if (byId.has(node.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nodes', i, 'id'],
          message: `Duplicate node id "${node.id}"`,
        });
      } else {
        byId.set(node.id, node);
      }

      const parentKey = node.parentId ?? '__root__';
      let siblingSlugs = slugsByParent.get(parentKey);
      if (!siblingSlugs) {
        siblingSlugs = new Set<string>();
        slugsByParent.set(parentKey, siblingSlugs);
      }
      if (siblingSlugs.has(node.slug)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['nodes', i, 'slug'],
          message: `Duplicate slug "${node.slug}" under parent "${node.parentId ?? 'root'}"`,
        });
      } else {
        siblingSlugs.add(node.slug);
      }
    }

    for (let i = 0; i < data.nodes.length; i++) {
      const node = data.nodes[i];
      if (node.parentId !== null) {
        const parent = byId.get(node.parentId);
        if (!parent) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes', i, 'parentId'],
            message: `Parent node "${node.parentId}" does not exist`,
          });
          continue;
        }
        if (parent.kind !== 'folder') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes', i, 'parentId'],
            message: `Parent node "${node.parentId}" must be a folder`,
          });
        }
      }

      const visited = new Set<string>([node.id]);
      let cursor = node.parentId;
      while (cursor !== null) {
        if (visited.has(cursor)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['nodes', i, 'parentId'],
            message: `Circular parentId reference detected for node "${node.id}"`,
          });
          break;
        }
        visited.add(cursor);
        cursor = byId.get(cursor)?.parentId ?? null;
      }
    }
  });

export const LoginPayloadSchema = z.object({
  password: z.string().min(1),
});

export const UploadPayloadSchema = z.object({
  filename: z.string().min(1).max(160),
  contentType: z.enum([
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'image/svg+xml',
  ]),
  base64: z.string().min(1),
});

export type SiteContent = z.infer<typeof SiteContentSchema>;
export type UploadPayload = z.infer<typeof UploadPayloadSchema>;

/** Compute French Apache-style file size in Ko (minimum 1 Ko). */
export function computeSizeKo(html: string): number {
  const bytes = new TextEncoder().encode(html).length;
  return Math.max(1, Math.ceil(bytes / 1024));
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/** Format ISO date string into classic Apache listing date: "25-Dec-2026 19:30". */
export function formatApacheDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MONTHS[date.getMonth()];
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${dd}-${mmm}-${yyyy} ${hh}:${mm}`;
}

/** Return direct children of a parentId (null = root directory) in array order. */
export function getChildren(
  nodes: readonly ArchiveNode[],
  parentId: string | null,
): ArchiveNode[] {
  return nodes.filter((node) => node.parentId === parentId);
}

/** Return all descendant node IDs under `nodeId` (excluding `nodeId` itself). */
export function getDescendantIds(
  nodes: readonly ArchiveNode[],
  nodeId: string,
): Set<string> {
  const childrenByParent = new Map<string | null, ArchiveNode[]>();
  for (const node of nodes) {
    const list = childrenByParent.get(node.parentId);
    if (list) {
      list.push(node);
    } else {
      childrenByParent.set(node.parentId, [node]);
    }
  }

  const result = new Set<string>();
  const stack = [...(childrenByParent.get(nodeId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || result.has(current.id)) continue;
    result.add(current.id);
    const kids = childrenByParent.get(current.id);
    if (kids) {
      stack.push(...kids);
    }
  }
  return result;
}

/** Return ancestor chain from root down to `nodeId` (inclusive). */
export function getAncestors(
  nodes: readonly ArchiveNode[],
  nodeId: string,
): ArchiveNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const chain: ArchiveNode[] = [];
  const visited = new Set<string>();

  let current = byId.get(nodeId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.push(current);
    current =
      current.parentId !== null ? byId.get(current.parentId) : undefined;
  }

  chain.reverse();
  return chain;
}

/** Return full URL path for a node, e.g. "/about", "/project/greyish-white-flesh". */
export function getNodePath(
  nodes: readonly ArchiveNode[],
  nodeId: string,
): string {
  const chain = getAncestors(nodes, nodeId);
  if (chain.length === 0) return '/';
  return `/${chain.map((node) => node.slug).join('/')}`;
}

/** Resolve a URL pathname (e.g. "/project/greyish-white-flesh") to its node, or null for root/not found. */
export function findNodeByPath(
  nodes: readonly ArchiveNode[],
  pathname: string,
): ArchiveNode | null {
  const cleanPath = pathname.split(/[?#]/, 1)[0] ?? '';
  const segments = cleanPath
    .split('/')
    .filter((segment) => segment.length > 0)
    .map((segment) => {
      try {
        return decodeURIComponent(segment).toLowerCase();
      } catch {
        return segment.toLowerCase();
      }
    });

  if (segments.length === 0) return null;

  let parentId: string | null = null;
  let matched: ArchiveNode | null = null;

  for (const segment of segments) {
    const next = nodes.find(
      (node) => node.parentId === parentId && node.slug === segment,
    );
    if (!next) return null;
    matched = next;
    parentId = next.id;
  }

  return matched;
}

function pickLatestIso(a: string, b: string): string {
  const timeA = Date.parse(a);
  const timeB = Date.parse(b);
  if (Number.isNaN(timeA)) return b;
  if (Number.isNaN(timeB)) return a;
  return timeB > timeA ? b : a;
}

/**
 * Recompute leaf `sizeKo = computeSizeKo(html)` and roll up recursive `sizeKo`
 * and latest `updatedAt` for folders.
 */
export function computeTreeMetrics(
  nodes: readonly ArchiveNode[],
): ArchiveNode[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map<string | null, ArchiveNode[]>();

  for (const node of nodes) {
    const list = childrenByParent.get(node.parentId);
    if (list) {
      list.push(node);
    } else {
      childrenByParent.set(node.parentId, [node]);
    }
  }

  const computed = new Map<string, { sizeKo: number; updatedAt: string }>();
  const visiting = new Set<string>();

  const computeFor = (
    nodeId: string,
  ): { sizeKo: number; updatedAt: string } => {
    const cached = computed.get(nodeId);
    if (cached) return cached;

    const node = byId.get(nodeId);
    if (!node) return { sizeKo: 1, updatedAt: '' };

    const ownSizeKo = computeSizeKo(node.html);
    if (node.kind !== 'folder' || visiting.has(nodeId)) {
      const leafMetrics = { sizeKo: ownSizeKo, updatedAt: node.updatedAt };
      computed.set(nodeId, leafMetrics);
      return leafMetrics;
    }

    visiting.add(nodeId);
    const children = childrenByParent.get(nodeId) ?? [];
    let totalSizeKo = 0;
    let latestUpdatedAt = node.updatedAt;

    for (const child of children) {
      const childMetrics = computeFor(child.id);
      totalSizeKo += childMetrics.sizeKo;
      latestUpdatedAt = pickLatestIso(latestUpdatedAt, childMetrics.updatedAt);
    }
    visiting.delete(nodeId);

    const folderSizeKo =
      children.length === 0
        ? ownSizeKo
        : totalSizeKo + (node.html.trim().length > 0 ? ownSizeKo : 0);

    const metrics = {
      sizeKo: Math.max(1, folderSizeKo),
      updatedAt: latestUpdatedAt,
    };
    computed.set(nodeId, metrics);
    return metrics;
  };

  return nodes.map((node) => {
    const metrics = computeFor(node.id);
    return {
      ...node,
      sizeKo: metrics.sizeKo,
      updatedAt: metrics.updatedAt,
    };
  });
}

/**
 * Convert a Chinese or English display name into a unique lowercase ASCII URL slug.
 * Falls back to `<fallbackPrefix>-1`, `<fallbackPrefix>-2`, ... when non-ASCII.
 */
export function slugifySegment(
  input: string,
  existingSlugs: Iterable<string> = [],
  fallbackPrefix = 'item',
): string {
  const used = new Set(existingSlugs);
  const safePrefix =
    fallbackPrefix
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item';

  const asciiBase = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56)
    .replace(/-+$/g, '');

  if (asciiBase) {
    if (!used.has(asciiBase)) return asciiBase;
    let suffix = 2;
    while (used.has(`${asciiBase}-${suffix}`)) {
      suffix += 1;
    }
    return `${asciiBase}-${suffix}`;
  }

  let index = 1;
  while (used.has(`${safePrefix}-${index}`)) {
    index += 1;
  }
  return `${safePrefix}-${index}`;
}
