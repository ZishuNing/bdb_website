import { Extension, Node, mergeAttributes } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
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

export type ImageAlign = 'left' | 'center' | 'right';
export type ImageBorder = 'none' | 'solid' | 'frame';
export type ImageFilter = 'none' | 'grayscale' | 'invert' | 'contrast';
export type VideoProvider = 'vimeo' | 'bilibili';
export type VideoAspect = '16-9' | '4-3' | '1-1' | '9-16';
export type ColumnsRatio = '1-1' | '2-1' | '1-2' | '1-1-1';
export type BoxBorder = 'solid' | 'dashed' | 'double' | 'none';
export type BoxBg = 'none' | 'subtle' | 'invert';
export type BoxPad = 'sm' | 'md' | 'lg';

export const IMAGE_WIDTH_PRESETS = [15, 25, 50, 75, 100] as const;
export const IMAGE_ALIGNS: readonly ImageAlign[] = ['left', 'center', 'right'];
export const IMAGE_BORDERS: readonly { value: ImageBorder; label: string }[] = [
  { value: 'none', label: '无' },
  { value: 'solid', label: '细线' },
  { value: 'frame', label: '画框' },
];
export const IMAGE_FILTERS: readonly { value: ImageFilter; label: string }[] = [
  { value: 'none', label: '原图' },
  { value: 'grayscale', label: '黑白' },
  { value: 'invert', label: '反色' },
  { value: 'contrast', label: '高对比' },
];

export const VIDEO_ASPECTS: readonly { value: VideoAspect; label: string }[] = [
  { value: '16-9', label: '16:9' },
  { value: '4-3', label: '4:3' },
  { value: '1-1', label: '1:1' },
  { value: '9-16', label: '9:16' },
];

export const COLUMNS_RATIOS: readonly { value: ColumnsRatio; label: string }[] = [
  { value: '1-1', label: '1:1' },
  { value: '2-1', label: '2:1' },
  { value: '1-2', label: '1:2' },
  { value: '1-1-1', label: '1:1:1' },
];

export const BOX_BORDERS: readonly { value: BoxBorder; label: string }[] = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'double', label: '双线' },
  { value: 'none', label: '无' },
];

export const BOX_BGS: readonly { value: BoxBg; label: string }[] = [
  { value: 'none', label: '透明' },
  { value: 'subtle', label: '浅灰' },
  { value: 'invert', label: '黑底反白' },
];

export const BOX_PADS: readonly { value: BoxPad; label: string }[] = [
  { value: 'sm', label: '紧凑' },
  { value: 'md', label: '标准' },
  { value: 'lg', label: '宽松' },
];

export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 200;
export const FONT_SIZE_PRESETS = [
  10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80, 96, 120,
] as const;

export const LINE_HEIGHT_OPTIONS = ['1.0', '1.2', '1.4', '1.6', '1.8', '2.2'] as const;
export const LETTER_SPACING_OPTIONS = [
  '-0.04em',
  '0em',
  '0.05em',
  '0.1em',
  '0.2em',
  '0.35em',
] as const;

export const TEXT_COLOR_SWATCHES = [
  { label: '黑色', value: '#000000' },
  { label: '深灰', value: '#555555' },
  { label: '归档灰', value: '#999999' },
  { label: '链接蓝', value: '#0000ee' },
  { label: '深红', value: '#b00020' },
  { label: '墨绿', value: '#1b5e20' },
] as const;

export const HIGHLIGHT_SWATCHES = [
  { label: '荧光黄', value: '#fff59d' },
  { label: '归档灰', value: '#ececec' },
] as const;

export const ACCEPTED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
] as const;

export const ACCEPTED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
] as const;

