import { Extension, Node, mergeAttributes } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import FontFamily from '@tiptap/extension-font-family';
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import Placeholder from '@tiptap/extension-placeholder';

export type ImageWidth = '25%' | '50%' | '75%' | '100%';
export type ImageAlign = 'left' | 'center' | 'right';
export type VideoProvider = 'vimeo' | 'bilibili';

export const IMAGE_WIDTHS: readonly ImageWidth[] = ['25%', '50%', '75%', '100%'];
export const IMAGE_ALIGNS: readonly ImageAlign[] = ['left', 'center', 'right'];
export const FONT_SIZES = ['11px', '12px', '14px', '16px', '20px', '24px'] as const;

export const FONT_FAMILIES = [
  { label: 'Mono', value: '"Courier New", Courier, monospace' },
  { label: 'Sans', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Serif', value: 'Georgia, "Times New Roman", serif' },
] as const;

export const TEXT_COLOR_SWATCHES = [
  { label: 'Black', value: '#000000' },
  { label: 'Charcoal', value: '#555555' },
  { label: 'Archive Grey', value: '#999999' },
  { label: 'Link Blue', value: '#0000ee' },
  { label: 'Crimson', value: '#b00020' },
  { label: 'Forest', value: '#1b5e20' },
] as const;

export const HIGHLIGHT_SWATCHES = [
  { label: 'Yellow', value: '#fff59d' },
  { label: 'Grey', value: '#ececec' },
] as const;

export const ACCEPTED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
] as const;

export const ACCEPTED_IMAGE_ATTR = ACCEPTED_IMAGE_MIME_TYPES.join(',');
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (fontSize: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    videoEmbed: {
      setVideoEmbed: (options: { src: string; provider: VideoProvider }) => ReturnType;
    };
  }
}

function normalizeImageWidth(raw: unknown): ImageWidth {
  if (raw === '25%' || raw === '50%' || raw === '75%' || raw === '100%') {
    return raw;
  }
  return '100%';
}

function normalizeImageAlign(raw: unknown): ImageAlign {
  if (raw === 'left' || raw === 'center' || raw === 'right') {
    return raw;
  }
  return 'left';
}

export function buildImageStyle(width: ImageWidth, align: ImageAlign): string {
  const margin =
    align === 'center'
      ? '0.75em auto'
      : align === 'right'
        ? '0.75em 0 0.75em auto'
        : '0.75em auto 0.75em 0';
  return `width: ${width}; max-width: 100%; height: auto; display: block; margin: ${margin};`;
}

/**
 * Custom FontSize attribute layered onto TipTap's TextStyle mark.
 */
export const FontSize = Extension.create({
  name: 'fontSize',

  addOptions() {
    return {
      types: ['textStyle'],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.fontSize ? element.style.fontSize.replace(/['"]+/g, '') : null,
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes.fontSize || typeof attributes.fontSize !== 'string') {
                return {};
              }
              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontSize:
        (fontSize: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize }).run(),
      unsetFontSize:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run(),
    };
  },
});

/**
 * ArchiveImage extends @tiptap/extension-image with width & alignment attributes
 * rendered as clean inline styles + data attributes so Editor and ContentViewer match identically.
 */
export const ArchiveImage = Image.extend({
  inline: false,
  group: 'block',
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '100%' as ImageWidth,
        parseHTML: (element: HTMLElement) =>
          normalizeImageWidth(element.getAttribute('data-width') || element.style.width),
        renderHTML: () => ({}),
      },
      align: {
        default: 'left' as ImageAlign,
        parseHTML: (element: HTMLElement) => {
          const dataAlign = element.getAttribute('data-align');
          if (dataAlign) return normalizeImageAlign(dataAlign);
          const ml = element.style.marginLeft;
          const mr = element.style.marginRight;
          if (ml === 'auto' && mr === 'auto') return 'center';
          if (ml === 'auto') return 'right';
          return 'left';
        },
        renderHTML: () => ({}),
      },
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const width = normalizeImageWidth(node.attrs.width);
    const align = normalizeImageAlign(node.attrs.align);
    const rest: Record<string, unknown> = { ...HTMLAttributes };
    delete rest.width;
    delete rest.align;
    delete rest.style;

    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, rest, {
        class: 'bdb-image',
        'data-width': width,
        'data-align': align,
        style: buildImageStyle(width, align),
      }),
    ];
  },
});

