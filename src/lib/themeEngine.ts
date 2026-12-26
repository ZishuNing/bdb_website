import type { CSSProperties } from 'react';
import {
  DEFAULT_SITE_THEME,
  type FilterPreset,
  type PageStyle,
  type ResolvedSiteTheme,
  type SiteTheme,
} from '../../shared/schema';

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: SiteTheme;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'margiela',
    name: 'Margiela 2007 纯白档案',
    description: '经典纯白 Apache 目录索引，黑白高反差等宽排版',
    theme: {
      ...DEFAULT_SITE_THEME,
    },
  },
  {
    id: 'darkroom',
    name: '暗房反色 Darkroom',
    description: '深炭黑暗房底色，柔和冷白文字与冰蓝链接',
    theme: {
      ...DEFAULT_SITE_THEME,
      bg: '#0c0c0c',
      ink: '#f2f2f2',
      inkMuted: '#9a9a9a',
      rule: '#333333',
      link: '#7dd3fc',
      linkVisited: '#c4b5fd',
      linkActive: '#f87171',
      selectionBg: '#f2f2f2',
      selectionInk: '#0c0c0c',
      filterPreset: 'none',
    },
  },
  {
    id: 'crt',
    name: 'CRT 终端 Terminal',
    description: '荧光绿复古显像管终端，虚线分割与 ASCII 目录标识',
    theme: {
      ...DEFAULT_SITE_THEME,
      bg: '#071108',
      ink: '#7cff7a',
      inkMuted: '#43a047',
      rule: '#1f4d24',
      link: '#b9ff99',
      linkVisited: '#6fd678',
      linkActive: '#ffffff',
      selectionBg: '#7cff7a',
      selectionInk: '#071108',
      filterPreset: 'crt',
      hrStyle: 'dashed',
      iconStyle: 'ascii',
      linkHoverStyle: 'invert',
    },
  },
  {
    id: 'editorial',
    name: '编辑部纸感 Editorial Paper',
    description: '暖米纸张底色、衬线标题与细腻印刷颗粒质感',
    theme: {
      ...DEFAULT_SITE_THEME,
      bg: '#f4efe6',
      ink: '#1a1815',
      inkMuted: '#6b6459',
      rule: '#c9bfb0',
      link: '#1b3b6f',
      linkVisited: '#5b3a66',
      linkActive: '#9e2a2b',
      selectionBg: '#1a1815',
      selectionInk: '#f4efe6',
      headingFont:
        "'Noto Serif SC', 'Playfair Display', Georgia, 'Songti SC', serif",
      lineHeight: 1.65,
      filterPreset: 'paper',
    },
  },
];