export const ACCEPTED_IMAGE_ATTR = ACCEPTED_IMAGE_MIME_TYPES.join(',');
export const ACCEPTED_AUDIO_ATTR = '.mp3,.ogg,.wav,.webm,audio/mpeg,audio/ogg,audio/wav,audio/webm';
export const ACCEPTED_FONT_ATTR = '.woff2,.ttf,.otf,font/woff2,font/ttf,font/otf';
export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (fontSize: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
    letterSpacing: {
      setLetterSpacing: (letterSpacing: string) => ReturnType;
      unsetLetterSpacing: () => ReturnType;
    };
    lineHeight: {
      setLineHeight: (lineHeight: string) => ReturnType;
      unsetLineHeight: () => ReturnType;
    };
    videoEmbed: {
      setVideoEmbed: (options: {
        src: string;
        provider: VideoProvider;
        aspect?: VideoAspect;
      }) => ReturnType;
    };
    insertParagraphAfter: {
      insertParagraphAfter: () => ReturnType;
    };
    columnsBlock: {
      insertColumns: (ratio?: ColumnsRatio) => ReturnType;
      setColumnsRatio: (ratio: ColumnsRatio) => ReturnType;
      removeColumnsBlock: () => ReturnType;
    };
    boxBlock: {
      insertBoxBlock: (attrs?: {
        border?: BoxBorder;
        bg?: BoxBg;
        pad?: BoxPad;
      }) => ReturnType;
      updateBoxBlock: (attrs: {
        border?: BoxBorder;
        bg?: BoxBg;
        pad?: BoxPad;
      }) => ReturnType;
      unwrapBoxBlock: () => ReturnType;
    };
    detailsBlock: {
      insertDetailsBlock: () => ReturnType;
      removeDetailsBlock: () => ReturnType;
    };
    audioBlock: {
      setAudioBlock: (options: { src: string; title?: string }) => ReturnType;
    };
  }
}

export function parseImageWidthPct(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.min(100, Math.max(10, Math.round(raw)));
  }
  if (typeof raw === 'string') {
    const match = /^(\d+(?:\.\d+)?)%?$/.exec(raw.trim());
    if (match) {
      const parsed = Number.parseFloat(match[1]);
      if (Number.isFinite(parsed)) {
        return Math.min(100, Math.max(10, Math.round(parsed)));
      }
    }
  }
  return 100;
}

export function normalizeImageWidth(raw: unknown): string {
  return `${parseImageWidthPct(raw)}%`;
}

function normalizeImageAlign(raw: unknown): ImageAlign {
  if (raw === 'left' || raw === 'center' || raw === 'right') {
    return raw;
  }
  return 'left';
}

function normalizeImageBorder(raw: unknown): ImageBorder {
  if (raw === 'solid' || raw === 'frame') {
    return raw;
  }
  return 'none';
}

function normalizeImageFilter(raw: unknown): ImageFilter {
  if (raw === 'grayscale' || raw === 'invert' || raw === 'contrast') {
    return raw;
  }
  return 'none';
}

export function normalizeVideoAspect(raw: unknown): VideoAspect {
  if (raw === '4-3' || raw === '1-1' || raw === '9-16') {
    return raw;
  }
  return '16-9';
}

function normalizeColumnsRatio(raw: unknown): ColumnsRatio {
  if (raw === '2-1' || raw === '1-2' || raw === '1-1-1') {
    return raw;
  }
  return '1-1';
}

function normalizeBoxBorder(raw: unknown): BoxBorder {
  if (raw === 'dashed' || raw === 'double' || raw === 'none') {
    return raw;
  }
  return 'solid';
}

function normalizeBoxBg(raw: unknown): BoxBg {
  if (raw === 'subtle' || raw === 'invert') {
    return raw;
  }
  return 'none';
}

function normalizeBoxPad(raw: unknown): BoxPad {
  if (raw === 'sm' || raw === 'lg') {
    return raw;
  }
  return 'md';
}

export function buildImageStyle(width: string, align: ImageAlign): string {
  const safeWidth = normalizeImageWidth(width);
  const margin =
    align === 'center'
      ? '0.75em auto'
      : align === 'right'
        ? '0.75em 0 0.75em auto'
        : '0.75em auto 0.75em 0';
  return `width: ${safeWidth}; max-width: 100%; height: auto; display: block; margin: ${margin};`;
}

/** Find the nearest ancestor node of `nodeName` containing the current selection. */
function findAncestorNode(
  state: Editor['state'],
  nodeName: string,
): { pos: number; depth: number; node: ReturnType<Editor['state']['selection']['$from']['node']> } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d -= 1) {
    const candidate = $from.node(d);
    if (candidate.type.name === nodeName) {
      return {
        pos: $from.before(d),
        depth: d,
        node: candidate,
      };
    }
  }
  return null;
}

