import {
  useCallback,
  useEffect,
  useLayoutEffect,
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

const MAX_STICKERS = 50;
const MAX_STICKER_Y_PX = 5000;
const DRAG_MAX_Y_PX = 3000;
const BASE_STAGE_MIN_HEIGHT = 220;
const STAGE_BOTTOM_PAD = 24;

export interface StickerToolbarProps {
  stickers: readonly PageSticker[];
  selectedStickerId: string | null;
  stageRef: RefObject<HTMLDivElement | null>;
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

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 820px)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(max-width: 820px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };
    setIsMobile(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => {
      mql.removeEventListener('change', handleChange);
    };
  }, []);

  return isMobile;
}

function getDefaultNewStickerYPx(
  stageRef: RefObject<HTMLDivElement | null>,
  count: number,
): number {
  const contentEl = stageRef.current?.querySelector<HTMLElement>(
    '.archive-stage-content',
  );
  const contentHeight = contentEl?.getBoundingClientRect().height ?? 160;
  const base = Math.max(20, Math.round(contentHeight + 24));
  const stagger = (count % 4) * 32;
  return clamp(base + stagger, 0, DRAG_MAX_Y_PX);
}

function resolveCurrentYPxFromStage(
  sticker: PageSticker,
  stageRef: RefObject<HTMLDivElement | null>,
): number {
  if (typeof sticker.yPx === 'number') {
    return sticker.yPx;
  }
  const stageEl = stageRef.current;
  if (!stageEl) return 0;
  const stageRect = stageEl.getBoundingClientRect();
  const node = stageEl.querySelector<HTMLElement>(
    `[data-sticker-id="${CSS.escape(sticker.id)}"]`,
  );
  const unrotatedHeight = node?.offsetHeight ?? 0;
  return round1(
    clamp((sticker.y / 100) * stageRect.height - unrotatedHeight / 2, 0, MAX_STICKER_Y_PX),
  );
}