/**
 * Minimal block node for Vimeo and Bilibili iframe embeds.
 * Output matches ContentViewer's `.bdb-video-embed` responsive 16:9 wrapper and DOMPurify allowlist.
 */
export const VideoEmbed = Node.create({
  name: 'videoEmbed',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      provider: {
        default: 'vimeo' as VideoProvider,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-video-embed]',
        getAttrs: (dom) => {
          if (!(dom instanceof HTMLElement)) return false;
          const iframe = dom.querySelector('iframe');
          const src = iframe?.getAttribute('src') ?? null;
          if (!src || !isAllowedVideoEmbedSrc(src)) {
            return false;
          }
          const rawProvider = dom.getAttribute('data-provider');
          const provider: VideoProvider =
            rawProvider === 'bilibili' || src.includes('player.bilibili.com')
              ? 'bilibili'
              : 'vimeo';
          return { src, provider };
        },
      },
    ];
  },

  renderHTML({ node }) {
    const src = typeof node.attrs.src === 'string' ? node.attrs.src : '';
    const provider: VideoProvider = node.attrs.provider === 'bilibili' ? 'bilibili' : 'vimeo';

    return [
      'div',
      {
        class: 'bdb-video-embed',
        'data-video-embed': '',
        'data-provider': provider,
      },
      [
        'iframe',
        {
          src,
          frameborder: '0',
          allowfullscreen: 'true',
          allow:
            'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
          loading: 'lazy',
          scrolling: 'no',
        },
      ],
    ];
  },

  addCommands() {
    return {
      setVideoEmbed:
        (options) =>
        ({ commands }) => {
          if (!isAllowedVideoEmbedSrc(options.src)) {
            return false;
          }
          return commands.insertContent({
            type: this.name,
            attrs: {
              src: options.src,
              provider: options.provider,
            },
          });
        },
    };
  },
});

export type ParsedVideoUrl =
  | { kind: 'youtube'; src: string; start: number }
  | { kind: 'embed'; provider: VideoProvider; src: string }
  | { kind: 'invalid'; error: string };

function isAllowedVideoEmbedSrc(src: string): boolean {
  try {
    const url = new URL(src);
    if (url.protocol !== 'https:') return false;
    return url.hostname === 'player.vimeo.com' || url.hostname === 'player.bilibili.com';
  } catch {
    return false;
  }
}

/**
 * Parse YouTube time parameter (`7`, `7s`, `1m30s`, `1h2m3s`) into integer seconds.
 */
export function parseTimeToSeconds(raw: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number.parseInt(trimmed, 10));
  }
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(trimmed);
  if (!match || (!match[1] && !match[2] && !match[3])) {
    return 0;
  }
  const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
  const minutes = match[2] ? Number.parseInt(match[2], 10) : 0;
  const seconds = match[3] ? Number.parseInt(match[3], 10) : 0;
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Unified video URL parser supporting YouTube (watch, youtu.be, shorts, embed, live + t=/start=),
 * Vimeo, and Bilibili BV links.
 */