/**
 * Utility extension providing `insertParagraphAfter()` so users can always escape
 * container blocks (Columns, Box, Details) cleanly even when they are the last block.
 */
export const BlockEscape = Extension.create({
  name: 'blockEscape',

  addCommands() {
    return {
      insertParagraphAfter:
        () =>
        ({ state, tr, dispatch }) => {
          const found =
            findAncestorNode(state, 'columnsBlock') ??
            findAncestorNode(state, 'boxBlock') ??
            findAncestorNode(state, 'detailsBlock');
          if (!found) return false;
          const insertPos = found.pos + found.node.nodeSize;
          if (!dispatch) return true;
          const para = state.schema.nodes.paragraph.create();
          tr.insert(insertPos, para);
          tr.setSelection(TextSelection.near(tr.doc.resolve(insertPos + 1)));
          tr.scrollIntoView();
          dispatch(tr);
          return true;
        },
    };
  },
});

/**
 * Custom FontSize attribute layered onto TipTap's TextStyle mark (supports 8px–200px).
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
 * Custom LetterSpacing attribute layered onto TipTap's TextStyle mark.
 */
export const LetterSpacing = Extension.create({
  name: 'letterSpacing',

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
          letterSpacing: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.letterSpacing
                ? element.style.letterSpacing.replace(/['"]+/g, '')
                : null,
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes.letterSpacing || typeof attributes.letterSpacing !== 'string') {
                return {};
              }
              return {
                style: `letter-spacing: ${attributes.letterSpacing}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setLetterSpacing:
        (letterSpacing: string) =>
        ({ chain }) =>
          chain().setMark('textStyle', { letterSpacing }).run(),
      unsetLetterSpacing:
        () =>
        ({ chain }) =>
          chain().setMark('textStyle', { letterSpacing: null }).removeEmptyTextStyle().run(),
    };
  },
});

/**
 * Custom LineHeight attribute layered onto paragraph & heading block nodes.
 */
export const LineHeight = Extension.create({
  name: 'lineHeight',

  addOptions() {
    return {
      types: ['paragraph', 'heading'],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element: HTMLElement) =>
              element.style.lineHeight ? element.style.lineHeight.replace(/['"]+/g, '') : null,
            renderHTML: (attributes: Record<string, unknown>) => {
              if (!attributes.lineHeight || typeof attributes.lineHeight !== 'string') {
                return {};
              }
              return {
                style: `line-height: ${attributes.lineHeight}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setLineHeight:
        (lineHeight: string) =>
        ({ commands }) =>
          this.options.types.every((type: string) =>
            commands.updateAttributes(type, { lineHeight }),
          ),
      unsetLineHeight:
        () =>
        ({ commands }) =>
          this.options.types.every((type: string) =>
            commands.resetAttributes(type, 'lineHeight'),
          ),
    };
  },
});

/**
 * ArchiveImage extends @tiptap/extension-image with continuous percentage width (10%-100%),
 * alignment, border preset, and filter preset rendered cleanly into inline styles + data attrs.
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
        default: '100%',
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
      border: {
        default: 'none' as ImageBorder,
        parseHTML: (element: HTMLElement) =>
          normalizeImageBorder(element.getAttribute('data-border')),
        renderHTML: () => ({}),
      },
      filter: {
        default: 'none' as ImageFilter,
        parseHTML: (element: HTMLElement) =>
          normalizeImageFilter(element.getAttribute('data-filter')),
        renderHTML: () => ({}),
      },
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const width = normalizeImageWidth(node.attrs.width);
    const align = normalizeImageAlign(node.attrs.align);
    const border = normalizeImageBorder(node.attrs.border);
    const filter = normalizeImageFilter(node.attrs.filter);

    const rest: Record<string, unknown> = { ...HTMLAttributes };
    delete rest.width;
    delete rest.align;
    delete rest.border;
    delete rest.filter;
    delete rest.style;

    const attrs: Record<string, unknown> = {
      class: 'bdb-image',
      'data-width': width,
      'data-align': align,
      style: buildImageStyle(width, align),
    };

    if (border !== 'none') {
      attrs['data-border'] = border;
    }
    if (filter !== 'none') {
      attrs['data-filter'] = filter;
    }

    return ['img', mergeAttributes(this.options.HTMLAttributes, rest, attrs)];
  },
});

/**
 * Extended YouTube node supporting `aspect` (`data-aspect="16-9" | "4-3" | "1-1" | "9-16"`).
 */
