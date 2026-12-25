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
} from 'lucide-react';
import {
  ACCEPTED_IMAGE_ATTR,
  FONT_FAMILIES,
  FONT_SIZES,
  HIGHLIGHT_SWATCHES,
  IMAGE_ALIGNS,
  IMAGE_WIDTHS,
  TEXT_COLOR_SWATCHES,
  normalizeHref,
  parseVideoUrl,
  type ImageAlign,
  type ImageWidth,
} from './editorExtensions';

type ActivePopover = 'none' | 'link' | 'image-url' | 'video' | 'color' | 'highlight';

export interface EditorToolbarProps {
  editor: Editor | null;
  disabled?: boolean;
  uploadingName: string | null;
  uploadError: string | null;
  onDismissUploadError: () => void;
  onUploadFile: (file: File) => Promise<void>;
  resetSignal: number;
}

export function EditorToolbar({
  editor,
  disabled = false,
  uploadingName,
  uploadError,
  onDismissUploadError,
  onUploadFile,
  resetSignal,
}: EditorToolbarProps): JSX.Element {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [popover, setPopover] = useState<ActivePopover>('none');

  // Link bar state
  const [linkUrl, setLinkUrl] = useState('');

  // Image URL bar state
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageUrlError, setImageUrlError] = useState<string | null>(null);

  // Video bar state
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState<string | null>(null);

  // Selected image alt editor state
  const [editingAlt, setEditingAlt] = useState(false);
  const [selectedAltDraft, setSelectedAltDraft] = useState('');

  const isImageSelected = Boolean(editor?.isActive('image'));
  const isVideoSelected = Boolean(editor?.isActive('youtube') || editor?.isActive('videoEmbed'));
  const imageAttrs = isImageSelected && editor ? editor.getAttributes('image') : {};
  const selectedImageSrc = typeof imageAttrs.src === 'string' ? imageAttrs.src : '';

  // Reset transient popovers when switching pages
  useEffect(() => {
    setPopover('none');
    setEditingAlt(false);
    setVideoError(null);
    setImageUrlError(null);
  }, [resetSignal]);

  // Reset alt editor when image is deselected or a different image is selected
  useEffect(() => {
    setEditingAlt(false);
  }, [isImageSelected, selectedImageSrc]);

  if (!editor) {
    return <div className="bdb-toolbar" />;
  }

  const isDisabled = disabled || Boolean(uploadingName);
  const currentImageWidth: ImageWidth =
    imageAttrs.width === '25%' ||
    imageAttrs.width === '50%' ||
    imageAttrs.width === '75%' ||
    imageAttrs.width === '100%'
      ? imageAttrs.width
      : '100%';
  const currentImageAlign: ImageAlign =
    imageAttrs.align === 'left' || imageAttrs.align === 'center' || imageAttrs.align === 'right'
      ? imageAttrs.align
      : 'left';
  const currentImageAlt = typeof imageAttrs.alt === 'string' ? imageAttrs.alt : '';

  const textStyleAttrs = editor.getAttributes('textStyle');
  const currentFontFamily =
    typeof textStyleAttrs.fontFamily === 'string' && textStyleAttrs.fontFamily
      ? textStyleAttrs.fontFamily
      : FONT_FAMILIES[0].value;
  const currentFontSize =
    typeof textStyleAttrs.fontSize === 'string' && textStyleAttrs.fontSize
      ? textStyleAttrs.fontSize
      : '';
  const currentColor =
    typeof textStyleAttrs.color === 'string' && textStyleAttrs.color
      ? textStyleAttrs.color
      : '#000000';
  const highlightAttrs = editor.getAttributes('highlight');
  const currentHighlight =
    typeof highlightAttrs.color === 'string' ? highlightAttrs.color : '';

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
    }
    setPopover(next);
  }

  function handleInlineKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setPopover('none');
      setEditingAlt(false);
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

  function handleFontFamilyChange(event: ChangeEvent<HTMLSelectElement>) {
    if (!editor) return;
    const val = event.target.value;
    if (val === FONT_FAMILIES[0].value) {
      editor.chain().focus().unsetFontFamily().run();
    } else {
      editor.chain().focus().setFontFamily(val).run();
    }
  }

  function handleFontSizeChange(event: ChangeEvent<HTMLSelectElement>) {
    if (!editor) return;
    const val = event.target.value;
    if (!val) {
      editor.chain().focus().unsetFontSize().run();
    } else {
      editor.chain().focus().setFontSize(val).run();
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
      setImageUrlError('Enter a valid image or GIF URL.');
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
      editor.commands.setYoutubeVideo({
        src: parsed.src,
        start: parsed.start,
        width: 640,
        height: 360,
      });
    } else {
      editor
        .chain()
        .focus()
        .setVideoEmbed({
          src: parsed.src,
          provider: parsed.provider,
        })
        .run();
    }

    setVideoUrl('');
    setVideoError(null);
    setPopover('none');
  }

  function handleSetImageWidth(width: ImageWidth) {
    if (!editor) return;
    editor.chain().focus().updateAttributes('image', { width }).run();
  }

  function handleSetImageAlign(align: ImageAlign) {
    if (!editor) return;
    editor.chain().focus().updateAttributes('image', { align }).run();
  }

  function handleOpenAltEditor() {
    setSelectedAltDraft(currentImageAlt);
    setEditingAlt((prev) => !prev);
  }

  function handleApplyAlt(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    editor.chain().focus().updateAttributes('image', { alt: selectedAltDraft.trim() }).run();
    setEditingAlt(false);
  }

  function handleRemoveSelectedNode() {
    if (!editor) return;
    editor.chain().focus().deleteSelection().run();
    setEditingAlt(false);
  }

  return (
    <div className="bdb-toolbar-wrap">
      <div className="bdb-toolbar" role="toolbar" aria-label="Rich text formatting">
        {/* Undo / Redo */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className="bdb-tb-btn"
            title="Undo (Ctrl+Z)"
            disabled={isDisabled || !editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="bdb-tb-btn"
            title="Redo (Ctrl+Y)"
            disabled={isDisabled || !editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Block style, Font family, Font size */}
        <div className="bdb-toolbar-group">
          <select
            className="bdb-tb-select"
            aria-label="Block style"
            title="Block style"
            disabled={isDisabled}
            value={currentBlockValue}
            onChange={handleBlockChange}
          >
            <option value="p">Paragraph</option>
            <option value="h1">Heading 1</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
          </select>

          <select
            className="bdb-tb-select bdb-tb-select--narrow"
            aria-label="Font family"
            title="Font family"
            disabled={isDisabled}
            value={currentFontFamily}
            onChange={handleFontFamilyChange}
          >
            {FONT_FAMILIES.map((font) => (
              <option key={font.label} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>

          <select
            className="bdb-tb-select bdb-tb-select--size"
            aria-label="Font size"
            title="Font size"
            disabled={isDisabled}
            value={currentFontSize}
            onChange={handleFontSizeChange}
          >
            <option value="">Size</option>
            {FONT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Inline formatting */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('bold') ? ' is-active' : ''}`}
            title="Bold (Ctrl+B)"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold size={13} strokeWidth={2} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('italic') ? ' is-active' : ''}`}
            title="Italic (Ctrl+I)"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('underline') ? ' is-active' : ''}`}
            title="Underline (Ctrl+U)"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('strike') ? ' is-active' : ''}`}
            title="Strikethrough"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Color & Highlight */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className={`bdb-tb-btn bdb-tb-btn--color${popover === 'color' ? ' is-active' : ''}`}
            title="Text color"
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
            title="Highlight"
            disabled={isDisabled}
            onClick={() => togglePopover('highlight')}
          >
            <Highlighter size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Alignment */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive({ textAlign: 'left' }) ? ' is-active' : ''}`}
            title="Align left"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
          >
            <AlignLeft size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive({ textAlign: 'center' }) ? ' is-active' : ''}`}
            title="Align center"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
          >
            <AlignCenter size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive({ textAlign: 'right' }) ? ' is-active' : ''}`}
            title="Align right"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
          >
            <AlignRight size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Lists, Quote, HR */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('bulletList') ? ' is-active' : ''}`}
            title="Bullet list"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('orderedList') ? ' is-active' : ''}`}
            title="Ordered list"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className={`bdb-tb-btn${editor.isActive('blockquote') ? ' is-active' : ''}`}
            title="Blockquote"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote size={13} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            className="bdb-tb-btn"
            title="Horizontal rule"
            disabled={isDisabled}
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus size={13} strokeWidth={1.75} />
          </button>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* Link, Image/GIF, Video */}
        <div className="bdb-toolbar-group">
          <button
            type="button"
            className={`bdb-tb-btn bdb-tb-btn--text${editor.isActive('link') || popover === 'link' ? ' is-active' : ''}`}
            title="Insert or edit link"
            disabled={isDisabled}
            onClick={() => togglePopover('link')}
          >
            <Link2 size={13} strokeWidth={1.75} />
            <span>Link</span>
          </button>

          <button
            type="button"
            className="bdb-tb-btn bdb-tb-btn--text"
            title="Upload PNG, JPG, GIF, WebP, or SVG"
            disabled={isDisabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImagePlus size={13} strokeWidth={1.75} />
            <span>Image/GIF</span>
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
            title="Insert image or GIF by URL"
            disabled={isDisabled}
            onClick={() => togglePopover('image-url')}
          >
            <span>Img URL</span>
          </button>

          <button
            type="button"
            className={`bdb-tb-btn bdb-tb-btn--text${popover === 'video' ? ' is-active' : ''}`}
            title="Embed YouTube, Vimeo, or Bilibili video"
            disabled={isDisabled}
            onClick={() => togglePopover('video')}
          >
            <Video size={13} strokeWidth={1.75} />
            <span>+ Video</span>
          </button>
        </div>
      </div>

      {/* Inline Popover: Text Color */}
      {popover === 'color' && (
        <div className="bdb-inline-bar" role="region" aria-label="Text color picker">
          <span className="bdb-inline-label">Color:</span>
          <div className="bdb-swatch-row">
            {TEXT_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch.value}
                type="button"
                className={`bdb-swatch-btn${currentColor.toLowerCase() === swatch.value ? ' is-active' : ''}`}
                title={`${swatch.label} (${swatch.value})`}
                onClick={() => {
                  editor.chain().focus().setColor(swatch.value).run();
                  setPopover('none');
                }}
              >
                <span className="bdb-swatch-chip" style={{ backgroundColor: swatch.value }} />
              </button>
            ))}
            <label className="bdb-color-native-wrap" title="Custom color">
              <span>Custom</span>
              <input
                type="color"
                className="bdb-color-native"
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
            Reset
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Close"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Inline Popover: Highlight */}
      {popover === 'highlight' && (
        <div className="bdb-inline-bar" role="region" aria-label="Highlight color picker">
          <span className="bdb-inline-label">Highlight:</span>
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
            Clear
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Close"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Inline Popover: Link */}
      {popover === 'link' && (
        <form className="bdb-inline-bar" onSubmit={handleApplyLink} onKeyDown={handleInlineKeyDown}>
          <span className="bdb-inline-label">Link URL:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="https://example.com"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            autoFocus
          />
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            Apply
          </button>
          {editor.isActive('link') && (
            <button type="button" className="bdb-inline-btn" onClick={handleRemoveLink}>
              Remove
            </button>
          )}
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Close"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
        </form>
      )}

      {/* Inline Popover: Image by URL */}
      {popover === 'image-url' && (
        <form
          className="bdb-inline-bar"
          onSubmit={handleInsertImageUrl}
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">Image URL:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="https://.../archive.gif"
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
            placeholder="Alt text (optional)"
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
          />
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            Insert
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Close"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
          {imageUrlError && <span className="bdb-inline-error">{imageUrlError}</span>}
        </form>
      )}

      {/* Inline Popover: Unified Video Embed (YouTube / Vimeo / Bilibili) */}
      {popover === 'video' && (
        <form
          className="bdb-inline-bar"
          onSubmit={handleInsertVideo}
          onKeyDown={handleInlineKeyDown}
        >
          <span className="bdb-inline-label">Video URL:</span>
          <input
            type="text"
            className="bdb-inline-input"
            placeholder="YouTube, Vimeo, or Bilibili URL"
            value={videoUrl}
            onChange={(e) => {
              setVideoUrl(e.target.value);
              setVideoError(null);
            }}
            autoFocus
          />
          <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
            Embed
          </button>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Close"
            onClick={() => setPopover('none')}
          >
            <X size={12} />
          </button>
          {videoError && <span className="bdb-inline-error">{videoError}</span>}
        </form>
      )}

      {/* Upload status / error strip */}
      {uploadingName && (
        <div className="bdb-status-bar" role="status" aria-live="polite">
          Uploading {uploadingName}...
        </div>
      )}
      {uploadError && (
        <div className="bdb-status-bar bdb-status-bar--error" role="alert">
          <span>Upload error: {uploadError}</span>
          <button
            type="button"
            className="bdb-inline-btn bdb-inline-close"
            title="Dismiss error"
            onClick={onDismissUploadError}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Selected Image Control Bar */}
      {isImageSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="Image controls">
          <span className="bdb-inline-label">Image:</span>
          <div className="bdb-media-group">
            {IMAGE_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                className={`bdb-inline-btn${currentImageWidth === w ? ' is-active' : ''}`}
                onClick={() => handleSetImageWidth(w)}
              >
                {w}
              </button>
            ))}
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
                {a.charAt(0).toUpperCase() + a.slice(1)}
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
              Alt
            </button>
            <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
              Remove
            </button>
          </div>
          {editingAlt && (
            <form className="bdb-alt-form" onSubmit={handleApplyAlt} onKeyDown={handleInlineKeyDown}>
              <input
                type="text"
                className="bdb-inline-input bdb-inline-input--short"
                placeholder="Describe image..."
                value={selectedAltDraft}
                onChange={(e) => setSelectedAltDraft(e.target.value)}
                autoFocus
              />
              <button type="submit" className="bdb-inline-btn bdb-inline-btn--primary">
                Save Alt
              </button>
              <button
                type="button"
                className="bdb-inline-btn"
                onClick={() => setEditingAlt(false)}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      )}

      {/* Selected Video Control Bar */}
      {isVideoSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="Video controls">
          <span className="bdb-inline-label">Video embed selected:</span>
          <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
