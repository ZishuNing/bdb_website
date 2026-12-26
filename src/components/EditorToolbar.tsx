import {
  useRef,
  useState,
  useEffect,
  type ChangeEvent,
  type FormEvent,
  type JSX,
  type KeyboardEvent,
} from 'react';
import type { Editor } from '@tiptap/react';
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  List,
  ListOrdered,
  Quote,
  Minus,
  Link2,
  ImagePlus,
  Video,
  Highlighter,
  X,
  Code2,
  RemoveFormatting,
  ChevronDown,
  LayoutGrid,
  Music,
  Upload,
} from 'lucide-react';
import { FONT_CATALOG, normalizeGoogleFontName } from '../../shared/fonts';
import type { CustomFont } from '../../shared/schema';
import { EditorFontPicker } from './EditorFontPicker';
import {
  ACCEPTED_AUDIO_ATTR,
  ACCEPTED_IMAGE_ATTR,
  BOX_BGS,
  BOX_BORDERS,
  BOX_PADS,
  COLUMNS_RATIOS,
  FONT_SIZE_PRESETS,
  HIGHLIGHT_SWATCHES,
  IMAGE_ALIGNS,
  IMAGE_BORDERS,
  IMAGE_FILTERS,
  IMAGE_WIDTH_PRESETS,
  LETTER_SPACING_OPTIONS,
  LINE_HEIGHT_OPTIONS,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  TEXT_COLOR_SWATCHES,
  VIDEO_ASPECTS,
  isAllowedAudioSrc,
  normalizeHref,
  normalizeVideoAspect,
  parseImageWidthPct,
  parseVideoUrl,
  type BoxBg,
  type BoxBorder,
  type BoxPad,
  type ColumnsRatio,
  type ImageAlign,
  type ImageBorder,
  type ImageFilter,
  type VideoAspect,
} from './editorExtensions';

type ActivePopover =
  | 'none'
  | 'font'
  | 'font-size'
  | 'link'
  | 'image-url'
  | 'video'
  | 'color'
  | 'highlight'
  | 'blocks'
  | 'audio';

const IMAGE_ALIGN_LABELS: Record<ImageAlign, string> = {
  left: '左对齐',
  center: '居中',
  right: '右对齐',
};

export interface EditorToolbarProps {
  editor: Editor | null;
  disabled?: boolean;
  uploadingName: string | null;
  uploadError: string | null;
  onDismissUploadError: () => void;
  onUploadFile: (file: File) => Promise<void>;
  onUploadAsset: (file: File) => Promise<string>;
  customFonts?: readonly CustomFont[];
  googleFonts?: readonly string[];
  onAddGoogleFont?: (family: string) => void;
  onAddCustomFont?: (font: CustomFont) => void;
  resetSignal: number;
}

function getShortFontLabel(rawFontFamily: string): string {
  if (!rawFontFamily) return '默认字体';
  const first = normalizeGoogleFontName(rawFontFamily.split(',')[0] ?? '');
  if (!first) return '默认字体';
  const catalogMatch = FONT_CATALOG.find(
    (entry) => entry.family.toLowerCase() === first.toLowerCase(),
  );
  if (catalogMatch) {
    // Strip parenthetical English duplicate for compact button label
    return catalogMatch.label.replace(/\s*\([^)]*\)$/, '');
  }
  return first;
}

function parseNumericFontSize(raw: string): number | null {
  const match = /^(\d+(?:\.\d+)?)px$/i.exec(raw.trim());
  if (!match) return null;
  const val = Math.round(Number.parseFloat(match[1]));
  return Number.isFinite(val) ? val : null;
}

