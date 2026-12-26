import {
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { Link } from 'wouter';
import { FONT_CATALOG, buildFontCssValue } from '../../shared/fonts';
import type {
  CustomFont,
  PageSticker,
  StickerBlendMode,
  StickerBorderStyle,
  StickerMobileBehavior,
} from '../../shared/schema';
import { ensureGoogleFontLoaded } from '../lib/fontLoader';
import { isSafeHrefUrl, isSafeMediaUrl } from '../lib/themeEngine';

export interface StickerToolbarProps {
  stickers: readonly PageSticker[];
  selectedStickerId: string | null;
  customFonts: readonly CustomFont[];
  googleFonts: readonly string[];
  disabled?: boolean;
  onSelectSticker: (id: string | null) => void;
  onAddSticker: (sticker: PageSticker) => void;
  onUpdateSticker: (id: string, patch: Partial<PageSticker>) => void;
  onDuplicateSticker: (id: string) => void;
  onDeleteSticker: (id: string) => void;
  onUploadImage: (file: File) => Promise<string>;
}

export interface StickerLayerProps {
  stickers: readonly PageSticker[];
  stageRef: RefObject<HTMLDivElement | null>;
  isEditMode: boolean;
  selectedStickerId: string | null;
  disabled?: boolean;
  onSelectSticker: (id: string | null) => void;
  onUpdateSticker: (id: string, patch: Partial<PageSticker>) => void;
}

export interface StickerMobileCollageProps {
  stickers: readonly PageSticker[];
  isEditMode: boolean;
}

function makeStickerId(): string {
  return `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function renderStickerVisual(sticker: PageSticker) {
  if (sticker.kind === 'image') {
    if (!isSafeMediaUrl(sticker.src)) {
      return <div className="sticker-broken">[无效图片]</div>;
    }
    return (
      <img
        src={sticker.src}
        alt={sticker.alt ?? ''}
        className="sticker-img"
        draggable={false}
      />
    );
  }

  const borderStyle = sticker.borderStyle ?? 'solid';
  const textStyle: CSSProperties = {
    color: sticker.textColor || '#000000',
    backgroundColor: sticker.bgColor || 'transparent',
    border:
      borderStyle === 'none'
        ? 'none'
        : `1px ${borderStyle} ${sticker.textColor || '#000000'}`,
    fontFamily: sticker.fontFamily || undefined,
    fontSize: sticker.fontSizePx ? `${sticker.fontSizePx}px` : '18px',
  };

  return (
    <div className="sticker-text-box" style={textStyle}>
      {sticker.text || 'TEXT'}
    </div>
  );
}

export function StickerToolbar({
  stickers,
  selectedStickerId,
  customFonts,
  googleFonts,
  disabled = false,
  onSelectSticker,
  onAddSticker,
  onUpdateSticker,
  onDuplicateSticker,
  onDeleteSticker,
  onUploadImage,
}: StickerToolbarProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selected =
    stickers.find((item) => item.id === selectedStickerId) ?? null;

  const canAddMore = stickers.length < 30;

  const createImageSticker = (src: string, alt = '') => {
    const offset = (stickers.length % 5) * 6;
    const sticker: PageSticker = {
      id: makeStickerId(),
      kind: 'image',
      src,
      alt,
      x: clamp(50 + offset - 10, 15, 85),
      y: clamp(32 + offset, 15, 80),
      widthPct: 28,
      rotation: 0,
      opacity: 1,
      zIndex: 5,
      blendMode: 'normal',
      mobileBehavior: 'scale',
    };
    onAddSticker(sticker);
    onSelectSticker(sticker.id);
  };

  const handleUploadFile = async (file: File) => {
    if (!canAddMore) {
      setError('单页最多添加 30 个贴纸');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const url = await onUploadImage(file);
      createImageSticker(url, file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : '贴纸上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleUrlSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isSafeMediaUrl(trimmed)) {
      setError('请输入有效的 https:// 或 /api/media 图片链接');
      return;
    }
    if (!canAddMore) {
      setError('单页最多添加 30 个贴纸');
      return;
    }
    setError(null);
    createImageSticker(trimmed);
    setUrlInput('');
    setShowUrlForm(false);
  };

  const handleAddTextSticker = () => {
    if (!canAddMore) {
      setError('单页最多添加 30 个贴纸');
      return;
    }
    setError(null);
    const offset = (stickers.length % 5) * 6;
    const sticker: PageSticker = {
      id: makeStickerId(),
      kind: 'text',
      text: 'ARCHIVE // 2026',
      textColor: '#000000',
      bgColor: '#ffffff',
      borderStyle: 'solid',
      fontSizePx: 18,
      x: clamp(48 + offset - 10, 15, 85),
      y: clamp(28 + offset, 15, 80),
      widthPct: 32,
      rotation: -4,
      opacity: 1,
      zIndex: 6,
      blendMode: 'normal',
      mobileBehavior: 'scale',
    };
    onAddSticker(sticker);
    onSelectSticker(sticker.id);
  };

  return (
    <div className="studio-panel" role="region" aria-label="贴纸图层控制栏">
      <div className="studio-panel-head">
        <span className="studio-panel-title">
          贴纸图层模式（可直接拖拽移动、拉动右下角缩放，共 {stickers.length}/30
          个）
        </span>
        <div className="studio-row-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
            className="studio-hidden-file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleUploadFile(file);
            }}
          />
          <button
            type="button"
            className="retro-btn retro-btn-primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading || !canAddMore}
          >
            {uploading ? '[ 上传中... ]' : '[ + 上传图片/GIF 贴纸 ]'}
          </button>
          <button
            type="button"
            className={`retro-btn${showUrlForm ? ' retro-btn-active' : ''}`}
            onClick={() => setShowUrlForm((prev) => !prev)}
            disabled={disabled || !canAddMore}
          >
            [ + 图片链接贴纸 ]
          </button>
          <button
            type="button"
            className="retro-btn"
            onClick={handleAddTextSticker}
            disabled={disabled || !canAddMore}
          >
            [ + 文字贴纸 ]
          </button>
        </div>
      </div>

      {error && <p className="studio-error">{error}</p>}

      {showUrlForm && (
        <form className="studio-row-wrap studio-mt-sm" onSubmit={handleUrlSubmit}>
          <input
            type="text"
            className="studio-input studio-input-grow"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="粘贴图片 / 透明 PNG / GIF 链接 (https://...)"
            disabled={disabled}
            required
          />
          <button
            type="submit"
            className="retro-btn retro-btn-primary"
            disabled={disabled || !urlInput.trim()}
          >
            [ 添加 ]
          </button>
          <button
            type="button"
            className="retro-btn"
            onClick={() => setShowUrlForm(false)}
          >
            [ 取消 ]
          </button>
        </form>
      )}

      {stickers.length > 0 && (
        <div className="sticker-chip-list">
          {stickers.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`dir-mini-btn${item.id === selectedStickerId ? ' dir-mini-btn-active' : ''}`}
              onClick={() => onSelectSticker(item.id)}
            >
              #{idx + 1}{' '}
              {item.kind === 'text'
                ? (item.text || '文字').slice(0, 10)
                : item.alt || '图片贴纸'}
            </button>
          ))}
        </div>
      )}

      {selected ? (
        <div className="sticker-inspector">
          <div className="sticker-inspector-head">
            <span className="studio-section-title">
              已选贴纸属性 ({selected.kind === 'image' ? '图片/GIF' : '文字'})
            </span>
            <div className="studio-row-wrap">
              <button
                type="button"
                className="retro-btn"
                onClick={() => onDuplicateSticker(selected.id)}
                disabled={disabled || !canAddMore}
              >
                [ 复制 ]
              </button>
              <button
                type="button"
                className="retro-btn"
                onClick={() => onDeleteSticker(selected.id)}
                disabled={disabled}
              >
                [ 删除 ]
              </button>
            </div>
          </div>

          <div className="studio-grid studio-grid-4">
            <label className="studio-field">
              <span>宽度 ({Math.round(selected.widthPct)}%)</span>
              <input
                type="range"
                min={4}
                max={90}
                value={Math.round(selected.widthPct)}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    widthPct: Number(e.target.value),
                  })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>旋转角度 ({Math.round(selected.rotation)}°)</span>
              <input
                type="range"
                min={-180}
                max={180}
                value={Math.round(selected.rotation)}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    rotation: Number(e.target.value),
                  })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>透明度 ({Math.round(selected.opacity * 100)}%)</span>
              <input
                type="range"
                min={5}
                max={100}
                value={Math.round(selected.opacity * 100)}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    opacity: Number(e.target.value) / 100,
                  })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>
                层级 (
                {selected.zIndex < 0
                  ? '正文下方 -1'
                  : `正文上方 +${selected.zIndex}`}
                )
              </span>
              <input
                type="range"
                min={-1}
                max={20}
                value={selected.zIndex}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    zIndex: Number(e.target.value),
                  })
                }
                disabled={disabled}
              />
            </label>
          </div>

          <div className="studio-grid studio-grid-3 studio-mt-sm">
            <label className="studio-field">
              <span>混合模式</span>
              <select
                className="studio-select"
                value={selected.blendMode}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    blendMode: e.target.value as StickerBlendMode,
                  })
                }
                disabled={disabled}
              >
                <option value="normal">正常 (normal)</option>
                <option value="multiply">正片叠底 (multiply)</option>
                <option value="difference">差值反色 (difference)</option>
                <option value="screen">滤色 (screen)</option>
                <option value="overlay">叠加 (overlay)</option>
              </select>
            </label>

            <label className="studio-field">
              <span>移动端表现 (≤ 820px)</span>
              <select
                className="studio-select"
                value={selected.mobileBehavior}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    mobileBehavior: e.target.value as StickerMobileBehavior,
                  })
                }
                disabled={disabled}
              >
                <option value="scale">自适应缩放（安全限位）</option>
                <option value="below">移至正文下方拼贴栏</option>
                <option value="hide">小屏隐藏</option>
              </select>
            </label>

            <label className="studio-field">
              <span>点击跳转链接（可选）</span>
              <input
                type="text"
                className="studio-input"
                value={selected.href ?? ''}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    href: e.target.value.trim() || undefined,
                  })
                }
                placeholder="https://... 或 /project"
                disabled={disabled}
              />
            </label>
          </div>

          {selected.kind === 'text' && (
            <div className="studio-grid studio-grid-4 studio-mt-sm">
              <label className="studio-field studio-col-span-2">
                <span>贴纸文字内容</span>
                <input
                  type="text"
                  className="studio-input"
                  value={selected.text ?? ''}
                  onChange={(e) =>
                    onUpdateSticker(selected.id, { text: e.target.value })
                  }
                  maxLength={500}
                  disabled={disabled}
                />
              </label>

              <label className="studio-field">
                <span>字号 ({selected.fontSizePx ?? 18}px)</span>
                <input
                  type="range"
                  min={8}
                  max={120}
                  value={selected.fontSizePx ?? 18}
                  onChange={(e) =>
                    onUpdateSticker(selected.id, {
                      fontSizePx: Number(e.target.value),
                    })
                  }
                  disabled={disabled}
                />
              </label>

              <label className="studio-field">
                <span>边框样式</span>
                <select
                  className="studio-select"
                  value={selected.borderStyle ?? 'solid'}
                  onChange={(e) =>
                    onUpdateSticker(selected.id, {
                      borderStyle: e.target.value as StickerBorderStyle,
                    })
                  }
                  disabled={disabled}
                >
                  <option value="none">无边框</option>
                  <option value="solid">实线边框</option>
                  <option value="dashed">虚线边框</option>
                </select>
              </label>

              <div className="studio-color-field">
                <span className="studio-field-label">文字颜色</span>
                <div className="studio-color-row">
                  <input
                    type="color"
                    className="studio-color-input"
                    value={selected.textColor || '#000000'}
                    onChange={(e) =>
                      onUpdateSticker(selected.id, {
                        textColor: e.target.value,
                      })
                    }
                    disabled={disabled}
                  />
                  <span className="studio-color-code">
                    {selected.textColor || '#000000'}
                  </span>
                </div>
              </div>

              <div className="studio-color-field">
                <span className="studio-field-label">背景底色</span>
                <div className="studio-color-row">
                  <input
                    type="color"
                    className="studio-color-input"
                    value={
                      selected.bgColor && selected.bgColor !== 'transparent'
                        ? selected.bgColor
                        : '#ffffff'
                    }
                    onChange={(e) =>
                      onUpdateSticker(selected.id, { bgColor: e.target.value })
                    }
                    disabled={disabled}
                  />
                  <button
                    type="button"
                    className="dir-mini-btn"
                    onClick={() =>
                      onUpdateSticker(selected.id, {
                        bgColor:
                          selected.bgColor === 'transparent'
                            ? '#ffffff'
                            : 'transparent',
                      })
                    }
                    disabled={disabled}
                  >
                    {selected.bgColor === 'transparent' ? '已透明' : '设为透明'}
                  </button>
                </div>
              </div>

              <label className="studio-field studio-col-span-2">
                <span>字体</span>
                <select
                  className="studio-select"
                  value={selected.fontFamily ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const hit = FONT_CATALOG.find(
                      (entry) => entry.cssValue === val,
                    );
                    if (hit && hit.source === 'google') {
                      ensureGoogleFontLoaded(hit.family, hit.weights);
                    }
                    onUpdateSticker(selected.id, {
                      fontFamily: val || undefined,
                    });
                  }}
                  disabled={disabled}
                >
                  <option value="">跟随全站默认字体</option>
                  {customFonts.map((f) => (
                    <option key={f.id} value={buildFontCssValue(f.name)}>
                      [自定义] {f.name}
                    </option>
                  ))}
                  {googleFonts.map((gf) => (
                    <option key={`g-${gf}`} value={buildFontCssValue(gf)}>
                      [Google] {gf}
                    </option>
                  ))}
                  {FONT_CATALOG.map((entry) => (
                    <option key={entry.id} value={entry.cssValue}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      ) : (
        <p className="studio-hint">
          {stickers.length === 0
            ? '点击上方按钮上传透明 PNG / GIF 或添加文字贴纸，随后可在下方页面画布中自由拖拽定位与缩放。'
            : '点击页面中的任意贴纸（或上方编号标签）即可调整旋转、透明度、层级、混合模式与移动端显示方式。'}
        </p>
      )}
    </div>
  );
}

interface DragSession {
  mode: 'move' | 'resize';
  stickerId: string;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startWidthPct: number;
  stageWidth: number;
  stageHeight: number;
}

export function StickerLayer({
  stickers,
  stageRef,
  isEditMode,
  selectedStickerId,
  disabled = false,
  onSelectSticker,
  onUpdateSticker,
}: StickerLayerProps) {
  const dragRef = useRef<DragSession | null>(null);

  if (stickers.length === 0) return null;

  const beginDrag = (
    event: ReactPointerEvent<HTMLElement>,
    sticker: PageSticker,
    mode: 'move' | 'resize',
  ) => {
    if (!isEditMode || disabled) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;

    event.preventDefault();
    event.stopPropagation();

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    onSelectSticker(sticker.id);
    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      mode,
      stickerId: sticker.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: sticker.x,
      startY: sticker.y,
      startWidthPct: sticker.widthPct,
      stageWidth: rect.width,
      stageHeight: rect.height,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    if (!session) return;
    event.preventDefault();
    event.stopPropagation();

    const dx = event.clientX - session.startClientX;
    const dy = event.clientY - session.startClientY;

    if (session.mode === 'move') {
      const nextX = clamp(
        session.startX + (dx / session.stageWidth) * 100,
        0,
        100,
      );
      const nextY = clamp(
        session.startY + (dy / session.stageHeight) * 100,
        0,
        100,
      );
      onUpdateSticker(session.stickerId, {
        x: round1(nextX),
        y: round1(nextY),
      });
    } else {
      const nextWidth = clamp(
        session.startWidthPct + (dx / session.stageWidth) * 100,
        4,
        90,
      );
      onUpdateSticker(session.stickerId, {
        widthPct: round1(nextWidth),
      });
    }
  };

  const endDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  return (
    <>
      {stickers.map((sticker) => {
        const isSelected = isEditMode && sticker.id === selectedStickerId;
        const safeHref = isSafeHrefUrl(sticker.href)
          ? sticker.href?.trim()
          : undefined;
        const isInteractiveVisitor = !isEditMode && Boolean(safeHref);
        const computedZ = sticker.zIndex < 0 ? 0 : sticker.zIndex + 2;

        const style = {
          '--sx': `${sticker.x}%`,
          '--sy': `${sticker.y}%`,
          '--sw': `${sticker.widthPct}%`,
          '--srot': `${sticker.rotation}deg`,
          opacity: sticker.opacity,
          zIndex: computedZ,
          mixBlendMode: sticker.blendMode,
        } as CSSProperties;

        const className = [
          'sticker-item',
          isEditMode ? 'sticker-item-editable' : 'sticker-item-visitor',
          isInteractiveVisitor ? 'sticker-item-linked' : '',
          isSelected ? 'sticker-item-selected' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const visual = renderStickerVisual(sticker);

        if (isEditMode) {
          return (
            <div
              key={sticker.id}
              className={className}
              style={style}
              data-mobile-behavior={sticker.mobileBehavior}
              onPointerDown={(e) => beginDrag(e, sticker, 'move')}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              role="button"
              tabIndex={0}
              aria-label={`贴纸 ${sticker.kind === 'text' ? sticker.text || '文字' : sticker.alt || '图片'}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectSticker(sticker.id);
                }
              }}
            >
              {visual}
              {sticker.mobileBehavior === 'hide' && (
                <span className="sticker-edit-badge">仅桌面端</span>
              )}
              {isSelected && (
                <span
                  className="sticker-resize-handle"
                  title="拖拽缩放贴纸宽度"
                  onPointerDown={(e) => beginDrag(e, sticker, 'resize')}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                />
              )}
            </div>
          );
        }

        if (safeHref) {
          const isInternal = safeHref.startsWith('/');
          return (
            <div
              key={sticker.id}
              className={className}
              style={style}
              data-mobile-behavior={sticker.mobileBehavior}
            >
              {isInternal ? (
                <Link href={safeHref} className="sticker-link-wrap">
                  {visual}
                </Link>
              ) : (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="sticker-link-wrap"
                >
                  {visual}
                </a>
              )}
            </div>
          );
        }

        return (
          <div
            key={sticker.id}
            className={className}
            style={style}
            data-mobile-behavior={sticker.mobileBehavior}
            aria-hidden={sticker.kind === 'image' && !sticker.alt}
          >
            {visual}
          </div>
        );
      })}
    </>
  );
}

