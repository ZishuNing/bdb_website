import { z } from 'zod';

export const ArchiveNodeKindSchema = z.enum(['folder', 'page']);

export const CustomFontFormatSchema = z.enum(['woff2', 'ttf', 'otf']);

export const CustomFontSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  url: z.string().min(1).max(500),
  format: CustomFontFormatSchema,
});

export const StickerBlendModeSchema = z.enum([
  'normal',
  'multiply',
  'difference',
  'screen',
  'overlay',
]);

export const StickerMobileBehaviorSchema = z.enum(['scale', 'below', 'hide']);

export const StickerBorderStyleSchema = z.enum(['none', 'solid', 'dashed']);

export const PageStickerSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(['image', 'text']),
  src: z.string().max(2000).optional(),
  alt: z.string().max(500).optional(),
  text: z.string().max(2000).optional(),
  textColor: z.string().max(40).optional(),
  bgColor: z.string().max(40).optional(),
  borderStyle: StickerBorderStyleSchema.optional(),
  fontFamily: z.string().max(320).optional(),
  fontSizePx: z.number().min(8).max(160).optional(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100).default(30),
  yPx: z.number().min(0).max(5000).optional(),
  widthPct: z.number().min(4).max(100),
  rotation: z.number().min(-180).max(180),
  opacity: z.number().min(0.05).max(1),
  zIndex: z.number().int().min(-1).max(30),
  blendMode: StickerBlendModeSchema,
  href: z.string().max(2000).optional(),
  mobileBehavior: StickerMobileBehaviorSchema,
});

export const FilterPresetSchema = z.enum([
  'none',
  'invert',
  'crt',
  'grain',
  'high-contrast',
  'green-terminal',
  'paper',
]);

export const BgSizeSchema = z.enum(['cover', 'contain', 'auto']);
export const BgRepeatSchema = z.enum(['no-repeat', 'repeat']);

export const PageStyleSchema = z.object({
  bg: z.string().max(40).optional(),
  ink: z.string().max(40).optional(),
  inkMuted: z.string().max(40).optional(),
  link: z.string().max(40).optional(),
  rule: z.string().max(40).optional(),
  bgImage: z.string().max(2000).optional(),
  bgSize: BgSizeSchema.optional(),
  bgRepeat: BgRepeatSchema.optional(),
  bgOpacity: z.number().min(0).max(1).optional(),
  hideSidebar: z.boolean().optional(),
  contentMaxWidth: z.number().min(0).max(2400).optional(),
  filterPreset: FilterPresetSchema.optional(),
});

export const TitleAlignSchema = z.enum(['left', 'center', 'right']);
export const LayoutModeSchema = z.enum(['split', 'stacked', 'minimal']);
export const DirColumnsSchema = z.enum([
  'name-update',
  'name-update-meta',
  'name-only',
]);
export const HrStyleSchema = z.enum([
  'solid',
  'dashed',
  'double',
  'thick',
  'none',
]);
export const IconStyleSchema = z.enum(['classic', 'ascii', 'none']);
export const CursorStyleSchema = z.enum([
  'default',
  'crosshair',
  'cell',
  'custom',
]);
export const LinkHoverStyleSchema = z.enum([
  'underline',
  'invert',
  'dashed-box',
  'blink',
]);
export const MarqueePositionSchema = z.enum(['top', 'bottom']);
export const MarqueeSpeedSchema = z.enum(['slow', 'normal', 'fast']);

