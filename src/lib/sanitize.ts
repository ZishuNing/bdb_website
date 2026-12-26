import DOMPurify from 'dompurify';

const ALLOWED_IFRAME_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'player.vimeo.com',
  'player.bilibili.com',
]);

const ALLOWED_STYLE_PROPERTIES = new Set([
  'color',
  'background-color',
  'font-family',
  'font-size',
  'text-align',
  'width',
  'max-width',
  'height',
  'margin',
  'margin-left',
  'margin-right',
  'display',
  'letter-spacing',
  'line-height',
  'padding',
  'border',
  'border-style',
  'border-color',
  'border-width',
  'border-radius',
  'filter',
  'opacity',
  'aspect-ratio',
  'grid-template-columns',
  'gap',
  'text-transform',
  'font-weight',
  'font-style',
  'font-variant',
  'text-decoration',
  'vertical-align',
  'object-fit',
  'white-space',
  'word-break',
  'box-sizing',
]);

const ALLOWED_TAGS = [
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'mark',
  'span',
  'sup',
  'sub',
  'a',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'pre',
  'code',
  'div',
  'figure',
  'figcaption',
  'details',
  'summary',
  'audio',
  'source',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'iframe',
];

const ALLOWED_ATTR = [
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'title',
  'type',
  'width',
  'height',
  'style',
  'class',
  'open',
  'controls',
  'loop',
  'preload',
  'colspan',
  'rowspan',
  'data-youtube-video',
  'data-video-embed',
  'data-provider',
  'data-align',
  'data-width',
  'data-color',
  'data-columns',
  'data-ratio',
  'data-box',
  'data-box-border',
  'data-box-bg',
  'data-box-pad',
  'data-filter',
  'data-border',
  'data-aspect',
  'data-caption',
  'data-audio-title',
  'allow',
  'allowfullscreen',
  'frameborder',
  'scrolling',
  'referrerpolicy',
  'loading',
];

function normalizeAllowedIframeSrc(rawSrc: string): string | null {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;

  const candidate = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeAllowedAudioSrc(rawSrc: string): string | null {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith('/api/media?') ||
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/uploads/')
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeInlineStyle(rawStyle: string): string {
  const safeDeclarations: string[] = [];
  for (const part of rawStyle.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const value = part.slice(colonIdx + 1).trim();
    if (!prop || !value) continue;
    if (!ALLOWED_STYLE_PROPERTIES.has(prop)) continue;
    if (/url\s*\(|expression\s*\(|javascript:|@import/i.test(value)) continue;
    safeDeclarations.push(`${prop}: ${value}`);
  }
  return safeDeclarations.join('; ');
}

let hooksInstalled = false;

function ensureSanitizerHooks(): void {
  if (hooksInstalled || typeof window === 'undefined') return;
  hooksInstalled = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (!(node instanceof Element)) return;

    const tag = node.tagName.toLowerCase();

    if (tag === 'iframe') {
      const src = node.getAttribute('src') ?? '';
      const safeSrc = normalizeAllowedIframeSrc(src);
      if (!safeSrc) {
        node.remove();
        return;
      }
      node.setAttribute('src', safeSrc);
      node.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      node.setAttribute('loading', 'lazy');
      node.setAttribute(
        'allow',
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
      );
      node.setAttribute('allowfullscreen', 'true');
    }

    if (tag === 'source') {
      const src = node.getAttribute('src') ?? '';
      const safeSrc = normalizeAllowedAudioSrc(src);
      if (!safeSrc) {
        node.remove();
        return;
      }
      node.setAttribute('src', safeSrc);
    }

    if (tag === 'audio') {
      if (node.hasAttribute('src')) {
        const safeSrc = normalizeAllowedAudioSrc(node.getAttribute('src') ?? '');
        if (safeSrc) {
          node.setAttribute('src', safeSrc);
        } else {
          node.removeAttribute('src');
        }
      }
      node.setAttribute('controls', '');
    }

    if (tag === 'a') {
      const target = node.getAttribute('target');
      if (target === '_blank') {
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }

    if (node.hasAttribute('style')) {
      const cleaned = sanitizeInlineStyle(node.getAttribute('style') ?? '');
      if (cleaned) {
        node.setAttribute('style', cleaned);
      } else {
        node.removeAttribute('style');
      }
    }
  });
}

export function sanitizeArchiveHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';
  ensureSanitizerHooks();

  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ['target', 'allowfullscreen', 'frameborder', 'scrolling'],
  });
}
