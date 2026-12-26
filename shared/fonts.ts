import type { SiteContent } from './schema.js';

export type FontCategory =
  | 'system'
  | 'mono'
  | 'sans'
  | 'serif'
  | 'display'
  | 'handwriting'
  | 'cjk';

export const FONT_CATEGORY_LABELS: Record<FontCategory, string> = {
  system: '系统默认',
  cjk: '中文字体',
  mono: '等宽字体',
  sans: '无衬线',
  serif: '衬线体',
  display: '艺术 / 像素',
  handwriting: '手写体',
};

export interface FontCatalogEntry {
  id: string;
  label: string;
  family: string;
  cssValue: string;
  category: FontCategory;
  source: 'system' | 'google';
  weights?: string;
}

const CJK_FALLBACK_SANS =
  "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC'";
const CJK_FALLBACK_SERIF =
  "'Songti SC', 'Noto Serif CJK SC', 'STSong', 'SimSun'";

export function normalizeGoogleFontName(raw: string): string {
  return raw
    .trim()
    .replace(/\s*!important\s*$/i, '')
    .replace(/['"`]+/g, '')
    .replace(/[;{}<>\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildFontCssValue(
  family: string,
  fallback = `${CJK_FALLBACK_SANS}, sans-serif`,
): string {
  const clean = normalizeGoogleFontName(family);
  if (!clean) return fallback;
  const quoted = `'${clean}'`;
  return fallback ? `${quoted}, ${fallback}` : quoted;
}

function gfont(
  id: string,
  family: string,
  category: Exclude<FontCategory, 'system'>,
  options?: { label?: string; weights?: string; fallback?: string },
): FontCatalogEntry {
  const defaultFallback =
    category === 'mono'
      ? `${CJK_FALLBACK_SANS}, monospace`
      : category === 'serif'
        ? `${CJK_FALLBACK_SERIF}, serif`
        : `${CJK_FALLBACK_SANS}, sans-serif`;

  return {
    id,
    label: options?.label ?? family,
    family,
    cssValue: buildFontCssValue(family, options?.fallback ?? defaultFallback),
    category,
    source: 'google',
    ...(options?.weights ? { weights: options.weights } : {}),
  };
}

export const FONT_CATALOG: readonly FontCatalogEntry[] = [
  // System Fonts
  {
    id: 'sys-courier',
    label: 'Courier / Apache 等宽',
    family: 'Courier New',
    cssValue: `'Courier New', Courier, ${CJK_FALLBACK_SANS}, monospace`,
    category: 'system',
    source: 'system',
  },
  {
    id: 'sys-sans',
    label: '系统无衬线 (System Sans)',
    family: 'Helvetica Neue',
    cssValue: `-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, ${CJK_FALLBACK_SANS}, sans-serif`,
    category: 'system',
    source: 'system',
  },
  {
    id: 'sys-serif',
    label: '系统衬线 / 宋体 (Georgia)',
    family: 'Georgia',
    cssValue: `Georgia, 'Times New Roman', ${CJK_FALLBACK_SERIF}, serif`,
    category: 'system',
    source: 'system',
  },
  {
    id: 'sys-arial',
    label: 'Arial / Helvetica',
    family: 'Arial',
    cssValue: `Arial, Helvetica, ${CJK_FALLBACK_SANS}, sans-serif`,
    category: 'system',
    source: 'system',
  },
  {
    id: 'sys-times',
    label: 'Times New Roman',
    family: 'Times New Roman',
    cssValue: `'Times New Roman', Times, ${CJK_FALLBACK_SERIF}, serif`,
    category: 'system',
    source: 'system',
  },
  {
    id: 'sys-verdana',
    label: 'Verdana (复古网页)',
    family: 'Verdana',
    cssValue: `Verdana, Geneva, ${CJK_FALLBACK_SANS}, sans-serif`,
    category: 'system',
    source: 'system',
  },

  // CJK Google Fonts
  gfont('cjk-noto-serif-sc', 'Noto Serif SC', 'cjk', {
    label: '思源宋体 (Noto Serif SC)',
    weights: '400;600;700',
    fallback: `${CJK_FALLBACK_SERIF}, serif`,
  }),
  gfont('cjk-noto-sans-sc', 'Noto Sans SC', 'cjk', {
    label: '思源黑体 (Noto Sans SC)',
    weights: '400;500;700',
  }),
  gfont('cjk-zcool-xiaowei', 'ZCOOL XiaoWei', 'cjk', {
    label: '站酷小薇体 (ZCOOL XiaoWei)',
    fallback: `${CJK_FALLBACK_SERIF}, serif`,
  }),
  gfont('cjk-zcool-kuaile', 'ZCOOL KuaiLe', 'cjk', {
    label: '站酷快乐体 (ZCOOL KuaiLe)',
  }),
  gfont('cjk-zcool-huangyou', 'ZCOOL QingKe HuangYou', 'cjk', {
    label: '站酷庆科黄油体',
  }),
  gfont('cjk-ma-shan-zheng', 'Ma Shan Zheng', 'cjk', {
    label: '马善政毛笔楷书',
    fallback: `${CJK_FALLBACK_SERIF}, cursive`,
  }),
  gfont('cjk-long-cang', 'Long Cang', 'cjk', {
    label: '龙藏体 (Long Cang)',
    fallback: `${CJK_FALLBACK_SERIF}, cursive`,
  }),
  gfont('cjk-zhi-mang-xing', 'Zhi Mang Xing', 'cjk', {
    label: '志莽行书 (Zhi Mang Xing)',
    fallback: `${CJK_FALLBACK_SERIF}, cursive`,
  }),
  gfont('cjk-liu-jian-mao-cao', 'Liu Jian Mao Cao', 'cjk', {
    label: '流江毛草 (Liu Jian Mao Cao)',
    fallback: `${CJK_FALLBACK_SERIF}, cursive`,
  }),
  gfont('cjk-dotgothic16', 'DotGothic16', 'cjk', {
    label: '像素黑体 (DotGothic16)',
    fallback: `${CJK_FALLBACK_SANS}, monospace`,
  }),

  // Mono Google Fonts
  gfont('mono-ibm-plex', 'IBM Plex Mono', 'mono', { weights: '400;500;700' }),
  gfont('mono-space', 'Space Mono', 'mono', { weights: '400;700' }),
  gfont('mono-jetbrains', 'JetBrains Mono', 'mono', { weights: '400;500;700' }),
  gfont('mono-vt323', 'VT323', 'mono'),
  gfont('mono-share-tech', 'Share Tech Mono', 'mono'),
  gfont('mono-syne', 'Syne Mono', 'mono'),
  gfont('mono-silkscreen', 'Silkscreen', 'mono', { weights: '400;700' }),
  gfont('mono-inconsolata', 'Inconsolata', 'mono', { weights: '400;600;700' }),
  gfont('mono-fira-code', 'Fira Code', 'mono', { weights: '400;600;700' }),
  gfont('mono-courier-prime', 'Courier Prime', 'mono', { weights: '400;700' }),
  gfont('mono-major', 'Major Mono Display', 'mono'),

  // Sans Google Fonts
  gfont('sans-inter', 'Inter', 'sans', { weights: '400;500;600;700' }),
  gfont('sans-space-grotesk', 'Space Grotesk', 'sans', {
    weights: '400;500;700',
  }),
  gfont('sans-syne', 'Syne', 'sans', { weights: '400;600;700;800' }),
  gfont('sans-archivo', 'Archivo', 'sans', { weights: '400;600;700' }),
  gfont('sans-unbounded', 'Unbounded', 'sans', { weights: '400;600;700' }),
  gfont('sans-bricolage', 'Bricolage Grotesque', 'sans', {
    weights: '400;600;700',
  }),
  gfont('sans-dm-sans', 'DM Sans', 'sans', { weights: '400;500;700' }),
  gfont('sans-work-sans', 'Work Sans', 'sans', { weights: '400;500;700' }),
  gfont('sans-jakarta', 'Plus Jakarta Sans', 'sans', {
    weights: '400;500;700',
  }),
  gfont('sans-outfit', 'Outfit', 'sans', { weights: '400;500;700' }),

  // Serif Google Fonts
  gfont('serif-playfair', 'Playfair Display', 'serif', {
    weights: '400;600;700',
  }),
  gfont('serif-cormorant', 'Cormorant Garamond', 'serif', {
    weights: '400;600;700',
  }),
  gfont('serif-instrument', 'Instrument Serif', 'serif'),
  gfont('serif-bodoni', 'Bodoni Moda', 'serif', { weights: '400;600;700' }),
  gfont('serif-eb-garamond', 'EB Garamond', 'serif', {
    weights: '400;600;700',
  }),
  gfont('serif-fraunces', 'Fraunces', 'serif', { weights: '400;600;700' }),
  gfont('serif-cinzel', 'Cinzel', 'serif', { weights: '400;600;700' }),
  gfont('serif-libre-baskerville', 'Libre Baskerville', 'serif', {
    weights: '400;700',
  }),
  gfont('serif-newsreader', 'Newsreader', 'serif', { weights: '400;600;700' }),
  gfont('serif-spectral', 'Spectral', 'serif', { weights: '400;600;700' }),

  // Display / Pixel / Experimental Google Fonts
  gfont('disp-press-start-2p', 'Press Start 2P', 'display', {
    fallback: 'monospace',
  }),
  gfont('disp-pixelify', 'Pixelify Sans', 'display', {
    weights: '400;600;700',
  }),
  gfont('disp-rubik-glitch', 'Rubik Glitch', 'display'),
  gfont('disp-special-elite', 'Special Elite', 'display', {
    fallback: 'monospace',
  }),
  gfont('disp-bungee', 'Bungee', 'display'),
  gfont('disp-monoton', 'Monoton', 'display'),
  gfont('disp-orbitron', 'Orbitron', 'display', { weights: '400;600;700' }),
  gfont('disp-anton', 'Anton', 'display'),
  gfont('disp-bebas-neue', 'Bebas Neue', 'display'),
  gfont('disp-abril-fatface', 'Abril Fatface', 'display', {
    fallback: 'serif',
  }),
  gfont('disp-unifraktur', 'UnifrakturMaguntia', 'display', {
    fallback: 'serif',
  }),
  gfont('disp-audiowide', 'Audiowide', 'display'),

  // Handwriting Google Fonts
  gfont('hand-caveat', 'Caveat', 'handwriting', {
    weights: '400;600;700',
    fallback: 'cursive',
  }),
  gfont('hand-permanent-marker', 'Permanent Marker', 'handwriting', {
    fallback: 'cursive',
  }),
  gfont('hand-reenie-beanie', 'Reenie Beanie', 'handwriting', {
    fallback: 'cursive',
  }),
  gfont('hand-homemade-apple', 'Homemade Apple', 'handwriting', {
    fallback: 'cursive',
  }),
  gfont('hand-shadows-into-light', 'Shadows Into Light', 'handwriting', {
    fallback: 'cursive',
  }),
  gfont('hand-indie-flower', 'Indie Flower', 'handwriting', {
    fallback: 'cursive',
  }),
  gfont('hand-rock-salt', 'Rock Salt', 'handwriting', {
    fallback: 'cursive',
  }),
];

const GOOGLE_CATALOG_BY_LOWER = new Map<string, FontCatalogEntry>(
  FONT_CATALOG.filter((entry) => entry.source === 'google').map((entry) => [
    entry.family.toLowerCase(),
    entry,
  ]),
);

const SYSTEM_FAMILIES_LOWER = new Set<string>([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-monospace',
  'ui-sans-serif',
  'ui-serif',
  'ui-rounded',
  'emoji',
  'math',
  'fangsong',
  '-apple-system',
  'blinkmacsystemfont',
  'segoe ui',
  'roboto',
  'apple color emoji',
  'segoe ui emoji',
  'segoe ui symbol',
  'noto color emoji',
  'courier',
  'courier new',
  'menlo',
  'consolas',
  'monaco',
  'liberation mono',
  'sf mono',
  'arial',
  'helvetica',
  'helvetica neue',
  'tahoma',
  'trebuchet ms',
  'impact',
  'comic sans ms',
  'georgia',
  'palatino',
  'palatino linotype',
  'garamond',
  'times',
  'times new roman',
  'verdana',
  'geneva',
  'pingfang sc',
  'hiragino sans gb',
  'microsoft yahei',
  'microsoft jhenghei',
  'heiti sc',
  'stheiti',
  'wenquanyi micro hei',
  'noto sans cjk sc',
  'noto serif cjk sc',
  'songti sc',
  'stsong',
  'simsun',
  'simhei',
  'kaiti',
  'stkaiti',
  'inherit',
  'initial',
  'unset',
  'revert',
]);

function buildCss2Url(
  baseHost: string,
  family: string,
  weights?: string,
): string {
  const clean = normalizeGoogleFontName(family);
  const encodedFamily = encodeURIComponent(clean).replace(/%20/g, '+');
  const cleanWeights = weights?.trim().replace(/[^0-9;]/g, '');
  const axis = cleanWeights ? `:wght@${cleanWeights}` : '';
  return `https://${baseHost}/css2?family=${encodedFamily}${axis}&display=swap`;
}

/**
 * China + global HTTPS Google Fonts CSS2 mirror URL (fonts.loli.net).
 * Only appends `:wght@...` when `weights` is explicitly provided so single-weight
 * display fonts never return HTTP 400.
 */
export function getGoogleFontCssUrl(family: string, weights?: string): string {
  return buildCss2Url('fonts.loli.net', family, weights);
}

/** Official fonts.googleapis.com fallback URL. */
export function getGoogleFontFallbackCssUrl(
  family: string,
  weights?: string,
): string {
  return buildCss2Url('fonts.googleapis.com', family, weights);
}

export interface RequiredGoogleFont {
  family: string;
  weights?: string;
}

function collectFontsFromCssStack(
  stack: string | undefined,
  customFontNamesLower: Set<string>,
  out: Map<string, RequiredGoogleFont>,
): void {
  if (!stack) return;
  for (const part of stack.split(',')) {
    const clean = normalizeGoogleFontName(part);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (SYSTEM_FAMILIES_LOWER.has(lower) || customFontNamesLower.has(lower)) {
      continue;
    }
    const catalogMatch = GOOGLE_CATALOG_BY_LOWER.get(lower);
    if (catalogMatch) {
      if (!out.has(lower)) {
        out.set(lower, {
          family: catalogMatch.family,
          ...(catalogMatch.weights ? { weights: catalogMatch.weights } : {}),
        });
      }
      continue;
    }
    // Primary custom-named Google Font entered by user
    if (!out.has(lower)) {
      out.set(lower, { family: clean });
    }
  }
}

function extractInlineFontFamilies(html: string): string[] {
  const matches: string[] = [];
  const normalized = html
    .replace(/&quot;|&#34;|&#x22;/gi, "'")
    .replace(/&#39;|&#x27;|&apos;/gi, "'");
  const regex = /font-family\s*:\s*([^;"<>}]+)/gi;
  let match = regex.exec(normalized);
  while (match !== null) {
    if (match[1]) {
      matches.push(match[1]);
    }
    match = regex.exec(normalized);
  }
  return matches;
}

/**
 * Inspect theme, customFonts, node stickers, and inline `font-family:` declarations
 * in `node.html` to determine all Google Fonts that need to be loaded on demand.
 */
export function extractUsedGoogleFonts(
  content: SiteContent,
): RequiredGoogleFont[] {
  const customFontNamesLower = new Set(
    (content.customFonts ?? [])
      .map((font) => normalizeGoogleFontName(font.name).toLowerCase())
      .filter(Boolean),
  );

  const required = new Map<string, RequiredGoogleFont>();

  // 1. Explicitly listed theme.googleFonts
  for (const rawName of content.theme?.googleFonts ?? []) {
    const clean = normalizeGoogleFontName(rawName);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (SYSTEM_FAMILIES_LOWER.has(lower) || customFontNamesLower.has(lower)) {
      continue;
    }
    const catalogMatch = GOOGLE_CATALOG_BY_LOWER.get(lower);
    if (!required.has(lower)) {
      required.set(lower, {
        family: catalogMatch ? catalogMatch.family : clean,
        ...(catalogMatch?.weights ? { weights: catalogMatch.weights } : {}),
      });
    }
  }

  // 2. Theme typography stacks
  collectFontsFromCssStack(
    content.theme?.bodyFont,
    customFontNamesLower,
    required,
  );
  collectFontsFromCssStack(
    content.theme?.headingFont,
    customFontNamesLower,
    required,
  );

  // 3. Theme customCss font-family references (only catalog matches to avoid false positives)
  if (content.theme?.customCss) {
    for (const stack of extractInlineFontFamilies(content.theme.customCss)) {
      for (const part of stack.split(',')) {
        const clean = normalizeGoogleFontName(part);
        const lower = clean.toLowerCase();
        const catalogMatch = GOOGLE_CATALOG_BY_LOWER.get(lower);
        if (catalogMatch && !customFontNamesLower.has(lower) && !required.has(lower)) {
          required.set(lower, {
            family: catalogMatch.family,
            ...(catalogMatch.weights ? { weights: catalogMatch.weights } : {}),
          });
        }
      }
    }
  }

  // 4. Node stickers & inline HTML font-family styles
  for (const node of content.nodes) {
    for (const sticker of node.stickers ?? []) {
      collectFontsFromCssStack(
        sticker.fontFamily,
        customFontNamesLower,
        required,
      );
    }

    if (node.html && /font-family/i.test(node.html)) {
      for (const stack of extractInlineFontFamilies(node.html)) {
        collectFontsFromCssStack(stack, customFontNamesLower, required);
      }
    }
  }

  return Array.from(required.values());
}