export function isSafeMediaUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (/['"()\r\n\\<>]/.test(trimmed)) return false;
  if (
    trimmed.startsWith('/api/media') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/')
  ) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeHrefUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

/**
 * Mathematically inverts a #rgb / #rrggbb hex color so `filterPreset: 'invert'`
 * produces clean edge-to-edge palette inversion with zero CSS stacking-context
 * or `position: fixed` containment side effects.
 */
function invertHexColor(raw: string): string {
  const trimmed = raw.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return invertHexColor(`#${r}${r}${g}${g}${b}${b}`);
  }
  const fullMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!fullMatch) return raw;
  const hex = fullMatch[1];
  const r = 255 - Number.parseInt(hex.slice(0, 2), 16);
  const g = 255 - Number.parseInt(hex.slice(2, 4), 16);
  const b = 255 - Number.parseInt(hex.slice(4, 6), 16);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export interface EffectiveVisuals {
  cssVars: CSSProperties;
  effectiveBg: string;
  effectiveInk: string;
  bgLayerStyle: CSSProperties | null;
  bgFixed: boolean;
  filterPreset: FilterPreset;
  hideSidebar: boolean;
  hasCustomCursor: boolean;
}

export function resolveEffectiveVisuals(
  theme: ResolvedSiteTheme,
  pageStyle?: PageStyle,
): EffectiveVisuals {
  const rawBg = pageStyle?.bg?.trim() || theme.bg;
  const rawInk = pageStyle?.ink?.trim() || theme.ink;
  const rawInkMuted = pageStyle?.inkMuted?.trim() || theme.inkMuted;
  const rawLink = pageStyle?.link?.trim() || theme.link;
  const rawRule = pageStyle?.rule?.trim() || theme.rule;
  const filterPreset: FilterPreset =
    pageStyle?.filterPreset ?? theme.filterPreset;

  const isInverted = filterPreset === 'invert';
  const bg = isInverted ? invertHexColor(rawBg) : rawBg;
  const ink = isInverted ? invertHexColor(rawInk) : rawInk;
  const inkMuted = isInverted ? invertHexColor(rawInkMuted) : rawInkMuted;
  const link = isInverted ? invertHexColor(rawLink) : rawLink;
  const rule = isInverted ? invertHexColor(rawRule) : rawRule;
  const linkVisited = isInverted
    ? invertHexColor(theme.linkVisited)
    : theme.linkVisited;
  const linkActive = isInverted
    ? invertHexColor(theme.linkActive)
    : theme.linkActive;
  const selectionBg = isInverted
    ? invertHexColor(theme.selectionBg)
    : theme.selectionBg;
  const selectionInk = isInverted
    ? invertHexColor(theme.selectionInk)
    : theme.selectionInk;

  const contentMaxWidth =
    pageStyle?.contentMaxWidth && pageStyle.contentMaxWidth > 0
      ? pageStyle.contentMaxWidth
      : theme.contentMaxWidth;
  const hideSidebar =
    Boolean(pageStyle?.hideSidebar) || theme.layoutMode === 'minimal';

  const activeBgImage =
    pageStyle?.bgImage?.trim() !== undefined && pageStyle.bgImage.trim() !== ''
      ? pageStyle.bgImage.trim()
      : theme.bgImage.trim();

  const bgSize = pageStyle?.bgImage?.trim()
    ? (pageStyle.bgSize ?? theme.bgSize)
    : theme.bgSize;
  const bgRepeat = pageStyle?.bgImage?.trim()
    ? (pageStyle.bgRepeat ?? theme.bgRepeat)
    : theme.bgRepeat;
  const bgOpacity = pageStyle?.bgImage?.trim()
    ? (pageStyle.bgOpacity ?? theme.bgOpacity)
    : theme.bgOpacity;

  const hasSafeCursor =
    theme.cursorStyle === 'custom' && isSafeMediaUrl(theme.customCursorUrl);

  const vars: Record<string, string> = {
    '--bg': bg,
    '--ink': ink,
    '--ink-muted': inkMuted,
    '--rule': rule,
    '--link': link,
    '--link-visited': linkVisited,
    '--link-active': linkActive,
    '--selection-bg': selectionBg,
    '--selection-ink': selectionInk,
    '--body-font': theme.bodyFont || DEFAULT_SITE_THEME.bodyFont,
    '--heading-font':
      theme.headingFont?.trim() || theme.bodyFont || DEFAULT_SITE_THEME.bodyFont,
    '--base-font-size': `${theme.baseFontSize}px`,
    '--line-height': String(theme.lineHeight),
    '--letter-spacing': `${theme.letterSpacing}em`,
    '--title-size': `${theme.titleSize}px`,
    '--title-align': theme.titleAlign,
    '--left-col': `minmax(280px, ${theme.leftColPct}%)`,
    '--col-gap': `${theme.colGap}px`,
    '--page-padding': `${theme.pagePadding}px`,
    '--content-max-width':
      contentMaxWidth > 0 ? `${contentMaxWidth}px` : 'none',
  };

  if (hasSafeCursor) {
    vars['--custom-cursor'] = `url('${theme.customCursorUrl.trim()}') 8 8, auto`;
  }

  let bgLayerStyle: CSSProperties | null = null;
  if (activeBgImage && isSafeMediaUrl(activeBgImage)) {
    bgLayerStyle = {
      backgroundImage: `url('${activeBgImage}')`,
      backgroundSize: bgSize,
      backgroundRepeat: bgRepeat,
      backgroundPosition: 'center center',
      opacity: Math.max(0, Math.min(1, bgOpacity)),
      ...(isInverted ? { filter: 'invert(1)' } : {}),
    };
  }

  return {
    cssVars: vars as CSSProperties,
    effectiveBg: bg,
    effectiveInk: ink,
    bgLayerStyle,
    bgFixed: theme.bgFixed,
    filterPreset,
    hideSidebar,
    hasCustomCursor: hasSafeCursor,
  };
}

const CUSTOM_CSS_STYLE_ID = 'bdb-custom-css';
const DEFAULT_FAVICON_HREF = '/favicon.svg';

/**
 * Syncs document-level chrome: `<link rel="icon">`, `<style id="bdb-custom-css">`,
 * and root background/ink colors so viewport overscroll matches the theme.
 */
export function syncDocumentChrome(
  theme: ResolvedSiteTheme,
  effectiveBg: string,
  effectiveInk: string,
): void {
  if (typeof document === 'undefined') return;

  document.documentElement.style.backgroundColor = effectiveBg;
  document.body.style.backgroundColor = effectiveBg;
  document.body.style.color = effectiveInk;

  // Favicon
  const desiredIcon =
    theme.faviconUrl && isSafeMediaUrl(theme.faviconUrl)
      ? theme.faviconUrl.trim()
      : DEFAULT_FAVICON_HREF;
  let iconLink = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  if (iconLink.getAttribute('href') !== desiredIcon) {
    iconLink.setAttribute('href', desiredIcon);
    if (desiredIcon.endsWith('.svg')) {
      iconLink.type = 'image/svg+xml';
    } else {
      iconLink.removeAttribute('type');
    }
  }

  // Custom CSS escape hatch
  const rawCss = theme.customCss?.trim() ?? '';
  const existingStyle = document.getElementById(CUSTOM_CSS_STYLE_ID);
  if (!rawCss) {
    existingStyle?.remove();
  } else {
    let styleEl = existingStyle as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = CUSTOM_CSS_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    if (styleEl.textContent !== rawCss) {
      styleEl.textContent = rawCss;
    }
  }
}
