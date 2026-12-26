import {
  extractUsedGoogleFonts,
  getGoogleFontCssUrl,
  getGoogleFontFallbackCssUrl,
  normalizeGoogleFontName,
} from '../../shared/fonts';
import type { CustomFont, CustomFontFormat, SiteContent } from '../../shared/schema';

const CUSTOM_FONTS_STYLE_ID = 'bdb-custom-fonts';

const FORMAT_CSS_NAMES: Record<CustomFontFormat, string> = {
  woff2: 'woff2',
  ttf: 'truetype',
  otf: 'opentype',
};

function isSafeFontUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/media') || trimmed.startsWith('/uploads/')) {
    return !/['"()\r\n\\]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !/['"()\r\n\\]/.test(trimmed);
  } catch {
    return false;
  }
}

function findExistingFontLinkByFamily(
  familyLower: string,
): HTMLLinkElement | null {
  const links = document.head.querySelectorAll<HTMLLinkElement>(
    'link[data-bdb-gfont]',
  );
  for (const link of links) {
    if (link.dataset.bdbGfontFamily === familyLower) {
      return link;
    }
    const key = link.dataset.bdbGfont ?? '';
    if (key.split('|', 1)[0] === familyLower) {
      return link;
    }
  }
  return null;
}

/**
 * Idempotently inject a Google Font stylesheet `<link>` via `fonts.loli.net`,
 * automatically falling back to a fresh `fonts.googleapis.com` `<link>` if the mirror fails.
 */
export function ensureGoogleFontLoaded(family: string, weights?: string): void {
  if (typeof document === 'undefined') return;
  const clean = normalizeGoogleFontName(family);
  if (!clean) return;

  const familyLower = clean.toLowerCase();
  const cleanWeights = weights?.trim() ?? '';
  const key = `${familyLower}|${cleanWeights}`;

  const existing = findExistingFontLinkByFamily(familyLower);
  if (existing) {
    const existingKey = existing.dataset.bdbGfont ?? '';
    const existingWeights = existingKey.split('|')[1] ?? '';
    // Skip duplicates if exact match or a weighted stylesheet is already loaded.
    if (existingKey === key || (existingWeights && !cleanWeights)) {
      return;
    }
    // Upgrade weightless link to weighted link cleanly.
    if (!existingWeights && cleanWeights) {
      existing.remove();
    } else {
      return;
    }
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.dataset.bdbGfont = key;
  link.dataset.bdbGfontFamily = familyLower;
  link.href = getGoogleFontCssUrl(clean, cleanWeights || undefined);
  link.onerror = () => {
    const fallback = document.createElement('link');
    fallback.rel = 'stylesheet';
    fallback.dataset.bdbGfont = key;
    fallback.dataset.bdbGfontFamily = familyLower;
    fallback.dataset.bdbFallback = '1';
    fallback.href = getGoogleFontFallbackCssUrl(clean, cleanWeights || undefined);
    link.remove();
    document.head.appendChild(fallback);
  };
  document.head.appendChild(link);
}

/**
 * Maintain a single `<style id="bdb-custom-fonts">` element defining `@font-face`
 * rules for user-uploaded `.woff2`, `.ttf`, and `.otf` fonts.
 */
export function syncCustomFontFaces(customFonts: readonly CustomFont[]): void {
  if (typeof document === 'undefined') return;

  const existing = document.getElementById(CUSTOM_FONTS_STYLE_ID);
  if (customFonts.length === 0) {
    existing?.remove();
    return;
  }

  const rules: string[] = [];
  for (const font of customFonts) {
    const cleanName = normalizeGoogleFontName(font.name);
    if (!cleanName || !isSafeFontUrl(font.url)) continue;
    const escapedName = cleanName.replace(/'/g, "\\'");
    const cssFormat = FORMAT_CSS_NAMES[font.format] ?? 'woff2';
    rules.push(
      `@font-face {\n  font-family: '${escapedName}';\n  src: url('${font.url.trim()}') format('${cssFormat}');\n  font-display: swap;\n}`,
    );
  }

  if (rules.length === 0) {
    existing?.remove();
    return;
  }

  let styleEl = existing as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = CUSTOM_FONTS_STYLE_ID;
    document.head.appendChild(styleEl);
  }

  const cssText = rules.join('\n\n');
  if (styleEl.textContent !== cssText) {
    styleEl.textContent = cssText;
  }
}

/** Load all custom `@font-face` rules and Google Fonts referenced by `content`. */
export function syncSiteFonts(content: SiteContent): void {
  if (typeof document === 'undefined') return;
  syncCustomFontFaces(content.customFonts ?? []);
  for (const font of extractUsedGoogleFonts(content)) {
    ensureGoogleFontLoaded(font.family, font.weights);
  }
}