export const SiteThemeSchema = z.object({
  // Colors
  bg: z.string().max(40).optional(),
  ink: z.string().max(40).optional(),
  inkMuted: z.string().max(40).optional(),
  rule: z.string().max(40).optional(),
  link: z.string().max(40).optional(),
  linkVisited: z.string().max(40).optional(),
  linkActive: z.string().max(40).optional(),
  selectionBg: z.string().max(40).optional(),
  selectionInk: z.string().max(40).optional(),

  // Background
  bgImage: z.string().max(2000).optional(),
  bgSize: BgSizeSchema.optional(),
  bgRepeat: BgRepeatSchema.optional(),
  bgFixed: z.boolean().optional(),
  bgOpacity: z.number().min(0).max(1).optional(),

  // Typography
  bodyFont: z.string().max(320).optional(),
  headingFont: z.string().max(320).optional(),
  baseFontSize: z.number().min(8).max(32).optional(),
  lineHeight: z.number().min(1.0).max(3.0).optional(),
  letterSpacing: z.number().min(-0.1).max(0.5).optional(),
  titleSize: z.number().min(12).max(120).optional(),
  titleAlign: TitleAlignSchema.optional(),
  titleLogoUrl: z.string().max(2000).optional(),

  // Layout
  layoutMode: LayoutModeSchema.optional(),
  leftColPct: z.number().min(20).max(65).optional(),
  colGap: z.number().min(0).max(120).optional(),
  pagePadding: z.number().min(0).max(120).optional(),
  contentMaxWidth: z.number().min(0).max(2400).optional(),

  // Directory & Chrome
  dirColumns: DirColumnsSchema.optional(),
  colNameLabel: z.string().max(60).optional(),
  colUpdateLabel: z.string().max(60).optional(),
  colMetaLabel: z.string().max(60).optional(),
  parentDirLabel: z.string().max(100).optional(),
  showParentDir: z.boolean().optional(),
  showFooter: z.boolean().optional(),
  hrStyle: HrStyleSchema.optional(),
  iconStyle: IconStyleSchema.optional(),
  faviconUrl: z.string().max(2000).optional(),

  // Flair
  filterPreset: FilterPresetSchema.optional(),
  cursorStyle: CursorStyleSchema.optional(),
  customCursorUrl: z.string().max(2000).optional(),
  linkHoverStyle: LinkHoverStyleSchema.optional(),
  marqueeText: z.string().max(1000).optional(),
  marqueePosition: MarqueePositionSchema.optional(),
  marqueeSpeed: MarqueeSpeedSchema.optional(),

  // Fonts & Escape Hatch
  googleFonts: z.array(z.string().min(1).max(120)).max(60).optional(),
  customCss: z.string().max(20000).optional(),
});

export type CustomFontFormat = z.infer<typeof CustomFontFormatSchema>;
export type CustomFont = z.infer<typeof CustomFontSchema>;
export type StickerBlendMode = z.infer<typeof StickerBlendModeSchema>;
export type StickerMobileBehavior = z.infer<typeof StickerMobileBehaviorSchema>;
export type StickerBorderStyle = z.infer<typeof StickerBorderStyleSchema>;
export type PageSticker = z.infer<typeof PageStickerSchema>;
export type FilterPreset = z.infer<typeof FilterPresetSchema>;
export type BgSize = z.infer<typeof BgSizeSchema>;
export type BgRepeat = z.infer<typeof BgRepeatSchema>;
export type PageStyle = z.infer<typeof PageStyleSchema>;
export type SiteTheme = z.infer<typeof SiteThemeSchema>;
export type ResolvedSiteTheme = Required<SiteTheme>;

