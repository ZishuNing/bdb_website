import { useRef, useState } from 'react';
import {
  FONT_CATALOG,
  FONT_CATEGORY_LABELS,
  buildFontCssValue,
  normalizeGoogleFontName,
  type FontCategory,
} from '../../shared/fonts';
import {
  DEFAULT_SITE_THEME,
  type BgRepeat,
  type BgSize,
  type CursorStyleSchema,
  type CustomFont,
  type CustomFontFormat,
  type DirColumnsSchema,
  type FilterPreset,
  type HrStyleSchema,
  type IconStyleSchema,
  type LayoutModeSchema,
  type LinkHoverStyleSchema,
  type MarqueePositionSchema,
  type MarqueeSpeedSchema,
  type ResolvedSiteTheme,
  type SiteTheme,
  type TitleAlignSchema,
} from '../../shared/schema';
import type { z } from 'zod';
import { ensureGoogleFontLoaded } from '../lib/fontLoader';
import { THEME_PRESETS } from '../lib/themeEngine';

type DesignSubTab = 'colors' | 'layout' | 'fonts' | 'effects';

export interface SiteDesignPanelProps {
  theme: ResolvedSiteTheme;
  siteTitle: string;
  serverSignature: string;
  customFonts: readonly CustomFont[];
  disabled?: boolean;
  onUpdateTheme: (patch: Partial<SiteTheme>) => void;
  onResetTheme: () => void;
  onUpdateSiteIdentity: (patch: {
    siteTitle?: string;
    serverSignature?: string;
  }) => void;
  onAddGoogleFont: (family: string) => void;
  onRemoveGoogleFont: (family: string) => void;
  onAddCustomFont: (font: CustomFont) => void;
  onRemoveCustomFont: (fontId: string) => void;
  onUploadAsset: (file: File) => Promise<string>;
}

const CATEGORY_ORDER: readonly FontCategory[] = [
  'system',
  'cjk',
  'mono',
  'sans',
  'serif',
  'display',
  'handwriting',
];

function inferFontFormat(filename: string): CustomFontFormat | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.ttf')) return 'ttf';
  if (lower.endsWith('.otf')) return 'otf';
  return null;
}