export function parseVideoUrl(rawInput: string): ParsedVideoUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'invalid', error: 'Enter a YouTube, Vimeo, or Bilibili URL.' };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return { kind: 'invalid', error: 'Invalid URL format.' };
  }

  const host = url.hostname.toLowerCase();

  // 1. YouTube
  if (
    host === 'youtu.be' ||
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let videoId: string | null = null;
    const segments = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      videoId = segments[0] ?? null;
    } else if (segments[0] === 'watch' || url.searchParams.has('v')) {
      videoId = url.searchParams.get('v');
    } else if (
      (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live') &&
      segments[1]
    ) {
      videoId = segments[1];
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return { kind: 'invalid', error: 'Could not extract a valid YouTube video ID.' };
    }

    const hashTime = url.hash ? new URLSearchParams(url.hash.replace(/^#/, '')).get('t') : null;
    const start = parseTimeToSeconds(
      url.searchParams.get('t') || url.searchParams.get('start') || hashTime,
    );

    return {
      kind: 'youtube',
      src: `https://www.youtube.com/watch?v=${videoId}`,
      start,
    };
  }

  // 2. Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const segments = url.pathname.split('/').filter(Boolean);
    let videoId: string | null = null;
    let hashParam: string | null = url.searchParams.get('h');

    if (host === 'player.vimeo.com' && segments[0] === 'video' && segments[1]) {
      videoId = segments[1];
    } else {
      for (let i = 0; i < segments.length; i += 1) {
        if (/^\d+$/.test(segments[i])) {
          videoId = segments[i];
          if (!hashParam && segments[i + 1] && /^[a-zA-Z0-9]+$/.test(segments[i + 1])) {
            hashParam = segments[i + 1];
          }
          break;
        }
      }
    }

    if (!videoId || !/^\d+$/.test(videoId)) {
      return { kind: 'invalid', error: 'Could not extract a valid Vimeo video ID.' };
    }

    const embedSrc = hashParam
      ? `https://player.vimeo.com/video/${videoId}?h=${encodeURIComponent(hashParam)}`
      : `https://player.vimeo.com/video/${videoId}`;

    return {
      kind: 'embed',
      provider: 'vimeo',
      src: embedSrc,
    };
  }

  // 3. Bilibili
  if (
    host === 'bilibili.com' ||
    host === 'www.bilibili.com' ||
    host === 'm.bilibili.com' ||
    host === 'player.bilibili.com'
  ) {
    let bvid = url.searchParams.get('bvid');
    if (!bvid) {
      const match = /\/video\/(BV[0-9A-Za-z]+)/i.exec(url.pathname);
      if (match) {
        bvid = match[1];
      }
    }

    if (!bvid || !/^BV[0-9A-Za-z]{6,}$/.test(bvid)) {
      return {
        kind: 'invalid',
        error: 'Could not extract a Bilibili BV ID (e.g. bilibili.com/video/BV...).',
      };
    }

    const params = new URLSearchParams({
      bvid,
      high_quality: '1',
      autoplay: '0',
    });

    const page = url.searchParams.get('p');
    if (page && /^\d+$/.test(page)) {
      params.set('p', page);
    }

    const time = parseTimeToSeconds(url.searchParams.get('t'));
    if (time > 0) {
      params.set('t', String(time));
    }

    return {
      kind: 'embed',
      provider: 'bilibili',
      src: `https://player.bilibili.com/player.html?${params.toString()}`,
    };
  }

  return {
    kind: 'invalid',
    error: 'Unsupported host. Use a YouTube, Vimeo, or Bilibili URL.',
  };
}

/**
 * Normalize a user-typed link or image URL (adds https:// for bare domains while allowing relative/mailto).
 */
export function normalizeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    /^(https?:|mailto:|tel:)/i.test(trimmed)
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function createEditorExtensions() {
  return [
    StarterKit.configure({
      heading: {
        levels: [1, 2, 3],
      },
    }),
    Underline,
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    Highlight.configure({
      multicolor: true,
    }),
    TextAlign.configure({
      types: ['heading', 'paragraph'],
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      linkOnPaste: true,
      HTMLAttributes: {
        target: '_blank',
        rel: 'noopener noreferrer nofollow',
      },
    }),
    ArchiveImage.configure({
      allowBase64: false,
    }),
    Youtube.configure({
      controls: true,
      nocookie: false,
      allowFullscreen: true,
      width: 640,
      height: 360,
    }),
    VideoEmbed,
    Placeholder.configure({
      placeholder: 'Write archive entry, paste or drop images/GIFs, or embed video...',
    }),
  ];
}