export const ArchiveYoutube = Youtube.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      aspect: {
        default: '16-9' as VideoAspect,
        parseHTML: (element: HTMLElement) =>
          normalizeVideoAspect(
            element.closest('[data-youtube-video]')?.getAttribute('data-aspect') ??
              element.getAttribute('data-aspect'),
          ),
        renderHTML: () => ({}),
      },
      start: {
        default: 0,
        parseHTML: (element: HTMLElement) => {
          const rawStart = element.getAttribute('start');
          if (rawStart && /^\d+$/.test(rawStart)) {
            return Number.parseInt(rawStart, 10);
          }
          const src = element.getAttribute('src');
          if (src) {
            try {
              const url = new URL(src);
              const t = url.searchParams.get('start') ?? url.searchParams.get('t');
              return parseTimeToSeconds(t);
            } catch {
              return 0;
            }
          }
          return 0;
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-youtube-video] iframe',
        getAttrs: (node) => {
          if (!(node instanceof HTMLElement)) return false;
          const wrapper = node.closest('[data-youtube-video]');
          return {
            aspect: normalizeVideoAspect(
              wrapper?.getAttribute('data-aspect') ?? node.getAttribute('data-aspect'),
            ),
          };
        },
      },
    ];
  },

  addCommands() {
    return {
      ...this.parent?.(),
      setYoutubeVideo:
        (options) =>
        ({ commands }) => {
          if (!options.src || !YOUTUBE_URL_RE.test(options.src)) return false;
          return commands.insertContent([
            {
              type: this.name,
              attrs: options,
            },
            { type: 'paragraph' },
          ]);
        },
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const aspect = normalizeVideoAspect(node.attrs.aspect);
    // Strip aspect from HTMLAttributes passed to parent so iframe doesn't receive it
    const cleanAttrs: Record<string, unknown> = { ...HTMLAttributes };
    delete cleanAttrs.aspect;
    delete cleanAttrs['data-aspect'];

    const parentResult = this.parent?.({ node, HTMLAttributes: cleanAttrs });
    if (Array.isArray(parentResult) && parentResult.length >= 2) {
      const wrapperAttrs: Record<string, unknown> =
        typeof parentResult[1] === 'object' && parentResult[1] !== null
          ? { ...(parentResult[1] as Record<string, unknown>) }
          : { 'data-youtube-video': '' };
      if (aspect !== '16-9') {
        wrapperAttrs['data-aspect'] = aspect;
      }
      return [parentResult[0], wrapperAttrs, ...parentResult.slice(2)];
    }
    return parentResult ?? ['div', { 'data-youtube-video': '' }];
  },
});

/**
 * Minimal block node for Vimeo and Bilibili iframe embeds with aspect ratio support.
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
      aspect: {
        default: '16-9' as VideoAspect,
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
          const aspect = normalizeVideoAspect(dom.getAttribute('data-aspect'));
          return { src, provider, aspect };
        },
      },
    ];
  },

  renderHTML({ node }) {
    const src = typeof node.attrs.src === 'string' ? node.attrs.src : '';
    const provider: VideoProvider = node.attrs.provider === 'bilibili' ? 'bilibili' : 'vimeo';
    const aspect = normalizeVideoAspect(node.attrs.aspect);

    const wrapperAttrs: Record<string, string> = {
      class: 'bdb-video-embed',
      'data-video-embed': '',
      'data-provider': provider,
    };
    if (aspect !== '16-9') {
      wrapperAttrs['data-aspect'] = aspect;
    }

    return [
      'div',
      wrapperAttrs,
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
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                src: options.src,
                provider: options.provider,
                aspect: normalizeVideoAspect(options.aspect),
              },
            },
            { type: 'paragraph' },
          ]);
        },
    };
  },
});

/**
 * Multi-column cell (`<div class="bdb-col">`).
 */