export function EditorToolbar({
  editor,
  disabled = false,
  uploadingName,
  uploadError,
  onDismissUploadError,
  onUploadFile,
  onUploadAsset,
  customFonts = [],
  googleFonts = [],
  onAddGoogleFont,
  onAddCustomFont,
  resetSignal,
}: EditorToolbarProps): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const toolbarWrapRef = useRef<HTMLDivElement | null>(null);
  const [popover, setPopover] = useState<ActivePopover>('none');

  // 字号输入框状态
  const [fontSizeInput, setFontSizeInput] = useState('');
  const [isEditingFontSize, setIsEditingFontSize] = useState(false);

  // 链接弹窗状态
  const [linkUrl, setLinkUrl] = useState('');

  // 图片链接弹窗状态
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageUrlError, setImageUrlError] = useState<string | null>(null);

  // 视频嵌入弹窗状态
  const [videoUrl, setVideoUrl] = useState('');
  const [videoAspectDraft, setVideoAspectDraft] = useState<VideoAspect>('16-9');
  const [videoError, setVideoError] = useState<string | null>(null);

  // 音频嵌入弹窗状态
  const [audioUrl, setAudioUrl] = useState('');
  const [audioTitle, setAudioTitle] = useState('');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // 已选图片说明文字（Alt）编辑状态
  const [editingAlt, setEditingAlt] = useState(false);
  const [selectedAltDraft, setSelectedAltDraft] = useState('');

  // 已选音频曲名编辑状态
  const [editingAudioTitle, setEditingAudioTitle] = useState(false);
  const [selectedAudioTitleDraft, setSelectedAudioTitleDraft] = useState('');

  const isImageSelected = Boolean(editor?.isActive('image'));
  const isYoutubeSelected = Boolean(editor?.isActive('youtube'));
  const isVideoEmbedSelected = Boolean(editor?.isActive('videoEmbed'));
  const isVideoSelected = isYoutubeSelected || isVideoEmbedSelected;
  const isAudioSelected = Boolean(editor?.isActive('audioBlock'));
  const isColumnsActive = Boolean(editor?.isActive('columnsBlock'));
  const isBoxActive = Boolean(editor?.isActive('boxBlock'));
  const isDetailsActive = Boolean(editor?.isActive('detailsBlock'));

  const imageAttrs = isImageSelected && editor ? editor.getAttributes('image') : {};
  const selectedImageSrc = typeof imageAttrs.src === 'string' ? imageAttrs.src : '';

  const audioAttrs = isAudioSelected && editor ? editor.getAttributes('audioBlock') : {};
  const selectedAudioSrc = typeof audioAttrs.src === 'string' ? audioAttrs.src : '';

  const textStyleAttrs = editor ? editor.getAttributes('textStyle') : {};
  const currentFontSizeRaw =
    typeof textStyleAttrs.fontSize === 'string' ? textStyleAttrs.fontSize : '';
  const currentFontSizeNum = parseNumericFontSize(currentFontSizeRaw);
  const currentColor =
    typeof textStyleAttrs.color === 'string' && textStyleAttrs.color
      ? textStyleAttrs.color
      : '#000000';

  // 点击浮层外部时自动关闭字号预设 / 字体选择器等临时弹窗
  useEffect(() => {
    if (popover === 'none') return;
    const handlePointerDown = (event: MouseEvent) => {
      if (toolbarWrapRef.current && !toolbarWrapRef.current.contains(event.target as Node)) {
        setPopover('none');
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [popover]);

  // Keep toolbar active states & input readouts synced across selection/transaction updates
  const [, setToolbarTick] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const bump = () => setToolbarTick((n) => n + 1);
    editor.on('selectionUpdate', bump);
    editor.on('transaction', bump);
    return () => {
      editor.off('selectionUpdate', bump);
      editor.off('transaction', bump);
    };
  }, [editor]);

  // 切换页面时关闭临时浮层
  useEffect(() => {
    setPopover('none');
    setEditingAlt(false);
    setEditingAudioTitle(false);
    setVideoError(null);
    setImageUrlError(null);
    setAudioError(null);
  }, [resetSignal]);

  // 取消选中或切换图片/音频时关闭内联标题表单
  useEffect(() => {
    setEditingAlt(false);
  }, [isImageSelected, selectedImageSrc]);

  useEffect(() => {
    setEditingAudioTitle(false);
  }, [isAudioSelected, selectedAudioSrc]);

  // 选区变化时同步字号输入框显示
  useEffect(() => {
    if (!isEditingFontSize) {
      setFontSizeInput(currentFontSizeNum !== null ? String(currentFontSizeNum) : '');
    }
  }, [currentFontSizeNum, isEditingFontSize]);

  if (!editor) {
    return <div className="bdb-toolbar" />;
  }

  const isDisabled = disabled || Boolean(uploadingName) || uploadingAudio;

  // 当前图片属性
  const currentImageWidthPct = parseImageWidthPct(imageAttrs.width);
  const currentImageAlign: ImageAlign =
    imageAttrs.align === 'left' || imageAttrs.align === 'center' || imageAttrs.align === 'right'
      ? imageAttrs.align
      : 'left';
  const currentImageBorder: ImageBorder =
    imageAttrs.border === 'solid' || imageAttrs.border === 'frame' ? imageAttrs.border : 'none';
  const currentImageFilter: ImageFilter =
    imageAttrs.filter === 'grayscale' ||
    imageAttrs.filter === 'invert' ||
    imageAttrs.filter === 'contrast'
      ? imageAttrs.filter
      : 'none';
  const currentImageAlt = typeof imageAttrs.alt === 'string' ? imageAttrs.alt : '';

  // 当前视频比例
  const currentVideoAspect: VideoAspect = isYoutubeSelected
    ? normalizeVideoAspect(editor.getAttributes('youtube').aspect)
    : isVideoEmbedSelected
      ? normalizeVideoAspect(editor.getAttributes('videoEmbed').aspect)
      : '16-9';

  // 当前分栏 & 档案盒属性
  const columnsAttrs = isColumnsActive ? editor.getAttributes('columnsBlock') : {};
  const currentColumnsRatio: ColumnsRatio =
    columnsAttrs.ratio === '2-1' ||
    columnsAttrs.ratio === '1-2' ||
    columnsAttrs.ratio === '1-1-1'
      ? columnsAttrs.ratio
      : '1-1';

  const boxAttrs = isBoxActive ? editor.getAttributes('boxBlock') : {};
  const currentBoxBorder: BoxBorder =
    boxAttrs.border === 'dashed' || boxAttrs.border === 'double' || boxAttrs.border === 'none'
      ? boxAttrs.border
      : 'solid';
  const currentBoxBg: BoxBg =
    boxAttrs.bg === 'subtle' || boxAttrs.bg === 'invert' ? boxAttrs.bg : 'none';
  const currentBoxPad: BoxPad =
    boxAttrs.pad === 'sm' || boxAttrs.pad === 'lg' ? boxAttrs.pad : 'md';

  // 当前排版属性
  const currentFontFamily =
    typeof textStyleAttrs.fontFamily === 'string' ? textStyleAttrs.fontFamily : '';
  const currentLetterSpacing =
    typeof textStyleAttrs.letterSpacing === 'string' ? textStyleAttrs.letterSpacing : '';
  const highlightAttrs = editor.getAttributes('highlight');
  const currentHighlight =
    typeof highlightAttrs.color === 'string' ? highlightAttrs.color : '';

  const currentLineHeightRaw = editor.isActive('heading')
    ? editor.getAttributes('heading').lineHeight
    : editor.getAttributes('paragraph').lineHeight;
  const currentLineHeight = typeof currentLineHeightRaw === 'string' ? currentLineHeightRaw : '';

  const currentBlockValue = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
        : 'p';

  function togglePopover(next: ActivePopover) {
    setVideoError(null);
    setImageUrlError(null);
    setAudioError(null);
    if (popover === next) {
      setPopover('none');
      return;
    }
    if (next === 'link' && editor) {
      const existingHref = editor.getAttributes('link').href;
      setLinkUrl(typeof existingHref === 'string' ? existingHref : '');
    }
    if (next === 'image-url') {
      setImageUrl('');
      setImageAlt('');
    }
    if (next === 'video') {
      setVideoUrl('');
      setVideoAspectDraft('16-9');
    }
    if (next === 'audio') {
      setAudioUrl('');
      setAudioTitle('');
    }
    setPopover(next);
  }

  function handleInlineKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setPopover('none');
      setEditingAlt(false);
      setEditingAudioTitle(false);
      editor?.commands.focus();
    }
  }

  function handleBlockChange(event: ChangeEvent<HTMLSelectElement>) {
    if (!editor) return;
    const val = event.target.value;
    if (val === 'p') {
      editor.chain().focus().setParagraph().run();
    } else if (val === 'h1') {
      editor.chain().focus().setHeading({ level: 1 }).run();
    } else if (val === 'h2') {
      editor.chain().focus().setHeading({ level: 2 }).run();
    } else if (val === 'h3') {
      editor.chain().focus().setHeading({ level: 3 }).run();
    }
  }

  function applyNumericFontSize(size: number) {
    if (!editor) return;
    const clamped = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Math.round(size)));
    editor.chain().focus().setFontSize(`${clamped}px`).run();
    setFontSizeInput(String(clamped));
  }

  function stepFontSize(direction: -1 | 1) {
    const computedBase = editor
      ? Number.parseInt(window.getComputedStyle(editor.view.dom).fontSize, 10)
      : 13;
    const base =
      currentFontSizeNum ?? (Number.isFinite(computedBase) && computedBase > 0 ? computedBase : 13);
    const delta =
      direction > 0
        ? base >= 48
          ? 4
          : base >= 24
            ? 2
            : 1
        : base > 48
          ? -4
          : base > 24
            ? -2
            : -1;
    applyNumericFontSize(base + delta);
  }

  function commitFontSizeInput() {
    setIsEditingFontSize(false);
    if (!editor) return;
    const trimmed = fontSizeInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetFontSize().run();
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isFinite(parsed)) {
      applyNumericFontSize(parsed);
    } else {
      setFontSizeInput(currentFontSizeNum !== null ? String(currentFontSizeNum) : '');
    }
  }

  function handleFontSizeKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      commitFontSizeInput();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsEditingFontSize(false);
      setFontSizeInput(currentFontSizeNum !== null ? String(currentFontSizeNum) : '');
      editor?.commands.focus();
    }
  }

  function handleLineHeightChange(event: ChangeEvent<HTMLSelectElement>) {
    if (!editor) return;
    const val = event.target.value;
    if (!val) {
      editor.chain().focus().unsetLineHeight().run();
    } else {
      editor.chain().focus().setLineHeight(val).run();
    }
  }

  function handleLetterSpacingChange(event: ChangeEvent<HTMLSelectElement>) {
    if (!editor) return;
    const val = event.target.value;
    if (!val) {
      editor.chain().focus().unsetLetterSpacing().run();
    } else {
      editor.chain().focus().setLetterSpacing(val).run();
    }
  }

  function handleApplyLink(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const normalized = normalizeHref(linkUrl);
    if (!normalized) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: normalized, target: '_blank' })
        .run();
    }
    setPopover('none');
  }

  function handleRemoveLink() {
    if (!editor) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkUrl('');
    setPopover('none');
  }

  async function handleFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await onUploadFile(file);
  }

  function handleInsertImageUrl(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const normalized = normalizeHref(imageUrl);
    if (!normalized) {
      setImageUrlError('请输入有效的图片或 GIF 链接。');
      return;
    }
    editor
      .chain()
      .focus()
      .setImage({ src: normalized, alt: imageAlt.trim() || undefined })
      .run();
    setImageUrl('');
    setImageAlt('');
    setImageUrlError(null);
    setPopover('none');
  }

  function handleInsertVideo(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const parsed = parseVideoUrl(videoUrl);
    if (parsed.kind === 'invalid') {
      setVideoError(parsed.error);
      return;
    }

    if (parsed.kind === 'youtube') {
      editor
        .chain()
        .focus()
        .setYoutubeVideo({
          src: parsed.src,
          start: parsed.start,
          width: 640,
          height: 360,
        })
        .run();
      if (videoAspectDraft !== '16-9') {
        editor.chain().focus().updateAttributes('youtube', { aspect: videoAspectDraft }).run();
      }
    } else {
      editor
        .chain()
        .focus()
        .setVideoEmbed({
          src: parsed.src,
          provider: parsed.provider,
          aspect: videoAspectDraft,
        })
        .run();
    }

    setVideoUrl('');
    setVideoError(null);
    setPopover('none');
  }

  function handleSetVideoAspect(aspect: VideoAspect) {
    if (!editor) return;
    const { from } = editor.state.selection;
    if (isYoutubeSelected) {
      editor
        .chain()
        .focus()
        .updateAttributes('youtube', { aspect })
        .setNodeSelection(from)
        .run();
    } else if (isVideoEmbedSelected) {
      editor
        .chain()
        .focus()
        .updateAttributes('videoEmbed', { aspect })
        .setNodeSelection(from)
        .run();
    }
  }

  async function handleUploadAudioFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !editor || isDisabled) return;

    setAudioError(null);
    if (!/\.(mp3|ogg|wav|webm)$/i.test(file.name) && !file.type.startsWith('audio/')) {
      setAudioError('仅支持上传 .mp3、.ogg、.wav 或 .webm 音频文件。');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setAudioError(`音频“${file.name}”超过 6 MB 限制，请压缩后重试。`);
      return;
    }

    setUploadingAudio(true);
    try {
      const url = await onUploadAsset(file);
      if (!url) {
        throw new Error('音频上传完成但未返回有效地址。');
      }
      const cleanTitle = audioTitle.trim() || file.name.replace(/\.[^.]+$/, '');
      editor.chain().focus().setAudioBlock({ src: url, title: cleanTitle }).run();
      setAudioUrl('');
      setAudioTitle('');
      setPopover('none');
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : '音频上传失败，请稍后重试。');
    } finally {
      setUploadingAudio(false);
    }
  }

  function handleInsertAudioUrl(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const trimmed = audioUrl.trim();
    if (!isAllowedAudioSrc(trimmed)) {
      setAudioError('请输入有效的 HTTPS 音频链接（或站内 /api/media 地址）。');
      return;
    }
    editor
      .chain()
      .focus()
      .setAudioBlock({ src: trimmed, title: audioTitle.trim() || '音频播放' })
      .run();
    setAudioUrl('');
    setAudioTitle('');
    setAudioError(null);
    setPopover('none');
  }

  function handleSetImageWidthPct(pct: number, preserveFocus = true) {
    if (!editor) return;
    const clamped = Math.min(100, Math.max(10, Math.round(pct)));
    const { from } = editor.state.selection;
    const chain = preserveFocus ? editor.chain().focus() : editor.chain();
    chain.updateAttributes('image', { width: `${clamped}%` }).setNodeSelection(from).run();
  }

  function handleSetImageAlign(align: ImageAlign) {
    if (!editor) return;
    const { from } = editor.state.selection;
    editor.chain().focus().updateAttributes('image', { align }).setNodeSelection(from).run();
  }

  function handleSetImageBorder(border: ImageBorder) {
    if (!editor) return;
    const { from } = editor.state.selection;
    editor.chain().focus().updateAttributes('image', { border }).setNodeSelection(from).run();
  }

  function handleSetImageFilter(filter: ImageFilter) {
    if (!editor) return;
    const { from } = editor.state.selection;
    editor.chain().focus().updateAttributes('image', { filter }).setNodeSelection(from).run();
  }

  function handleOpenAltEditor() {
    setSelectedAltDraft(currentImageAlt);
    setEditingAlt((prev) => !prev);
  }

  function handleApplyAlt(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const { from } = editor.state.selection;
    editor
      .chain()
      .focus()
      .updateAttributes('image', { alt: selectedAltDraft.trim() })
      .setNodeSelection(from)
      .run();
    setEditingAlt(false);
  }

  function handleOpenAudioTitleEditor() {
    setSelectedAudioTitleDraft(typeof audioAttrs.title === 'string' ? audioAttrs.title : '');
    setEditingAudioTitle((prev) => !prev);
  }

  function handleApplyAudioTitle(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const { from } = editor.state.selection;
    editor
      .chain()
      .focus()
      .updateAttributes('audioBlock', { title: selectedAudioTitleDraft.trim() })
      .setNodeSelection(from)
      .run();
    setEditingAudioTitle(false);
  }

  function handleRemoveSelectedNode() {
    if (!editor) return;
    editor.chain().focus().deleteSelection().run();
    setEditingAlt(false);
    setEditingAudioTitle(false);
  }

  return (
    <div className="bdb-toolbar-wrap" ref={toolbarWrapRef}>
      <div className="bdb-toolbar-rows" role="toolbar" aria-label="富文本排版工具栏">
        {/* 第一行：撤销/重做、段落、字体选择器、自由字号、行高、字距 */}
        <div className="bdb-toolbar bdb-toolbar--row">
          <div className="bdb-toolbar-group">
            <button
              type="button"
              className="bdb-tb-btn"
              title="撤销 (Ctrl+Z)"
              aria-label="撤销"
              disabled={isDisabled || !editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
            >
              <Undo2 size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bdb-tb-btn"
              title="重做 (Ctrl+Y)"
              aria-label="重做"
              disabled={isDisabled || !editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
            >
              <Redo2 size={13} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          <div className="bdb-toolbar-group">
            <select
              className="bdb-tb-select"
              aria-label="段落样式"
              title="段落样式"
              disabled={isDisabled}
              value={currentBlockValue}
              onChange={handleBlockChange}
            >
              <option value="p">正文</option>
              <option value="h1">一级标题</option>
              <option value="h2">二级标题</option>
              <option value="h3">三级标题</option>
            </select>

            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--font${popover === 'font' ? ' is-active' : ''}`}
              title="选择字体、加载任意 Google Fonts 或上传自定义字体"
              aria-label="字体选择"
              disabled={isDisabled}
              onClick={() => togglePopover('font')}
            >
              <span className="bdb-font-btn-label">{getShortFontLabel(currentFontFamily)}</span>
              <ChevronDown size={11} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          {/* 自由字号组合控件：[-] [输入px] [+] [▾] */}
          <div className="bdb-toolbar-group bdb-fontsize-combo" aria-label="字号控制">
            <button
              type="button"
              className="bdb-tb-btn bdb-tb-btn--step"
              title="减小字号"
              aria-label="减小字号"
              disabled={isDisabled}
              onClick={() => stepFontSize(-1)}
            >
              -
            </button>
            <input
              type="text"
              inputMode="numeric"
              className="bdb-fontsize-input"
              aria-label="自定义字号像素值 (8-200)"
              title="输入任意字号 (8–200 px)，回车生效"
              placeholder="字号"
              disabled={isDisabled}
              value={fontSizeInput}
              onFocus={() => setIsEditingFontSize(true)}
              onChange={(e) => setFontSizeInput(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              onBlur={commitFontSizeInput}
              onKeyDown={handleFontSizeKeyDown}
            />
            <button
              type="button"
              className="bdb-tb-btn bdb-tb-btn--step"
              title="增大字号"
              aria-label="增大字号"
              disabled={isDisabled}
              onClick={() => stepFontSize(1)}
            >
              +
            </button>
            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--step${popover === 'font-size' ? ' is-active' : ''}`}
              title="展开常用字号预设"
              aria-label="常用字号预设"
              disabled={isDisabled}
              onClick={() => togglePopover('font-size')}
            >
              <ChevronDown size={11} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          {/* 行高与字距 */}
          <div className="bdb-toolbar-group">
            <select
              className="bdb-tb-select bdb-tb-select--metric"
              aria-label="行高"
              title="行高 (line-height)"
              disabled={isDisabled}
              value={currentLineHeight}
              onChange={handleLineHeightChange}
            >
              <option value="">行高:默认</option>
              {LINE_HEIGHT_OPTIONS.map((lh) => (
                <option key={lh} value={lh}>
                  行高 {lh}
                </option>
              ))}
            </select>

            <select
              className="bdb-tb-select bdb-tb-select--metric"
              aria-label="字距"
              title="字距 (letter-spacing)"
              disabled={isDisabled}
              value={currentLetterSpacing}
              onChange={handleLetterSpacingChange}
            >
              <option value="">字距:默认</option>
              {LETTER_SPACING_OPTIONS.map((ls) => (
                <option key={ls} value={ls}>
                  字距 {ls}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 第二行：行内样式、对齐、列表与代码、媒体与积木 */}
        <div className="bdb-toolbar bdb-toolbar--row bdb-toolbar--row2">
          {/* 行内样式 */}
          <div className="bdb-toolbar-group">
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('bold') ? ' is-active' : ''}`}
              title="加粗 (Ctrl+B)"
              aria-label="加粗"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold size={13} strokeWidth={2} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('italic') ? ' is-active' : ''}`}
              title="斜体 (Ctrl+I)"
              aria-label="斜体"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('underline') ? ' is-active' : ''}`}
              title="下划线 (Ctrl+U)"
              aria-label="下划线"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('strike') ? ' is-active' : ''}`}
              title="删除线"
              aria-label="删除线"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--color${popover === 'color' ? ' is-active' : ''}`}
              title="文字颜色"
              aria-label="文字颜色"
              disabled={isDisabled}
              onClick={() => togglePopover('color')}
            >
              <span className="bdb-color-letter">A</span>
              <span
                className="bdb-color-bar"
                style={{ backgroundColor: currentColor }}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('highlight') || popover === 'highlight' ? ' is-active' : ''}`}
              title="文字高亮"
              aria-label="文字高亮"
              disabled={isDisabled}
              onClick={() => togglePopover('highlight')}
            >
              <Highlighter size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bdb-tb-btn"
              title="清除格式"
              aria-label="清除格式"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
            >
              <RemoveFormatting size={13} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          {/* 对齐 */}
          <div className="bdb-toolbar-group">
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive({ textAlign: 'left' }) ? ' is-active' : ''}`}
              title="左对齐"
              aria-label="左对齐"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
            >
              <AlignLeft size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive({ textAlign: 'center' }) ? ' is-active' : ''}`}
              title="居中"
              aria-label="居中"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
            >
              <AlignCenter size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive({ textAlign: 'right' }) ? ' is-active' : ''}`}
              title="右对齐"
              aria-label="右对齐"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
            >
              <AlignRight size={13} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          {/* 列表、引用、代码块、分割线 */}
          <div className="bdb-toolbar-group">
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('bulletList') ? ' is-active' : ''}`}
              title="无序列表"
              aria-label="无序列表"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('orderedList') ? ' is-active' : ''}`}
              title="有序列表"
              aria-label="有序列表"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('blockquote') ? ' is-active' : ''}`}
              title="引用"
              aria-label="引用"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`bdb-tb-btn${editor.isActive('codeBlock') ? ' is-active' : ''}`}
              title="代码块"
              aria-label="代码块"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <Code2 size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="bdb-tb-btn"
              title="分割线"
              aria-label="分割线"
              disabled={isDisabled}
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
            >
              <Minus size={13} strokeWidth={1.75} />
            </button>
          </div>

          <span className="bdb-toolbar-sep" aria-hidden="true" />

          {/* 链接、媒体、排版积木 */}
          <div className="bdb-toolbar-group">
            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--text${editor.isActive('link') || popover === 'link' ? ' is-active' : ''}`}
              title="插入或编辑链接"
              disabled={isDisabled}
              onClick={() => togglePopover('link')}
            >
              <Link2 size={13} strokeWidth={1.75} />
              <span>链接</span>
            </button>

            <button
              type="button"
              className="bdb-tb-btn bdb-tb-btn--text"
              title="上传 PNG、JPG、GIF、WebP 或 SVG"
              disabled={isDisabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={13} strokeWidth={1.75} />
              <span>上传图片/GIF</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_ATTR}
              className="bdb-sr-only"
              tabIndex={-1}
              onChange={(e) => {
                void handleFileInputChange(e);
              }}
            />

            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--text${popover === 'image-url' ? ' is-active' : ''}`}
              title="通过链接插入图片或 GIF"
              disabled={isDisabled}
              onClick={() => togglePopover('image-url')}
            >
              <span>图片链接</span>
            </button>

            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--text${popover === 'video' ? ' is-active' : ''}`}
              title="插入 YouTube、Vimeo 或 Bilibili 视频"
              disabled={isDisabled}
              onClick={() => togglePopover('video')}
            >
              <Video size={13} strokeWidth={1.75} />
              <span>插入视频</span>
            </button>

            <button
              type="button"
              className={`bdb-tb-btn bdb-tb-btn--text${popover === 'blocks' || popover === 'audio' ? ' is-active' : ''}`}
              title="插入多栏分栏、档案盒、折叠抽屉、音频播放器等排版积木"
              disabled={isDisabled}
              onClick={() => togglePopover('blocks')}
            >
              <LayoutGrid size={13} strokeWidth={1.75} />
              <span>+ 积木</span>
            </button>
          </div>
        </div>
      </div>

      {/* 行内浮层：Itch.io 风格字体选择器 */}
      {popover === 'font' && (
        <EditorFontPicker
          currentFontFamily={currentFontFamily}
          customFonts={customFonts}
          googleFonts={googleFonts}
          disabled={isDisabled}
          onSelectFont={(cssValue) => {
            editor.chain().focus().setFontFamily(cssValue).run();
          }}
          onResetFont={() => {
            editor.chain().focus().unsetFontFamily().run();
          }}
          onAddGoogleFont={onAddGoogleFont}
          onAddCustomFont={onAddCustomFont}
          onUploadFontAsset={onUploadAsset}
          onClose={() => setPopover('none')}
        />
      )}

      {/* 行内浮层：常用字号预设阶梯 */}
      {popover === 'font-size' && (
        <div
          className="bdb-inline-bar"
          role="region"
          aria-label="常用字号预设"
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">字号预设:</span>
          <div className="bdb-preset-row">
            {FONT_SIZE_PRESETS.map((size) => (
              <button
                key={size}
                type="button"
                className={`bdb-inline-btn bdb-preset-btn${currentFontSizeNum === size ? ' is-active' : ''}`}
                onClick={() => {
                  applyNumericFontSize(size);
                  setPopover('none');
                }}
              >
                {size}px
              </button>
            ))}
            <button
              type="button"
              className={`bdb-inline-btn${currentFontSizeNum === null ? ' is-active' : ''}`}
              onClick={() => {
                editor.chain().focus().unsetFontSize().run();
                setFontSizeInput('');
                setPopover('none');
              }}
            >
              默认
            </button>
          </div>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="关闭"
            aria-label="关闭"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 行内浮层：排版积木 (+ 积木) */}
      {popover === 'blocks' && (
        <div
          className="bdb-inline-bar"
          role="region"
          aria-label="插入排版积木"
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">插入积木:</span>
          <div className="bdb-media-group">
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertColumns('1-1').run();
                setPopover('none');
              }}
            >
              两栏 1:1
            </button>
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertColumns('2-1').run();
                setPopover('none');
              }}
            >
              两栏 2:1
            </button>
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertColumns('1-2').run();
                setPopover('none');
              }}
            >
              两栏 1:2
            </button>
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertColumns('1-1-1').run();
                setPopover('none');
              }}
            >
              三栏 1:1:1
            </button>
          </div>

          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>

          <div className="bdb-media-group">
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertBoxBlock({ border: 'solid', bg: 'none', pad: 'md' }).run();
                setPopover('none');
              }}
            >
              档案盒/框线
            </button>
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => {
                editor.chain().focus().insertDetailsBlock().run();
                setPopover('none');
              }}
            >
              折叠抽屉
            </button>
            <button
              type="button"
              className="bdb-inline-btn"
              onClick={() => togglePopover('audio')}
            >
              <Music size={12} strokeWidth={1.75} />
              <span>音频播放器</span>
            </button>
          </div>

          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="关闭"
            aria-label="关闭"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 行内浮层：音频播放器上传 / 链接 */}
      {popover === 'audio' && (
        <form
          className="bdb-inline-bar"
          onSubmit={handleInsertAudioUrl}
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">音频播放器:</span>
          <button
            type="button"
            className="bdb-inline-btn"
            disabled={isDisabled}
            onClick={() => audioFileInputRef.current?.click()}
          >
            <Upload size={12} strokeWidth={1.75} />
            <span>{uploadingAudio ? '正在上传音频...' : '上传音频 (.mp3/.ogg/.wav)'}</span>
          </button>
          <input
            ref={audioFileInputRef}
            type="file"
            accept={ACCEPTED_AUDIO_ATTR}
            className="bdb-sr-only"
            tabIndex={-1}
            onChange={(e) => {
              void handleUploadAudioFile(e);
            }}
          />
          <input
            type="text"
            className="bdb-inline-input bdb-inline-input--short"
            placeholder="曲目标题（可选）"
            value={audioTitle}
            onChange={(e) => setAudioTitle(e.target.value)}
            disabled={isDisabled}
          />
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="或粘贴 HTTPS 音频直链..."
            value={audioUrl}
            onChange={(e) => {
              setAudioUrl(e.target.value);
              setAudioError(null);
            }}
            disabled={isDisabled}
          />
          <button
            type="submit"
            className="bdb-inline-btn bdb-inline-btn--primary"
            disabled={isDisabled}
          >
            确定
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => setPopover('none')}
          >
            取消
          </button>
          {audioError && <span className="bdb-inline-error">{audioError}</span>}
        </form>
      )}

      {/* 行内浮层：文字颜色 */}
      {popover === 'color' && (
        <div
          className="bdb-inline-bar"
          role="region"
          aria-label="文字颜色选择"
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">文字颜色:</span>
          <div className="bdb-swatch-row">
            {TEXT_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch.value}
                type="button"
                className={`bdb-swatch-btn${currentColor.toLowerCase() === swatch.value ? ' is-active' : ''}`}
                title={`${swatch.label} (${swatch.value})`}
                aria-label={swatch.label}
                onClick={() => {
                  editor.chain().focus().setColor(swatch.value).run();
                  setPopover('none');
                }}
              >
                <span className="bdb-swatch-chip" style={{ backgroundColor: swatch.value }} />
              </button>
            ))}
            <label className="bdb-color-native-wrap" title="自定义颜色">
              <span>自定义</span>
              <input
                type="color"
                className="bdb-color-native"
                aria-label="自定义文字颜色"
                value={/^#[0-9a-f]{6}$/i.test(currentColor) ? currentColor : '#000000'}
                onChange={(e) => {
                  editor.chain().focus().setColor(e.target.value).run();
                }}
              />
            </label>
          </div>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => {
              editor.chain().focus().unsetColor().run();
              setPopover('none');
            }}
          >
            清除颜色
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="关闭"
            aria-label="关闭"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 行内浮层：文字高亮 */}
      {popover === 'highlight' && (
        <div
          className="bdb-inline-bar"
          role="region"
          aria-label="文字高亮选择"
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">文字高亮:</span>
          <div className="bdb-swatch-row">
            {HIGHLIGHT_SWATCHES.map((swatch) => (
              <button
                key={swatch.value}
                type="button"
                className={`bdb-inline-btn${currentHighlight.toLowerCase() === swatch.value ? ' is-active' : ''}`}
                onClick={() => {
                  editor.chain().focus().toggleHighlight({ color: swatch.value }).run();
                  setPopover('none');
                }}
              >
                <span className="bdb-swatch-chip" style={{ backgroundColor: swatch.value }} />
                <span>{swatch.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => {
              editor.chain().focus().unsetHighlight().run();
              setPopover('none');
            }}
          >
            清除高亮
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="关闭"
            aria-label="关闭"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 行内浮层：链接 */}
      {popover === 'link' && (
        <form className="bdb-inline-bar" onSubmit={handleApplyLink} onKeyDown={handleInlineKeyDown}>
          <span className="bdb-inline-label">链接地址:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="输入网页链接，如 https://example.com"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            autoFocus
          />
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            确定
          </button>
          {editor.isActive('link') && (
            <button type="button" className="bdb-inline-btn" onClick={handleRemoveLink}>
              移除链接
            </button>
          )}
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => setPopover('none')}
          >
            取消
          </button>
        </form>
      )}

      {/* 行内浮层：图片链接 */}
      {popover === 'image-url' && (
        <form
          className="bdb-inline-bar"
          onSubmit={handleInsertImageUrl}
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">图片链接:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="粘贴图片或 GIF 链接，如 https://.../archive.gif"
            value={imageUrl}
            onChange={(e) => {
              setImageUrl(e.target.value);
              setImageUrlError(null);
            }}
            autoFocus
          />
          <input
            type="text"
            className="bdb-inline-input bdb-inline-input--short"
            placeholder="说明文字（可选）"
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
          />
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            确定
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => setPopover('none')}
          >
            取消
          </button>
          {imageUrlError && <span className="bdb-inline-error">{imageUrlError}</span>}
        </form>
      )}

      {/* 行内浮层：统一视频嵌入（YouTube / Vimeo / Bilibili） */}
      {popover === 'video' && (
        <form
          className="bdb-inline-bar"
          onSubmit={handleInsertVideo}
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">视频链接:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="粘贴 YouTube / Vimeo / Bilibili 视频链接"
            value={videoUrl}
            onChange={(e) => {
              setVideoUrl(e.target.value);
              setVideoError(null);
            }}
            autoFocus
          />
          <div className="bdb-media-group" role="group" aria-label="视频画幅比例">
            {VIDEO_ASPECTS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`bdb-inline-btn${videoAspectDraft === item.value ? ' is-active' : ''}`}
                onClick={() => setVideoAspectDraft(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            确定
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => setPopover('none')}
          >
            取消
          </button>
          {videoError && <span className="bdb-inline-error">{videoError}</span>}
        </form>
      )}

      {/* 上传进度 / 错误提示条 */}
      {uploadingName && (
        <div className="bdb-status-bar" role="status" aria-live="polite">
          正在上传 {uploadingName}...
        </div>
      )}
      {uploadError && (
        <div className="bdb-status-bar bdb-status-bar--error" role="alert">
          <span>上传失败：{uploadError}</span>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="关闭提示"
            aria-label="关闭提示"
            onClick={onDismissUploadError}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* 已选图片控制条：连续宽度滑块 + 快捷百分比 + 对齐 + 边框 + 滤镜 + 说明文字 + 删除 */}
      {isImageSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="图片设置">
          <span className="bdb-inline-label">图片:</span>
          <div className="bdb-media-group">
            {IMAGE_WIDTH_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                className={`bdb-inline-btn${currentImageWidthPct === pct ? ' is-active' : ''}`}
                onClick={() => handleSetImageWidthPct(pct)}
              >
                {pct}%
              </button>
            ))}
            <label className="bdb-range-wrap" title="自由拖动调整图片宽度 (10%–100%)">
              <input
                type="range"
                className="bdb-range-slider"
                min={10}
                max={100}
                step={1}
                aria-label="图片宽度百分比"
                value={currentImageWidthPct}
                onChange={(e) => handleSetImageWidthPct(Number.parseInt(e.target.value, 10), false)}
              />
              <span className="bdb-range-value">{currentImageWidthPct}%</span>
            </label>
          </div>

          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>

          <div className="bdb-media-group">
            {IMAGE_ALIGNS.map((a) => (
              <button
                key={a}
                type="button"
                className={`bdb-inline-btn${currentImageAlign === a ? ' is-active' : ''}`}
                onClick={() => handleSetImageAlign(a)}
              >
                {IMAGE_ALIGN_LABELS[a]}
              </button>
            ))}
          </div>

          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>

          <div className="bdb-media-group">
            <span className="bdb-inline-sublabel">边框:</span>
            {IMAGE_BORDERS.map((b) => (
              <button
                key={b.value}
                type="button"
                className={`bdb-inline-btn${currentImageBorder === b.value ? ' is-active' : ''}`}
                onClick={() => handleSetImageBorder(b.value)}
              >
                {b.label}
              </button>
            ))}
          </div>

          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>

          <div className="bdb-media-group">
            <span className="bdb-inline-sublabel">滤镜:</span>
            {IMAGE_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`bdb-inline-btn${currentImageFilter === f.value ? ' is-active' : ''}`}
                onClick={() => handleSetImageFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>

          <div className="bdb-media-group">
            <button
              type="button"
              className={`bdb-inline-btn${editingAlt ? ' is-active' : ''}`}
              onClick={handleOpenAltEditor}
            >
              说明文字
            </button>
            <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
              删除
            </button>
          </div>

          {editingAlt && (
            <form
              className="bdb-alt-form"
              onSubmit={handleApplyAlt}
              onKeyDown={handleInlineKeyDown}
            >
              <span className="bdb-inline-label">说明文字:</span>
              <input
                type="text"
                className="bdb-inline-input bdb-inline-input--short"
                placeholder="输入图片说明文字（Alt）..."
                value={selectedAltDraft}
                onChange={(e) => setSelectedAltDraft(e.target.value)}
                autoFocus
              />
              <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
                确定
              </button>
              <button
                type="button"
                className="bdb-inline-btn"
                onClick={() => setEditingAlt(false)}
              >
                取消
              </button>
            </form>
          )}
        </div>
      )}

      {/* 已选视频控制条：画幅比例 + 删除 */}
      {isVideoSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="视频设置">
          <span className="bdb-inline-label">已选视频:</span>
          <span className="bdb-inline-sublabel">比例:</span>
          <div className="bdb-media-group">
            {VIDEO_ASPECTS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`bdb-inline-btn${currentVideoAspect === item.value ? ' is-active' : ''}`}
                onClick={() => handleSetVideoAspect(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>
          <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
            删除视频
          </button>
        </div>
      )}

      {/* 已选音频控制条 */}
      {isAudioSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="音频设置">
          <span className="bdb-inline-label">已选音频:</span>
          <button
            type="button"
            className={`bdb-inline-btn${editingAudioTitle ? ' is-active' : ''}`}
            onClick={handleOpenAudioTitleEditor}
          >
            修改曲名
          </button>
          <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
            删除音频
          </button>
          {editingAudioTitle && (
            <form
              className="bdb-alt-form"
              onSubmit={handleApplyAudioTitle}
              onKeyDown={handleInlineKeyDown}
            >
              <span className="bdb-inline-label">曲目标题:</span>
              <input
                type="text"
                className="bdb-inline-input bdb-inline-input--short"
                placeholder="输入曲目名称..."
                value={selectedAudioTitleDraft}
                onChange={(e) => setSelectedAudioTitleDraft(e.target.value)}
                autoFocus
              />
              <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
                确定
              </button>
              <button
                type="button"
                className="bdb-inline-btn"
                onClick={() => setEditingAudioTitle(false)}
              >
                取消
              </button>
            </form>
          )}
        </div>
      )}

      {/* 上下文控制条：多栏分栏块 */}
      {isColumnsActive && !disabled && !isImageSelected && !isVideoSelected && !isAudioSelected && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="分栏块设置">
          <span className="bdb-inline-label">分栏块:</span>
          <div className="bdb-media-group">
            {COLUMNS_RATIOS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`bdb-inline-btn${currentColumnsRatio === item.value ? ' is-active' : ''}`}
                onClick={() => editor.chain().focus().setColumnsRatio(item.value).run()}
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().insertParagraphAfter().run()}
          >
            下方插段落
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().removeColumnsBlock().run()}
          >
            删除分栏
          </button>
        </div>
      )}

      {/* 上下文控制条：档案盒 / 框线容器 */}
      {isBoxActive && !disabled && !isImageSelected && !isVideoSelected && !isAudioSelected && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="档案盒设置">
          <span className="bdb-inline-label">档案盒:</span>
          <div className="bdb-media-group">
            <span className="bdb-inline-sublabel">边框:</span>
            {BOX_BORDERS.map((b) => (
              <button
                key={b.value}
                type="button"
                className={`bdb-inline-btn${currentBoxBorder === b.value ? ' is-active' : ''}`}
                onClick={() => editor.chain().focus().updateBoxBlock({ border: b.value }).run()}
              >
                {b.label}
              </button>
            ))}
          </div>
          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>
          <div className="bdb-media-group">
            <span className="bdb-inline-sublabel">底色:</span>
            {BOX_BGS.map((bg) => (
              <button
                key={bg.value}
                type="button"
                className={`bdb-inline-btn${currentBoxBg === bg.value ? ' is-active' : ''}`}
                onClick={() => editor.chain().focus().updateBoxBlock({ bg: bg.value }).run()}
              >
                {bg.label}
              </button>
            ))}
          </div>
          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>
          <div className="bdb-media-group">
            <span className="bdb-inline-sublabel">内边距:</span>
            {BOX_PADS.map((pad) => (
              <button
                key={pad.value}
                type="button"
                className={`bdb-inline-btn${currentBoxPad === pad.value ? ' is-active' : ''}`}
                onClick={() => editor.chain().focus().updateBoxBlock({ pad: pad.value }).run()}
              >
                {pad.label}
              </button>
            ))}
          </div>
          <span className="bdb-media-pipe" aria-hidden="true">
            |
          </span>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().insertParagraphAfter().run()}
          >
            下方插段落
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().unwrapBoxBlock().run()}
          >
            拆除外框
          </button>
        </div>
      )}

      {/* 上下文控制条：折叠抽屉 */}
      {isDetailsActive && !disabled && !isImageSelected && !isVideoSelected && !isAudioSelected && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="折叠抽屉设置">
          <span className="bdb-inline-label">折叠抽屉:</span>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().insertParagraphAfter().run()}
          >
            下方插段落
          </button>
          <button
            type="button"
            className="bdb-inline-btn"
            onClick={() => editor.chain().focus().removeDetailsBlock().run()}
          >
            删除折叠块
          </button>
        </div>
      )}
    </div>
  );
}
