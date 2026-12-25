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

  // 链接弹窗状态
  const [linkUrl, setLinkUrl] = useState('');

  // 图片链接弹窗状态
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageUrlError, setImageUrlError] = useState<string | null>(null);

  // 视频嵌入弹窗状态
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState<string | null>(null);

  // 已选图片说明文字（Alt）编辑状态
  const [editingAlt, setEditingAlt] = useState(false);
  const [selectedAltDraft, setSelectedAltDraft] = useState('');

  const isImageSelected = Boolean(editor?.isActive('image'));
  const isVideoSelected = Boolean(editor?.isActive('youtube') || editor?.isActive('videoEmbed'));
  const imageAttrs = isImageSelected && editor ? editor.getAttributes('image') : {};
  const selectedImageSrc = typeof imageAttrs.src === 'string' ? imageAttrs.src : '';

  // 切换页面时关闭临时浮层
  useEffect(() => {
    setPopover('none');
    setEditingAlt(false);
    setVideoError(null);
    setImageUrlError(null);
  }, [resetSignal]);

  // 取消选中图片或切换到其他图片时关闭说明文字编辑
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
      <div className="bdb-toolbar" role="toolbar" aria-label="富文本格式工具栏">
        {/* 撤销 / 重做 */}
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

        {/* 段落样式、字体、字号 */}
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

          <select
            className="bdb-tb-select bdb-tb-select--narrow"
            aria-label="字体"
            title="字体"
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
            aria-label="字号"
            title="字号"
            disabled={isDisabled}
            value={currentFontSize}
            onChange={handleFontSizeChange}
          >
            <option value="">字号/默认</option>
            {FONT_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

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
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* 文字颜色与高亮 */}
        <div className="bdb-toolbar-group">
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
        </div>

        <span className="bdb-toolbar-sep" aria-hidden="true" />

        {/* 对齐方式 */}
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

        {/* 列表、引用、分割线 */}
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

        {/* 链接、上传图片/GIF、图片链接、插入视频 */}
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
        </div>
      </div>

      {/* 行内浮层：文字颜色 */}
      {popover === 'color' && (
        <div className="bdb-inline-bar" role="region" aria-label="文字颜色选择">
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
        <div className="bdb-inline-bar" role="region" aria-label="文字高亮选择">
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

      {/* 已选图片控制条 */}
      {isImageSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="图片设置">
          <span className="bdb-inline-label">图片:</span>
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
                {IMAGE_ALIGN_LABELS[a]}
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

      {/* 已选视频控制条 */}
      {isVideoSelected && !disabled && (
        <div className="bdb-inline-bar bdb-media-bar" role="region" aria-label="视频设置">
          <span className="bdb-inline-label">已选视频:</span>
          <button type="button" className="bdb-inline-btn" onClick={handleRemoveSelectedNode}>
            删除视频
          </button>
        </div>
      )}
    </div>
  );
}