export const ColumnCell = Node.create({
  name: 'columnCell',
  content: 'block+',
  isolating: true,
  defining: true,

  parseHTML() {
    return [{ tag: 'div.bdb-col' }];
  },

  renderHTML() {
    return ['div', { class: 'bdb-col' }, 0];
  },
});

/**
 * Multi-column container (`<div class="bdb-columns" data-columns="2|3" data-ratio="...">`).
 */
export const ColumnsBlock = Node.create({
  name: 'columnsBlock',
  group: 'block',
  content: 'columnCell{2,3}',
  isolating: true,
  defining: true,

  addAttributes() {
    return {
      columns: {
        default: '2',
        parseHTML: (element: HTMLElement) =>
          element.getAttribute('data-columns') === '3' ? '3' : '2',
      },
      ratio: {
        default: '1-1' as ColumnsRatio,
        parseHTML: (element: HTMLElement) => {
          const raw = element.getAttribute('data-ratio');
          if (raw) return normalizeColumnsRatio(raw);
          return element.getAttribute('data-columns') === '3' ? '1-1-1' : '1-1';
        },
      },
    };
  },

  parseHTML() {
    return [
      { tag: 'div.bdb-columns[data-columns]' },
      { tag: 'div[data-columns]' },
    ];
  },

  renderHTML({ node }) {
    const ratio = normalizeColumnsRatio(node.attrs.ratio);
    const columns = ratio === '1-1-1' ? '3' : '2';
    return [
      'div',
      {
        class: 'bdb-columns',
        'data-columns': columns,
        'data-ratio': ratio,
      },
      0,
    ];
  },

  addCommands() {
    return {
      insertColumns:
        (ratio: ColumnsRatio = '1-1') =>
        ({ commands }) => {
          const safeRatio = normalizeColumnsRatio(ratio);
          const count = safeRatio === '1-1-1' ? 3 : 2;
          const cells = Array.from({ length: count }, () => ({
            type: 'columnCell',
            content: [{ type: 'paragraph' }],
          }));
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                columns: String(count),
                ratio: safeRatio,
              },
              content: cells,
            },
            { type: 'paragraph' },
          ]);
        },

      setColumnsRatio:
        (ratio: ColumnsRatio) =>
        ({ state, tr, dispatch }) => {
          const found = findAncestorNode(state, this.name);
          if (!found) return false;
          const safeRatio = normalizeColumnsRatio(ratio);
          const targetCount = safeRatio === '1-1-1' ? 3 : 2;
          const currentCount = found.node.childCount;

          if (!dispatch) return true;

          const { schema } = state;
          const colType = schema.nodes.columnCell;
          const paraType = schema.nodes.paragraph;

          if (currentCount === targetCount) {
            tr.setNodeMarkup(found.pos, undefined, {
              ...found.node.attrs,
              columns: String(targetCount),
              ratio: safeRatio,
            });
            dispatch(tr);
            return true;
          }

          if (targetCount === 3 && currentCount === 2) {
            const newCell = colType.create(null, paraType.create());
            const nextChildren = [found.node.child(0), found.node.child(1), newCell];
            const replacement = found.node.type.create(
              { columns: '3', ratio: '1-1-1' },
              nextChildren,
            );
            tr.replaceWith(found.pos, found.pos + found.node.nodeSize, replacement);
            dispatch(tr);
            return true;
          }

          if (targetCount === 2 && currentCount === 3) {
            const cell0 = found.node.child(0);
            const cell1 = found.node.child(1);
            const cell2 = found.node.child(2);
            const cell2HasContent = cell2.textContent.trim().length > 0 || cell2.childCount > 1;
            const mergedCell1 = cell2HasContent
              ? colType.create(null, cell1.content.append(cell2.content))
              : cell1;
            const replacement = found.node.type.create(
              { columns: '2', ratio: safeRatio },
              [cell0, mergedCell1],
            );
            tr.replaceWith(found.pos, found.pos + found.node.nodeSize, replacement);
            dispatch(tr);
            return true;
          }

          return false;
        },

      removeColumnsBlock:
        () =>
        ({ state, tr, dispatch }) => {
          const found = findAncestorNode(state, this.name);
          if (!found) return false;
          if (dispatch) {
            tr.delete(found.pos, found.pos + found.node.nodeSize);
            dispatch(tr);
          }
          return true;
        },
    };
  },
});