export function SiteDesignPanel({
  theme,
  siteTitle,
  serverSignature,
  customFonts,
  disabled = false,
  onUpdateTheme,
  onResetTheme,
  onUpdateSiteIdentity,
  onAddGoogleFont,
  onRemoveGoogleFont,
  onAddCustomFont,
  onRemoveCustomFont,
  onUploadAsset,
}: SiteDesignPanelProps) {
  const [subTab, setSubTab] = useState<DesignSubTab>('colors');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [googleFontInput, setGoogleFontInput] = useState('');

  const bgFileRef = useRef<HTMLInputElement>(null);
  const logoFileRef = useRef<HTMLInputElement>(null);
  const faviconFileRef = useRef<HTMLInputElement>(null);
  const cursorFileRef = useRef<HTMLInputElement>(null);
  const fontFileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (
    key: string,
    file: File,
    onDone: (url: string, file: File) => void,
  ) => {
    setUploadingKey(key);
    setUploadError(null);
    try {
      const url = await onUploadAsset(file);
      onDone(url, file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '上传失败');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleLoadGoogleFont = () => {
    const clean = normalizeGoogleFontName(googleFontInput);
    if (!clean) return;
    const match = FONT_CATALOG.find(
      (entry) =>
        entry.source === 'google' &&
        entry.family.toLowerCase() === clean.toLowerCase(),
    );
    const family = match ? match.family : clean;
    ensureGoogleFontLoaded(family, match?.weights);
    onAddGoogleFont(family);
    setGoogleFontInput('');
  };

  const handleSelectFont = (
    target: 'bodyFont' | 'headingFont',
    cssValue: string,
  ) => {
    if (!cssValue) {
      onUpdateTheme({ [target]: '' });
      return;
    }
    const catalogHit = FONT_CATALOG.find((entry) => entry.cssValue === cssValue);
    if (catalogHit && catalogHit.source === 'google') {
      ensureGoogleFontLoaded(catalogHit.family, catalogHit.weights);
    } else {
      const primary = normalizeGoogleFontName(cssValue.split(',')[0] ?? '');
      const isCustom = customFonts.some(
        (f) => f.name.toLowerCase() === primary.toLowerCase(),
      );
      if (primary && !isCustom) {
        ensureGoogleFontLoaded(primary);
      }
    }
    onUpdateTheme({ [target]: cssValue });
  };

  const renderFontOptions = (includeInherit: boolean, currentValue: string) => {
    const knownValues = new Set<string>(['']);
    customFonts.forEach((f) => knownValues.add(buildFontCssValue(f.name)));
    theme.googleFonts.forEach((gf) => {
      const cat = FONT_CATALOG.find(
        (entry) => entry.family.toLowerCase() === gf.toLowerCase(),
      );
      knownValues.add(cat ? cat.cssValue : buildFontCssValue(gf));
    });
    FONT_CATALOG.forEach((entry) => knownValues.add(entry.cssValue));

    const hasUnknownCurrent =
      Boolean(currentValue) && !knownValues.has(currentValue);

    return (
      <>
        {includeInherit && <option value="">跟随正文默认字体</option>}
        {hasUnknownCurrent && (
          <option value={currentValue}>
            当前字体 ({currentValue.split(',')[0].replace(/['"]/g, '')})
          </option>
        )}
        {customFonts.length > 0 && (
          <optgroup label="已上传自定义字体">
            {customFonts.map((font) => (
              <option key={font.id} value={buildFontCssValue(font.name)}>
                {font.name} (.{font.format})
              </option>
            ))}
          </optgroup>
        )}
        {theme.googleFonts.length > 0 && (
          <optgroup label="已加载 Google 字体">
            {theme.googleFonts.map((family) => {
              const catalog = FONT_CATALOG.find(
                (entry) => entry.family.toLowerCase() === family.toLowerCase(),
              );
              const value = catalog
                ? catalog.cssValue
                : buildFontCssValue(family);
              return (
                <option key={`g-${family}`} value={value}>
                  {catalog ? catalog.label : family}
                </option>
              );
            })}
          </optgroup>
        )}
        {CATEGORY_ORDER.map((category) => (
          <optgroup key={category} label={FONT_CATEGORY_LABELS[category]}>
            {FONT_CATALOG.filter((entry) => entry.category === category).map(
              (entry) => (
                <option key={entry.id} value={entry.cssValue}>
                  {entry.label}
                </option>
              ),
            )}
          </optgroup>
        ))}
      </>
    );
  };

  return (
    <div className="studio-panel" role="region" aria-label="全站外观与设计">
      <div className="studio-panel-head">
        <div className="studio-subtabs" role="tablist">
          {(
            [
              ['colors', '预设与配色'],
              ['layout', '布局与目录'],
              ['fonts', '字体管理'],
              ['effects', '特效与互动'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              className={`retro-btn${subTab === id ? ' retro-btn-active' : ''}`}
              onClick={() => {
                setSubTab(id);
                setUploadError(null);
              }}
            >
              [ {label} ]
            </button>
          ))}
        </div>

        <button
          type="button"
          className="retro-btn"
          onClick={onResetTheme}
          disabled={disabled}
        >
          [ 恢复默认外观 ]
        </button>
      </div>

      {uploadError && <p className="studio-error">{uploadError}</p>}

      {/* ========== TAB 1: PRESETS & COLORS ========== */}
      {subTab === 'colors' && (
        <div className="studio-tab-body">
          <div className="studio-section-title">一键氛围预设</div>
          <div className="studio-preset-grid">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="studio-preset-card"
                onClick={() => onUpdateTheme(preset.theme)}
                disabled={disabled}
              >
                <span className="studio-preset-swatches" aria-hidden="true">
                  <span
                    className="studio-swatch-dot"
                    style={{
                      backgroundColor:
                        preset.theme.bg ?? DEFAULT_SITE_THEME.bg,
                    }}
                  />
                  <span
                    className="studio-swatch-dot"
                    style={{
                      backgroundColor:
                        preset.theme.ink ?? DEFAULT_SITE_THEME.ink,
                    }}
                  />
                  <span
                    className="studio-swatch-dot"
                    style={{
                      backgroundColor:
                        preset.theme.link ?? DEFAULT_SITE_THEME.link,
                    }}
                  />
                </span>
                <span className="studio-preset-name">{preset.name}</span>
                <span className="studio-preset-desc">{preset.description}</span>
              </button>
            ))}
          </div>

          <div className="studio-section-title">全站配色</div>
          <div className="studio-grid studio-grid-4">
            {(
              [
                ['bg', '背景色'],
                ['ink', '主文字色'],
                ['inkMuted', '次要文字'],
                ['rule', '分割线色'],
                ['link', '链接色'],
                ['linkVisited', '已访问链接'],
                ['selectionBg', '选中反白底色'],
                ['selectionInk', '选中反白文字'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="studio-color-field">
                <span className="studio-field-label">{label}</span>
                <div className="studio-color-row">
                  <input
                    type="color"
                    className="studio-color-input"
                    value={theme[key]}
                    onChange={(e) => onUpdateTheme({ [key]: e.target.value })}
                    disabled={disabled}
                  />
                  <span className="studio-color-code">{theme[key]}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="studio-section-title">全站背景图 / GIF</div>
          <div className="studio-row-wrap">
            <input
              ref={bgFileRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
              className="studio-hidden-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  void handleUpload('bg', file, (url) =>
                    onUpdateTheme({ bgImage: url }),
                  );
                }
              }}
            />
            <button
              type="button"
              className="retro-btn"
              onClick={() => bgFileRef.current?.click()}
              disabled={disabled || uploadingKey === 'bg'}
            >
              {uploadingKey === 'bg' ? '[ 上传中... ]' : '[ 上传背景图/GIF ]'}
            </button>
            <input
              type="text"
              className="studio-input studio-input-grow"
              value={theme.bgImage}
              onChange={(e) => onUpdateTheme({ bgImage: e.target.value })}
              placeholder="粘贴背景图 / GIF 链接"
              disabled={disabled}
            />
            {theme.bgImage && (
              <button
                type="button"
                className="retro-btn"
                onClick={() => onUpdateTheme({ bgImage: '' })}
                disabled={disabled}
              >
                [ 清除 ]
              </button>
            )}
          </div>

          {theme.bgImage && (
            <div className="studio-grid studio-grid-4 studio-mt-sm">
              <label className="studio-field">
                <span>铺放方式</span>
                <select
                  className="studio-select"
                  value={theme.bgSize}
                  onChange={(e) =>
                    onUpdateTheme({ bgSize: e.target.value as BgSize })
                  }
                  disabled={disabled}
                >
                  <option value="cover">铺满画布</option>
                  <option value="contain">完整适应</option>
                  <option value="auto">原始尺寸</option>
                </select>
              </label>
              <label className="studio-field">
                <span>平铺方式</span>
                <select
                  className="studio-select"
                  value={theme.bgRepeat}
                  onChange={(e) =>
                    onUpdateTheme({ bgRepeat: e.target.value as BgRepeat })
                  }
                  disabled={disabled}
                >
                  <option value="no-repeat">不平铺</option>
                  <option value="repeat">平铺重复</option>
                </select>
              </label>
              <label className="studio-field">
                <span>背景透明度 ({Math.round(theme.bgOpacity * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(theme.bgOpacity * 100)}
                  onChange={(e) =>
                    onUpdateTheme({ bgOpacity: Number(e.target.value) / 100 })
                  }
                  disabled={disabled}
                />
              </label>
              <label className="studio-checkbox-field">
                <input
                  type="checkbox"
                  checked={theme.bgFixed}
                  onChange={(e) =>
                    onUpdateTheme({ bgFixed: e.target.checked })
                  }
                  disabled={disabled}
                />
                <span>固定背景（不随滚动）</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* ========== TAB 2: LAYOUT & DIRECTORY ========== */}
      {subTab === 'layout' && (
        <div className="studio-tab-body">
          <div className="studio-section-title">版式与尺寸</div>
          <div className="studio-grid studio-grid-3">
            <label className="studio-field">
              <span>布局模式</span>
              <select
                className="studio-select"
                value={theme.layoutMode}
                onChange={(e) =>
                  onUpdateTheme({
                    layoutMode: e.target.value as z.infer<
                      typeof LayoutModeSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="split">左右双栏（经典 Apache）</option>
                <option value="stacked">上下堆叠（顶栏全宽）</option>
                <option value="minimal">极简画布（隐藏左侧目录）</option>
              </select>
            </label>
            <label className="studio-field">
              <span>左栏宽度 ({theme.leftColPct}%)</span>
              <input
                type="range"
                min={20}
                max={65}
                value={theme.leftColPct}
                onChange={(e) =>
                  onUpdateTheme({ leftColPct: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>双栏间距 ({theme.colGap}px)</span>
              <input
                type="range"
                min={0}
                max={120}
                value={theme.colGap}
                onChange={(e) =>
                  onUpdateTheme({ colGap: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>页面外边距 ({theme.pagePadding}px)</span>
              <input
                type="range"
                min={0}
                max={120}
                value={theme.pagePadding}
                onChange={(e) =>
                  onUpdateTheme({ pagePadding: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>
                内容区最大宽度 (
                {theme.contentMaxWidth > 0
                  ? `${theme.contentMaxWidth}px`
                  : '不限'}
                )
              </span>
              <input
                type="range"
                min={0}
                max={2400}
                step={40}
                value={theme.contentMaxWidth}
                onChange={(e) =>
                  onUpdateTheme({ contentMaxWidth: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>分割线样式</span>
              <select
                className="studio-select"
                value={theme.hrStyle}
                onChange={(e) =>
                  onUpdateTheme({
                    hrStyle: e.target.value as z.infer<typeof HrStyleSchema>,
                  })
                }
                disabled={disabled}
              >
                <option value="solid">实线 (solid)</option>
                <option value="dashed">虚线 (dashed)</option>
                <option value="double">双线 (double)</option>
                <option value="thick">粗黑线 (thick)</option>
                <option value="none">隐藏分割线</option>
              </select>
            </label>
          </div>

          <div className="studio-section-title">目录列与图标</div>
          <div className="studio-grid studio-grid-3">
            <label className="studio-field">
              <span>目录列显示</span>
              <select
                className="studio-select"
                value={theme.dirColumns}
                onChange={(e) =>
                  onUpdateTheme({
                    dirColumns: e.target.value as z.infer<
                      typeof DirColumnsSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="name-update">Name + Update（推荐默认）</option>
                <option value="name-update-meta">
                  Name + Update + 备注列
                </option>
                <option value="name-only">仅 Name</option>
              </select>
            </label>
            <label className="studio-field">
              <span>图标风格</span>
              <select
                className="studio-select"
                value={theme.iconStyle}
                onChange={(e) =>
                  onUpdateTheme({
                    iconStyle: e.target.value as z.infer<
                      typeof IconStyleSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="classic">经典 90s 像素图标</option>
                <option value="ascii">ASCII 文本 ([DIR]/[DOC])</option>
                <option value="none">不显示图标</option>
              </select>
            </label>
            <label className="studio-field">
              <span>返回上级文案</span>
              <input
                type="text"
                className="studio-input"
                value={theme.parentDirLabel}
                onChange={(e) =>
                  onUpdateTheme({ parentDirLabel: e.target.value })
                }
                disabled={disabled}
                maxLength={100}
              />
            </label>
            <label className="studio-field">
              <span>名称列标题</span>
              <input
                type="text"
                className="studio-input"
                value={theme.colNameLabel}
                onChange={(e) =>
                  onUpdateTheme({ colNameLabel: e.target.value })
                }
                disabled={disabled}
                maxLength={60}
              />
            </label>
            <label className="studio-field">
              <span>日期列标题</span>
              <input
                type="text"
                className="studio-input"
                value={theme.colUpdateLabel}
                onChange={(e) =>
                  onUpdateTheme({ colUpdateLabel: e.target.value })
                }
                disabled={disabled}
                maxLength={60}
              />
            </label>
            <label className="studio-field">
              <span>备注列标题</span>
              <input
                type="text"
                className="studio-input"
                value={theme.colMetaLabel}
                onChange={(e) =>
                  onUpdateTheme({ colMetaLabel: e.target.value })
                }
                disabled={disabled}
                maxLength={60}
              />
            </label>
          </div>

          <div className="studio-row-wrap studio-mt-sm">
            <label className="studio-checkbox-field">
              <input
                type="checkbox"
                checked={theme.showParentDir}
                onChange={(e) =>
                  onUpdateTheme({ showParentDir: e.target.checked })
                }
                disabled={disabled}
              />
              <span>显示 Parent Directory 行</span>
            </label>
            <label className="studio-checkbox-field">
              <input
                type="checkbox"
                checked={theme.showFooter}
                onChange={(e) =>
                  onUpdateTheme({ showFooter: e.target.checked })
                }
                disabled={disabled}
              />
              <span>显示底部 Apache 署名页脚</span>
            </label>
          </div>

          <div className="studio-section-title">站点标识、Logo 与 Favicon</div>
          <div className="studio-grid studio-grid-2">
            <label className="studio-field">
              <span>站点大标题</span>
              <input
                type="text"
                className="studio-input"
                value={siteTitle}
                onChange={(e) =>
                  onUpdateSiteIdentity({ siteTitle: e.target.value })
                }
                disabled={disabled}
                maxLength={120}
              />
            </label>
            <label className="studio-field">
              <span>页脚署名</span>
              <input
                type="text"
                className="studio-input"
                value={serverSignature}
                onChange={(e) =>
                  onUpdateSiteIdentity({ serverSignature: e.target.value })
                }
                disabled={disabled}
                maxLength={180}
              />
            </label>
            <label className="studio-field">
              <span>标题字号 ({theme.titleSize}px)</span>
              <input
                type="range"
                min={12}
                max={120}
                value={theme.titleSize}
                onChange={(e) =>
                  onUpdateTheme({ titleSize: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>标题对齐</span>
              <select
                className="studio-select"
                value={theme.titleAlign}
                onChange={(e) =>
                  onUpdateTheme({
                    titleAlign: e.target.value as z.infer<
                      typeof TitleAlignSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="left">左对齐</option>
                <option value="center">居中</option>
                <option value="right">右对齐</option>
              </select>
            </label>
          </div>

          <div className="studio-row-wrap studio-mt-sm">
            <input
              ref={logoFileRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
              className="studio-hidden-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  void handleUpload('logo', file, (url) =>
                    onUpdateTheme({ titleLogoUrl: url }),
                  );
                }
              }}
            />
            <button
              type="button"
              className="retro-btn"
              onClick={() => logoFileRef.current?.click()}
              disabled={disabled || uploadingKey === 'logo'}
            >
              {uploadingKey === 'logo' ? '[ 上传中... ]' : '[ 上传标题 Logo/GIF ]'}
            </button>
            <input
              type="text"
              className="studio-input studio-input-grow"
              value={theme.titleLogoUrl}
              onChange={(e) => onUpdateTheme({ titleLogoUrl: e.target.value })}
              placeholder="标题 Logo 图片/GIF 链接（设置后替换纯文字大标题）"
              disabled={disabled}
            />
            {theme.titleLogoUrl && (
              <button
                type="button"
                className="retro-btn"
                onClick={() => onUpdateTheme({ titleLogoUrl: '' })}
                disabled={disabled}
              >
                [ 清除 Logo ]
              </button>
            )}
          </div>

          <div className="studio-row-wrap studio-mt-sm">
            <input
              ref={faviconFileRef}
              type="file"
              accept="image/png,image/svg+xml,image/x-icon,.ico,.png,.svg,.gif"
              className="studio-hidden-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  void handleUpload('favicon', file, (url) =>
                    onUpdateTheme({ faviconUrl: url }),
                  );
                }
              }}
            />
            <button
              type="button"
              className="retro-btn"
              onClick={() => faviconFileRef.current?.click()}
              disabled={disabled || uploadingKey === 'favicon'}
            >
              {uploadingKey === 'favicon' ? '[ 上传中... ]' : '[ 上传标签页图标 Favicon ]'}
            </button>
            <input
              type="text"
              className="studio-input studio-input-grow"
              value={theme.faviconUrl}
              onChange={(e) => onUpdateTheme({ faviconUrl: e.target.value })}
              placeholder="浏览器标签页小图标 URL（留空使用默认文件夹图标）"
              disabled={disabled}
            />
            {theme.faviconUrl && (
              <button
                type="button"
                className="retro-btn"
                onClick={() => onUpdateTheme({ faviconUrl: '' })}
                disabled={disabled}
              >
                [ 恢复默认 ]
              </button>
            )}
          </div>
        </div>
      )}

      {/* ========== TAB 3: FONTS ========== */}
      {subTab === 'fonts' && (
        <div className="studio-tab-body">
          <div className="studio-section-title">全站字体与排版参数</div>
          <div className="studio-grid studio-grid-2">
            <label className="studio-field">
              <span>全站默认字体</span>
              <select
                className="studio-select"
                value={theme.bodyFont}
                onChange={(e) => handleSelectFont('bodyFont', e.target.value)}
                disabled={disabled}
              >
                {renderFontOptions(false, theme.bodyFont)}
              </select>
            </label>
            <label className="studio-field">
              <span>标题专用字体（可选）</span>
              <select
                className="studio-select"
                value={theme.headingFont}
                onChange={(e) =>
                  handleSelectFont('headingFont', e.target.value)
                }
                disabled={disabled}
              >
                {renderFontOptions(true, theme.headingFont)}
              </select>
            </label>
          </div>

          <div className="studio-grid studio-grid-3 studio-mt-sm">
            <label className="studio-field">
              <span>基础字号 ({theme.baseFontSize}px)</span>
              <input
                type="range"
                min={8}
                max={32}
                value={theme.baseFontSize}
                onChange={(e) =>
                  onUpdateTheme({ baseFontSize: Number(e.target.value) })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>全局行高 ({theme.lineHeight.toFixed(2)})</span>
              <input
                type="range"
                min={100}
                max={300}
                step={5}
                value={Math.round(theme.lineHeight * 100)}
                onChange={(e) =>
                  onUpdateTheme({ lineHeight: Number(e.target.value) / 100 })
                }
                disabled={disabled}
              />
            </label>
            <label className="studio-field">
              <span>全局字距 ({theme.letterSpacing.toFixed(2)}em)</span>
              <input
                type="range"
                min={-10}
                max={50}
                value={Math.round(theme.letterSpacing * 100)}
                onChange={(e) =>
                  onUpdateTheme({ letterSpacing: Number(e.target.value) / 100 })
                }
                disabled={disabled}
              />
            </label>
          </div>

          <div className="studio-section-title">
            加载任意 Google Fonts（自动国内镜像加速）
          </div>
          <div className="studio-row-wrap">
            <input
              type="text"
              className="studio-input studio-input-grow"
              value={googleFontInput}
              onChange={(e) => setGoogleFontInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleLoadGoogleFont();
                }
              }}
              placeholder="输入任意 Google 字体名，如 Syne、Silkscreen、Instrument Serif"
              disabled={disabled}
            />
            <button
              type="button"
              className="retro-btn retro-btn-primary"
              onClick={handleLoadGoogleFont}
              disabled={disabled || !googleFontInput.trim()}
            >
              [ 加载 Google 字体 ]
            </button>
          </div>

          {theme.googleFonts.length > 0 && (
            <div className="studio-font-list">
              {theme.googleFonts.map((family) => {
                const cssVal = buildFontCssValue(family);
                return (
                  <div key={family} className="studio-font-item">
                    <span style={{ fontFamily: cssVal }}>{family}</span>
                    <div className="studio-row-wrap">
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => handleSelectFont('bodyFont', cssVal)}
                        disabled={disabled}
                      >
                        设为正文
                      </button>
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => handleSelectFont('headingFont', cssVal)}
                        disabled={disabled}
                      >
                        设为标题
                      </button>
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => onRemoveGoogleFont(family)}
                        disabled={disabled}
                      >
                        移除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="studio-section-title">
            上传自定义字体文件（.woff2 / .ttf / .otf，≤ 6 MB）
          </div>
          <div className="studio-row-wrap">
            <input
              ref={fontFileRef}
              type="file"
              accept=".woff2,.ttf,.otf,font/woff2,font/ttf,font/otf"
              className="studio-hidden-file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const format = inferFontFormat(file.name);
                if (!format) {
                  setUploadError('仅支持 .woff2、.ttf、.otf 字体文件');
                  return;
                }
                void handleUpload('font', file, (url, uploadedFile) => {
                  const baseName =
                    uploadedFile.name
                      .replace(/\.[^.]+$/, '')
                      .replace(/['"`\\;{}<>]/g, '')
                      .trim() || 'CustomFont';
                  const newFont: CustomFont = {
                    id: `font-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                    name: baseName.slice(0, 60),
                    url,
                    format,
                  };
                  onAddCustomFont(newFont);
                });
              }}
            />
            <button
              type="button"
              className="retro-btn"
              onClick={() => fontFileRef.current?.click()}
              disabled={disabled || uploadingKey === 'font'}
            >
              {uploadingKey === 'font'
                ? '[ 字体上传中... ]'
                : '[ 上传 .woff2 / .ttf / .otf 字体 ]'}
            </button>
          </div>

          {customFonts.length > 0 && (
            <div className="studio-font-list">
              {customFonts.map((font) => {
                const cssVal = buildFontCssValue(font.name);
                return (
                  <div key={font.id} className="studio-font-item">
                    <span style={{ fontFamily: cssVal }}>
                      {font.name} ({font.format.toUpperCase()})
                    </span>
                    <div className="studio-row-wrap">
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => onUpdateTheme({ bodyFont: cssVal })}
                        disabled={disabled}
                      >
                        设为正文
                      </button>
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => onUpdateTheme({ headingFont: cssVal })}
                        disabled={disabled}
                      >
                        设为标题
                      </button>
                      <button
                        type="button"
                        className="dir-mini-btn"
                        onClick={() => onRemoveCustomFont(font.id)}
                        disabled={disabled}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========== TAB 4: EFFECTS & INTERACTION ========== */}
      {subTab === 'effects' && (
        <div className="studio-tab-body">
          <div className="studio-grid studio-grid-3">
            <label className="studio-field">
              <span>全站氛围滤镜</span>
              <select
                className="studio-select"
                value={theme.filterPreset}
                onChange={(e) =>
                  onUpdateTheme({
                    filterPreset: e.target.value as FilterPreset,
                  })
                }
                disabled={disabled}
              >
                <option value="none">无滤镜</option>
                <option value="invert">反色 (Invert)</option>
                <option value="crt">CRT 扫描线</option>
                <option value="grain">胶片颗粒噪点</option>
                <option value="high-contrast">高对比黑白</option>
                <option value="green-terminal">绿磷显像管</option>
                <option value="paper">复古纸张纹理</option>
              </select>
            </label>

            <label className="studio-field">
              <span>鼠标指针风格</span>
              <select
                className="studio-select"
                value={theme.cursorStyle}
                onChange={(e) =>
                  onUpdateTheme({
                    cursorStyle: e.target.value as z.infer<
                      typeof CursorStyleSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="default">系统默认</option>
                <option value="crosshair">十字准星 (crosshair)</option>
                <option value="cell">像素方格 (cell)</option>
                <option value="custom">自定义光标图片</option>
              </select>
            </label>

            <label className="studio-field">
              <span>链接悬停特效</span>
              <select
                className="studio-select"
                value={theme.linkHoverStyle}
                onChange={(e) =>
                  onUpdateTheme({
                    linkHoverStyle: e.target.value as z.infer<
                      typeof LinkHoverStyleSchema
                    >,
                  })
                }
                disabled={disabled}
              >
                <option value="underline">经典下划线</option>
                <option value="invert">黑底反白高亮</option>
                <option value="dashed-box">虚线框选</option>
                <option value="blink">复古闪烁</option>
              </select>
            </label>
          </div>

          {theme.cursorStyle === 'custom' && (
            <div className="studio-row-wrap studio-mt-sm">
              <input
                ref={cursorFileRef}
                type="file"
                accept="image/png,image/svg+xml,image/x-icon,.png,.svg,.ico"
                className="studio-hidden-file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    void handleUpload('cursor', file, (url) =>
                      onUpdateTheme({ customCursorUrl: url }),
                    );
                  }
                }}
              />
              <button
                type="button"
                className="retro-btn"
                onClick={() => cursorFileRef.current?.click()}
                disabled={disabled || uploadingKey === 'cursor'}
              >
                {uploadingKey === 'cursor'
                  ? '[ 上传中... ]'
                  : '[ 上传光标图 (≤32px PNG/SVG) ]'}
              </button>
              <input
                type="text"
                className="studio-input studio-input-grow"
                value={theme.customCursorUrl}
                onChange={(e) =>
                  onUpdateTheme({ customCursorUrl: e.target.value })
                }
                placeholder="自定义光标图片 URL"
                disabled={disabled}
              />
            </div>
          )}

          <div className="studio-section-title">复古滚动跑马灯条（留空隐藏）</div>
          <div className="studio-grid studio-grid-3">
            <label className="studio-field studio-col-span-2">
              <span>跑马灯文字内容</span>
              <input
                type="text"
                className="studio-input"
                value={theme.marqueeText}
                onChange={(e) => onUpdateTheme({ marqueeText: e.target.value })}
                placeholder="例如：BRACKETDOTBRACKET // NEW WORK ONLINE 2026 ///"
                disabled={disabled}
                maxLength={1000}
              />
            </label>
            <div className="studio-grid studio-grid-2">
              <label className="studio-field">
                <span>位置</span>
                <select
                  className="studio-select"
                  value={theme.marqueePosition}
                  onChange={(e) =>
                    onUpdateTheme({
                      marqueePosition: e.target.value as z.infer<
                        typeof MarqueePositionSchema
                      >,
                    })
                  }
                  disabled={disabled}
                >
                  <option value="top">页面顶部</option>
                  <option value="bottom">页面底部</option>
                </select>
              </label>
              <label className="studio-field">
                <span>速度</span>
                <select
                  className="studio-select"
                  value={theme.marqueeSpeed}
                  onChange={(e) =>
                    onUpdateTheme({
                      marqueeSpeed: e.target.value as z.infer<
                        typeof MarqueeSpeedSchema
                      >,
                    })
                  }
                  disabled={disabled}
                >
                  <option value="slow">慢速</option>
                  <option value="normal">正常</option>
                  <option value="fast">快速</option>
                </select>
              </label>
            </div>
          </div>

          <details className="studio-advanced-details studio-mt-sm">
            <summary>高级 CSS（可选，供进阶自定义样式）</summary>
            <div className="studio-advanced-body">
              <textarea
                className="studio-textarea"
                rows={5}
                value={theme.customCss}
                onChange={(e) => onUpdateTheme({ customCss: e.target.value })}
                placeholder="/* 例如：.archive-title { letter-spacing: 0.12em; } */"
                disabled={disabled}
                maxLength={20000}
              />
              {theme.customCss && (
                <div className="studio-row-wrap">
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={() => onUpdateTheme({ customCss: '' })}
                    disabled={disabled}
                  >
                    [ 清空自定义 CSS ]
                  </button>
                </div>
              )}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