function renderStickerVisual(
  sticker: PageSticker,
  onImageLoad?: () => void,
) {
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
        onLoad={onImageLoad}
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
  stageRef,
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

  const canAddMore = stickers.length < MAX_STICKERS;

  const createImageSticker = (src: string, alt = '') => {
    const offset = (stickers.length % 5) * 6;
    const sticker: PageSticker = {
      id: makeStickerId(),
      kind: 'image',
      src,
      alt,
      x: clamp(50 + offset - 12, 15, 85),
      y: 30,
      yPx: getDefaultNewStickerYPx(stageRef, stickers.length),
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
      setError(`单页最多添加 ${MAX_STICKERS} 个贴纸`);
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
      setError(`单页最多添加 ${MAX_STICKERS} 个贴纸`);
      return;
    }
    setError(null);
    createImageSticker(trimmed);
    setUrlInput('');
    setShowUrlForm(false);
  };

  const handleAddTextSticker = () => {
    if (!canAddMore) {
      setError(`单页最多添加 ${MAX_STICKERS} 个贴纸`);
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
      x: clamp(48 + offset - 12, 15, 85),
      y: 30,
      yPx: getDefaultNewStickerYPx(stageRef, stickers.length),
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

  const selectedYPx = selected
    ? Math.round(resolveCurrentYPxFromStage(selected, stageRef))
    : 0;
  const ySliderMax = Math.max(1200, Math.ceil((selectedYPx + 400) / 200) * 200);

  return (
    <div className="studio-panel" role="region" aria-label="贴纸图层控制栏">
      <div className="studio-panel-head">
        <span className="studio-panel-title">
          贴纸图层模式（像素级锚定，编辑与访客预览 100% 一致，共{' '}
          {stickers.length}/{MAX_STICKERS} 个）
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
              {typeof selected.yPx !== 'number' ? ' · 旧版百分比定位' : ''}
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

          <div className="studio-grid studio-grid-2">
            <label className="studio-field">
              <span>横向位置 X ({round1(selected.x)}%)</span>
              <div className="sticker-range-num">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={selected.x}
                  onChange={(e) =>
                    onUpdateSticker(selected.id, {
                      x: clamp(Number(e.target.value), 0, 100),
                    })
                  }
                  disabled={disabled}
                />
                <input
                  type="number"
                  className="studio-input sticker-num-input"
                  min={0}
                  max={100}
                  step={1}
                  value={round1(selected.x)}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (!Number.isNaN(num)) {
                      onUpdateSticker(selected.id, { x: clamp(num, 0, 100) });
                    }
                  }}
                  disabled={disabled}
                />
              </div>
            </label>

            <label className="studio-field">
              <span>纵向位置 Y ({selectedYPx}px，距顶部)</span>
              <div className="sticker-range-num">
                <input
                  type="range"
                  min={0}
                  max={Math.min(MAX_STICKER_Y_PX, ySliderMax)}
                  step={2}
                  value={selectedYPx}
                  onChange={(e) =>
                    onUpdateSticker(selected.id, {
                      yPx: clamp(Number(e.target.value), 0, MAX_STICKER_Y_PX),
                    })
                  }
                  disabled={disabled}
                />
                <input
                  type="number"
                  className="studio-input sticker-num-input"
                  min={0}
                  max={MAX_STICKER_Y_PX}
                  step={1}
                  value={selectedYPx}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (!Number.isNaN(num)) {
                      onUpdateSticker(selected.id, {
                        yPx: clamp(Math.round(num), 0, MAX_STICKER_Y_PX),
                      });
                    }
                  }}
                  disabled={disabled}
                />
              </div>
            </label>
          </div>

          <div className="studio-grid studio-grid-4 studio-mt-sm">
            <label className="studio-field">
              <span>宽度 ({Math.round(selected.widthPct)}%)</span>
              <input
                type="range"
                min={4}
                max={100}
                value={Math.round(selected.widthPct)}
                onChange={(e) =>
                  onUpdateSticker(selected.id, {
                    widthPct: clamp(Number(e.target.value), 4, 100),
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
                  maxLength={2000}
                  disabled={disabled}
                />
              </label>

              <label className="studio-field">
                <span>字号 ({selected.fontSizePx ?? 18}px)</span>
                <input
                  type="range"
                  min={8}
                  max={160}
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
            ? '点击上方按钮上传透明 PNG / GIF 或添加文字贴纸，默认放置于正文下方并采用像素级定位，与访客视图完全一致。'
            : '点击画布中任意贴纸（或上方编号标签）即可拖拽定位、缩放或调整旋转/透明度/层级/混合模式。'}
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
  startYPx: number;
  startWidthPct: number;
  stageWidth: number;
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
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const isMobile = useIsMobileViewport();

  const recomputeStageMinHeight = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    if (stickers.length === 0) {
      stageEl.style.minHeight = '';
      return;
    }

    const stageRect = stageEl.getBoundingClientRect();
    let maxBottom = 0;

    for (const sticker of stickers) {
      // Only pixel-anchored stickers expand stage height (avoids feedback loop on legacy y% stickers).
      if (typeof sticker.yPx !== 'number') continue;
      // On mobile visitor/preview mode, excluded stickers do not take overlay height.
      if (
        isMobile &&
        !isEditMode &&
        (sticker.mobileBehavior === 'below' ||
          sticker.mobileBehavior === 'hide')
      ) {
        continue;
      }

      const el = itemRefs.current.get(sticker.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) continue;
      const bottom = rect.bottom - stageRect.top;
      if (bottom > maxBottom) {
        maxBottom = bottom;
      }
    }

    if (maxBottom > 0) {
      const required = Math.max(
        BASE_STAGE_MIN_HEIGHT,
        Math.ceil(maxBottom + STAGE_BOTTOM_PAD),
      );
      stageEl.style.minHeight = `${required}px`;
    } else {
      stageEl.style.minHeight = '';
    }
  }, [isEditMode, isMobile, stageRef, stickers]);

  useLayoutEffect(() => {
    recomputeStageMinHeight();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (stageRef.current) {
          stageRef.current.style.minHeight = '';
        }
      };
    }

    const observer = new ResizeObserver(() => {
      recomputeStageMinHeight();
    });

    for (const el of itemRefs.current.values()) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [recomputeStageMinHeight, stageRef]);

  // Reset stage minHeight cleanly when StickerLayer unmounts (e.g. switching to Content Edit tab)
  useEffect(() => {
    const stageEl = stageRef.current;
    return () => {
      if (stageEl) {
        stageEl.style.minHeight = '';
      }
    };
  }, [stageRef]);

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

    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0) return;

    const stickerEl = itemRefs.current.get(sticker.id);
    const unrotatedHeight = stickerEl?.offsetHeight ?? 0;
    const startYPx =
      typeof sticker.yPx === 'number'
        ? sticker.yPx
        : round1(
            clamp(
              (sticker.y / 100) * rect.height - unrotatedHeight / 2,
              0,
              DRAG_MAX_Y_PX,
            ),
          );

    onSelectSticker(sticker.id);
    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      mode,
      stickerId: sticker.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: sticker.x,
      startYPx,
      startWidthPct: sticker.widthPct,
      stageWidth: rect.width,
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
      const nextYPx = clamp(session.startYPx + dy, 0, DRAG_MAX_Y_PX);
      onUpdateSticker(session.stickerId, {
        x: round1(nextX),
        yPx: round1(nextYPx),
      });
    } else {
      const nextWidth = clamp(
        session.startWidthPct + (dx / session.stageWidth) * 100,
        4,
        100,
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

  const setItemRef = (id: string) => (el: HTMLDivElement | null) => {
    if (el) {
      itemRefs.current.set(id, el);
    } else {
      itemRefs.current.delete(id);
    }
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
        const hasPxAnchor = typeof sticker.yPx === 'number';

        const style = {
          '--sx': `${sticker.x}%`,
          ...(hasPxAnchor
            ? { '--sy-px': `${sticker.yPx}px` }
            : { '--sy': `${sticker.y}%` }),
          '--sw': `${sticker.widthPct}%`,
          '--srot': `${sticker.rotation}deg`,
          opacity: sticker.opacity,
          zIndex: computedZ,
          mixBlendMode: sticker.blendMode,
        } as unknown as CSSProperties;

        const className = [
          'sticker-item',
          hasPxAnchor ? 'sticker-item-px' : 'sticker-item-legacy-pct',
          isEditMode ? 'sticker-item-editable' : 'sticker-item-visitor',
          isInteractiveVisitor ? 'sticker-item-linked' : '',
          isSelected ? 'sticker-item-selected' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const visual = renderStickerVisual(sticker, recomputeStageMinHeight);

        if (isEditMode) {
          return (
            <div
              key={sticker.id}
              ref={setItemRef(sticker.id)}
              data-sticker-id={sticker.id}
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
              ref={setItemRef(sticker.id)}
              data-sticker-id={sticker.id}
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
            ref={setItemRef(sticker.id)}
            data-sticker-id={sticker.id}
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