/**
 * Archive Box / Bordered Container (`<div class="bdb-box" data-box="" ...>`).
 */
export const BoxBlock = Node.create({
  name: 'boxBlock',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      border: {
        default: 'solid' as BoxBorder,
        parseHTML: (element: HTMLElement) =>
          normalizeBoxBorder(element.getAttribute('data-box-border')),
      },
      bg: {
        default: 'none' as BoxBg,
        parseHTML: (element: HTMLElement) =>
          normalizeBoxBg(element.getAttribute('data-box-bg')),
      },
      pad: {
        default: 'md' as BoxPad,
        parseHTML: (element: HTMLElement) =>
          normalizeBoxPad(element.getAttribute('data-box-pad')),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div.bdb-box[data-box]' }, { tag: 'div[data-box]' }];
  },

  renderHTML({ node }) {
    return [
      'div',
      {
        class: 'bdb-box',
        'data-box': '',
        'data-box-border': normalizeBoxBorder(node.attrs.border),
        'data-box-bg': normalizeBoxBg(node.attrs.bg),
        'data-box-pad': normalizeBoxPad(node.attrs.pad),
      },
      0,
    ];
  },

  addCommands() {
    return {
      insertBoxBlock:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent([
            {
              type: this.name,
              attrs: {
                border: normalizeBoxBorder(attrs?.border),
                bg: normalizeBoxBg(attrs?.bg),
                pad: normalizeBoxPad(attrs?.pad),
              },
              content: [{ type: 'paragraph' }],
            },
            { type: 'paragraph' },
          ]),

      updateBoxBlock:
        (attrs) =>
        ({ state, tr, dispatch }) => {
          const found = findAncestorNode(state, this.name);
          if (!found) return false;
          if (dispatch) {
            tr.setNodeMarkup(found.pos, undefined, {
              ...found.node.attrs,
              ...(attrs.border !== undefined ? { border: normalizeBoxBorder(attrs.border) } : {}),
              ...(attrs.bg !== undefined ? { bg: normalizeBoxBg(attrs.bg) } : {}),
              ...(attrs.pad !== undefined ? { pad: normalizeBoxPad(attrs.pad) } : {}),
            });
            dispatch(tr);
          }
          return true;
        },

      unwrapBoxBlock:
        () =>
        ({ state, tr, dispatch }) => {
          const found = findAncestorNode(state, this.name);
          if (!found) return false;
          if (!dispatch) return true;
          const prevPos = found.pos;
          tr.replaceWith(found.pos, found.pos + found.node.nodeSize, found.node.content);
          const safePos = Math.min(prevPos + 1, tr.doc.content.size);
          tr.setSelection(TextSelection.near(tr.doc.resolve(safePos)));
          dispatch(tr);
          return true;
        },
    };
  },
});

/**
 * Details Summary (`<summary class="bdb-details-summary">`).
 */
export const DetailsSummary = Node.create({
  name: 'detailsSummary',
  content: 'inline*',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'summary.bdb-details-summary' }, { tag: 'summary' }];
  },

  renderHTML() {
    return ['summary', { class: 'bdb-details-summary' }, 0];
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { state } = this.editor;
        const foundSummary = findAncestorNode(state, this.name);
        if (!foundSummary) return false;
        const foundDetails = findAncestorNode(state, 'detailsBlock');
        if (!foundDetails) return false;
        // Move cursor into the start of the sibling detailsContent block
        const bodyPos = foundSummary.pos + foundSummary.node.nodeSize + 2;
        if (bodyPos < state.doc.content.size) {
          this.editor.commands.setTextSelection(bodyPos);
          return true;
        }
        return false;
      },
    };
  },
});

/**
 * Details Body (`<div class="bdb-details-body">`).
 */
export const DetailsContent = Node.create({
  name: 'detailsContent',
  content: 'block+',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'div.bdb-details-body' }];
  },

  renderHTML() {
    return ['div', { class: 'bdb-details-body' }, 0];
  },
});

/**
 * Collapsible Details Drawer (`<details class="bdb-details" open>`).
 */