/**
 * Responsive mobile collage strip for stickers configured with `mobileBehavior: 'below'`.
 * Shown only on <= 820px screens in visitor / preview mode so stickers never block reading.
 */
export function StickerMobileCollage({
  stickers,
  isEditMode,
}: StickerMobileCollageProps) {
  if (isEditMode) return null;
  const belowStickers = stickers.filter(
    (item) => item.mobileBehavior === 'below',
  );
  if (belowStickers.length === 0) return null;

  return (
    <div className="sticker-mobile-collage" aria-label="Page stickers">
      {belowStickers.map((sticker) => {
        const safeHref = isSafeHrefUrl(sticker.href)
          ? sticker.href?.trim()
          : undefined;
        const visual = renderStickerVisual(sticker);
        const itemStyle: CSSProperties = {
          opacity: sticker.opacity,
          mixBlendMode: sticker.blendMode,
        };

        if (safeHref) {
          const isInternal = safeHref.startsWith('/');
          return (
            <div key={sticker.id} className="sticker-collage-item" style={itemStyle}>
              {isInternal ? (
                <Link href={safeHref} className="sticker-link-wrap">
                  {visual}
                </Link>
              ) : (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="sticker-link-wrap"
                >
                  {visual}
                </a>
              )}
            </div>
          );
        }

        return (
          <div key={sticker.id} className="sticker-collage-item" style={itemStyle}>
            {visual}
          </div>
        );
      })}
    </div>
  );
}