export const DEFAULT_SITE_THEME: ResolvedSiteTheme = {
  // Colors
  bg: '#ffffff',
  ink: '#000000',
  inkMuted: '#555555',
  rule: '#c0c0c0',
  link: '#0000ee',
  linkVisited: '#551a8b',
  linkActive: '#ff0000',
  selectionBg: '#000000',
  selectionInk: '#ffffff',

  // Background
  bgImage: '',
  bgSize: 'cover',
  bgRepeat: 'no-repeat',
  bgFixed: false,
  bgOpacity: 1,

  // Typography
  bodyFont:
    "'Courier New', Courier, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', monospace",
  headingFont: '',
  baseFontSize: 13,
  lineHeight: 1.5,
  letterSpacing: 0,
  titleSize: 22,
  titleAlign: 'left',
  titleLogoUrl: '',

  // Layout
  layoutMode: 'split',
  leftColPct: 44,
  colGap: 28,
  pagePadding: 20,
  contentMaxWidth: 0,

  // Directory & Chrome
  dirColumns: 'name-update',
  colNameLabel: 'Name',
  colUpdateLabel: 'Update',
  colMetaLabel: 'Info',
  parentDirLabel: 'Parent Directory',
  showParentDir: true,
  showFooter: true,
  hrStyle: 'solid',
  iconStyle: 'classic',
  faviconUrl: '',

  // Flair
  filterPreset: 'none',
  cursorStyle: 'default',
  customCursorUrl: '',
  linkHoverStyle: 'underline',
  marqueeText: '',
  marqueePosition: 'top',
  marqueeSpeed: 'normal',

  // Fonts & Escape Hatch
  googleFonts: [],
  customCss: '',
};

/** Merge optional site theme overrides with DEFAULT_SITE_THEME. */
export function resolveSiteTheme(theme?: SiteTheme): ResolvedSiteTheme {
  if (!theme) {
    return {
      ...DEFAULT_SITE_THEME,
      googleFonts: [...DEFAULT_SITE_THEME.googleFonts],
    };
  }

  const resolved: ResolvedSiteTheme = {
    ...DEFAULT_SITE_THEME,
    googleFonts: [...DEFAULT_SITE_THEME.googleFonts],
  };

  for (const key of Object.keys(DEFAULT_SITE_THEME) as Array<
    keyof ResolvedSiteTheme
  >) {
    const val = theme[key];
    if (val !== undefined) {
      if (key === 'googleFonts' && Array.isArray(val)) {
        resolved.googleFonts = [...val];
      } else {
        (resolved as Record<string, unknown>)[key] = val;
      }
    }
  }

  return resolved;
}

export const ArchiveNodeSchema = z.object({
  id: z.string().min(1).max(64),
  slug: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric or hyphens'),
  dirName: z.string().min(1).max(120),
  title: z.string().min(1).max(200),
  kind: ArchiveNodeKindSchema,
  parentId: z.string().min(1).max(64).nullable(),
  updatedAt: z.string().min(1),
  sizeKo: z.number().nonnegative(),
  html: z.string(),
  meta: z.string().max(120).optional(),
  pageStyle: PageStyleSchema.optional(),
  stickers: z.array(PageStickerSchema).max(50).optional(),
});

export type ArchiveNodeKind = z.infer<typeof ArchiveNodeKindSchema>;
export type ArchiveNode = z.infer<typeof ArchiveNodeSchema>;

export const SiteContentSchema = z
  .object({
    siteTitle: z.string().min(1).max(120),
    serverSignature: z.string().min(1).max(180),
    nodes: z.array(ArchiveNodeSchema).min(1),
    theme: SiteThemeSchema.optional(),
    customFonts: z.array(CustomFontSchema).max(30).optional(),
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

export const ALLOWED_UPLOAD_CONTENT_TYPES = [
  // Images & Icons
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  // Custom Fonts
  'font/woff2',
  'font/ttf',
  'font/otf',
  'application/font-woff2',
  'application/x-font-ttf',
  'application/x-font-otf',
  'application/octet-stream',
  // Audio
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
] as const;

export const OCTET_STREAM_ALLOWED_EXTENSIONS = [
  '.woff2',
  '.ttf',
  '.otf',
] as const;

export const UploadContentTypeSchema = z.enum(ALLOWED_UPLOAD_CONTENT_TYPES);

export const UploadPayloadSchema = z.object({
  filename: z.string().min(1).max(240),
  contentType: UploadContentTypeSchema,
  base64: z.string().min(1),
});

export type UploadContentType = z.infer<typeof UploadContentTypeSchema>;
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