export const DetailsBlock = Node.create({
  name: 'detailsBlock',
  group: 'block',
  content: 'detailsSummary detailsContent',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: 'details.bdb-details' }, { tag: 'details' }];
  },

  renderHTML() {
    return ['details', { class: 'bdb-details', open: '' }, 0];
  },

  addCommands() {
    return {
      insertDetailsBlock:
        () =>
        ({ commands }) =>
          commands.insertContent([
            {
              type: this.name,
              content: [
                {
                  type: 'detailsSummary',
                  content: [{ type: 'text', text: '点击展开详情' }],
                },
                {
                  type: 'detailsContent',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: '在此输入折叠内容...' }],
                    },
                  ],
                },
              ],
            },
            { type: 'paragraph' },
          ]),

      removeDetailsBlock:
        () =>
        ({ state, tr, dispatch }) => {
          const found = findAncestorNode(state, this.name);
          if (!found) return false;
          if (dispatch) {
            tr.delete(found.pos, found.pos + found.node.nodeSize);
            dispatch(tr);
          }
          return true;
        },
    };
  },
});

export function isAllowedAudioSrc(rawSrc: string): boolean {
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/media') || trimmed.startsWith('/uploads/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Semantic Audio Player Block (`<div class="bdb-audio-block" data-audio-title="...">`).
 */
export const AudioBlock = Node.create({
  name: 'audioBlock',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      title: {
        default: '',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div.bdb-audio-block',
        getAttrs: (dom) => {
          if (!(dom instanceof HTMLElement)) return false;
          const audio = dom.querySelector('audio');
          const source = dom.querySelector('source');
          const src = audio?.getAttribute('src') ?? source?.getAttribute('src') ?? '';
          if (!src || !isAllowedAudioSrc(src)) return false;
          const title =
            dom.getAttribute('data-audio-title') ??
            dom.querySelector('.bdb-audio-caption')?.textContent?.trim() ??
            '';
          return { src, title };
        },
      },
    ];
  },

  renderHTML({ node }) {
    const src = typeof node.attrs.src === 'string' ? node.attrs.src : '';
    const title = typeof node.attrs.title === 'string' ? node.attrs.title.trim() : '';

    return [
      'div',
      {
        class: 'bdb-audio-block',
        'data-audio-title': title,
      },
      ['div', { class: 'bdb-audio-caption' }, title || '音频播放'],
      [
        'audio',
        {
          controls: '',
          preload: 'metadata',
          src,
        },
      ],
    ];
  },

  addCommands() {
    return {
      setAudioBlock:
        (options) =>
        ({ commands }) => {
          if (!isAllowedAudioSrc(options.src)) {
            return false;
          }
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                src: options.src,
                title: options.title?.trim() ?? '',
              },
            },
            { type: 'paragraph' },
          ]);
        },
    };
  },
});

export type ParsedVideoUrl =
  | { kind: 'youtube'; src: string; start: number }
  | { kind: 'embed'; provider: VideoProvider; src: string }
  | { kind: 'invalid'; error: string };

const YOUTUBE_URL_RE =
  /^https?:\/\/(?:(?:www|m)\.)?(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\//i;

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
    return { kind: 'invalid', error: '请输入 YouTube、Vimeo 或 Bilibili 视频链接。' };
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(withProtocol);
  } catch {
    return { kind: 'invalid', error: '链接格式无效，请检查后重试。' };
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
      return { kind: 'invalid', error: '无法识别有效的 YouTube 视频 ID。' };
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
      return { kind: 'invalid', error: '无法识别有效的 Vimeo 视频 ID。' };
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
        error: '无法识别有效的 Bilibili BV 号（例如 bilibili.com/video/BV...）。',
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
    error: '暂不支持该网站，请粘贴 YouTube、Vimeo 或 Bilibili 视频链接。',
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
    LetterSpacing,
    LineHeight,
    BlockEscape,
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
    ArchiveYoutube.configure({
      controls: true,
      nocookie: false,
      allowFullscreen: true,
      width: 640,
      height: 360,
    }),
    VideoEmbed,
    ColumnCell,
    ColumnsBlock,
    BoxBlock,
    DetailsSummary,
    DetailsContent,
    DetailsBlock,
    AudioBlock,
    Placeholder.configure({
      placeholder: '在此输入正文，或直接拖拽/粘贴图片与 GIF...',
    }),
  ];
}
