import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type JSX,
  type KeyboardEvent,
} from 'react';
import { Upload, X } from 'lucide-react';
import {
  FONT_CATALOG,
  buildFontCssValue,
  normalizeGoogleFontName,
  type FontCategory,
} from '../../shared/fonts';
import type { CustomFont, CustomFontFormat } from '../../shared/schema';
import { ensureGoogleFontLoaded, syncCustomFontFaces } from '../lib/fontLoader';
import { ACCEPTED_FONT_ATTR, MAX_UPLOAD_BYTES } from './editorExtensions';

type PickerTab = 'all' | 'custom' | FontCategory;

const PICKER_TABS: readonly { id: PickerTab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'custom', label: '自定义' },
  { id: 'cjk', label: '中文' },
  { id: 'mono', label: '等宽' },
  { id: 'sans', label: '无衬线' },
  { id: 'serif', label: '衬线' },
  { id: 'display', label: '实验像素' },
  { id: 'handwriting', label: '手写' },
  { id: 'system', label: '系统' },
];

interface PickerFontItem {
  key: string;
  label: string;
  family: string;
  cssValue: string;
  category: PickerTab;
  badge: string;
  source: 'system' | 'google' | 'uploaded';
  weights?: string;
}

export interface EditorFontPickerProps {
  currentFontFamily: string;
  customFonts?: readonly CustomFont[];
  googleFonts?: readonly string[];
  disabled?: boolean;
  onSelectFont: (cssValue: string) => void;
  onResetFont: () => void;
  onAddGoogleFont?: (family: string) => void;
  onAddCustomFont?: (font: CustomFont) => void;
  onUploadFontAsset: (file: File) => Promise<string>;
  onClose: () => void;
}

function detectFontFormat(filename: string): CustomFontFormat | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.ttf')) return 'ttf';
  if (lower.endsWith('.otf')) return 'otf';
  return null;
}

function primaryFontFamily(cssStack: string): string {
  const first = cssStack.split(',')[0] ?? '';
  return normalizeGoogleFontName(first).toLowerCase();
}

export function EditorFontPicker({
  currentFontFamily,
  customFonts = [],
  googleFonts = [],
  disabled = false,
  onSelectFont,
  onResetFont,
  onAddGoogleFont,
  onAddCustomFont,
  onUploadFontAsset,
  onClose,
}: EditorFontPickerProps): JSX.Element {
  const [activeTab, setActiveTab] = useState<PickerTab>('all');
  const [search, setSearch] = useState('');
  const [googleInput, setGoogleInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingFont, setUploadingFont] = useState(false);

  const fontFileInputRef = useRef<HTMLInputElement | null>(null);

  const currentPrimary = useMemo(
    () => (currentFontFamily ? primaryFontFamily(currentFontFamily) : ''),
    [currentFontFamily],
  );

  // Merge uploaded custom fonts, user-added Google Fonts, and curated FONT_CATALOG
  const allItems = useMemo<PickerFontItem[]>(() => {
    const items: PickerFontItem[] = [];
    const seenGoogleLower = new Set<string>();

    for (const cf of customFonts) {
      items.push({
        key: `custom-${cf.id}`,
        label: cf.name,
        family: cf.name,
        cssValue: buildFontCssValue(cf.name),
        category: 'custom',
        badge: cf.format.toUpperCase(),
        source: 'uploaded',
      });
    }

    const catalogGoogleLower = new Set(
      FONT_CATALOG.filter((e) => e.source === 'google').map((e) => e.family.toLowerCase()),
    );

    for (const rawName of googleFonts) {
      const clean = normalizeGoogleFontName(rawName);
      if (!clean) continue;
      const lower = clean.toLowerCase();
      if (catalogGoogleLower.has(lower) || seenGoogleLower.has(lower)) continue;
      seenGoogleLower.add(lower);
      items.push({
        key: `gfont-user-${lower}`,
        label: clean,
        family: clean,
        cssValue: buildFontCssValue(clean),
        category: 'custom',
        badge: 'Google',
        source: 'google',
      });
    }

    for (const entry of FONT_CATALOG) {
      items.push({
        key: entry.id,
        label: entry.label,
        family: entry.family,
        cssValue: entry.cssValue,
        category: entry.category,
        badge: entry.source === 'system' ? '系统' : 'Google',
        source: entry.source,
        weights: entry.weights,
      });
    }

    return items;
  }, [customFonts, googleFonts]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      const matchesTab = activeTab === 'all' || item.category === activeTab;
      if (!matchesTab) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.family.toLowerCase().includes(q);
    });
  }, [allItems, activeTab, search]);

  // On-demand load visible Google Fonts so every visible preview renders in its own typeface
  useEffect(() => {
    const loadLimit = activeTab === 'all' && !search.trim() ? 18 : 30;
    let loaded = 0;
    for (const item of filteredItems) {
      if (item.source !== 'google') continue;
      ensureGoogleFontLoaded(item.family, item.weights);
      loaded += 1;
      if (loaded >= loadLimit) break;
    }
  }, [filteredItems, activeTab, search]);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  function handleLoadGoogleFont(event: FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    const clean = normalizeGoogleFontName(googleInput);
    if (!clean) {
      setErrorMsg('请输入 Google Fonts 字体英文名（例如 Syne、Silkscreen、Instrument Serif）。');
      return;
    }
    const catalogMatch = FONT_CATALOG.find(
      (e) => e.source === 'google' && e.family.toLowerCase() === clean.toLowerCase(),
    );
    ensureGoogleFontLoaded(catalogMatch ? catalogMatch.family : clean, catalogMatch?.weights);
    onAddGoogleFont?.(catalogMatch ? catalogMatch.family : clean);
    onSelectFont(
      catalogMatch ? catalogMatch.cssValue : buildFontCssValue(clean),
    );
    setGoogleInput('');
    onClose();
  }

  async function handleUploadFontFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || disabled || uploadingFont) return;

    setErrorMsg(null);
    setStatusMsg(null);

    const format = detectFontFormat(file.name);
    if (!format) {
      setErrorMsg('仅支持上传 .woff2、.ttf 或 .otf 字体文件。');
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(`字体文件“${file.name}”超过 6 MB 限制，请压缩或转成 woff2 后重试。`);
      return;
    }

    setUploadingFont(true);
    setStatusMsg(`正在上传字体 ${file.name}...`);

    try {
      const url = await onUploadFontAsset(file);
      if (!url) {
        throw new Error('字体上传完成但未返回有效地址。');
      }

      const rawBase = file.name.replace(/\.[^.]+$/, '');
      const cleanName = normalizeGoogleFontName(rawBase) || `CustomFont-${Date.now()}`;
      const newFont: CustomFont = {
        id: `font-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName.slice(0, 80),
        url,
        format,
      };

      syncCustomFontFaces([...customFonts, newFont]);
      onAddCustomFont?.(newFont);
      onSelectFont(buildFontCssValue(newFont.name));
      setStatusMsg(null);
      onClose();
    } catch (err) {
      setStatusMsg(null);
      setErrorMsg(err instanceof Error ? err.message : '自定义字体上传失败，请稍后重试。');
    } finally {
      setUploadingFont(false);
    }
  }

  return (
    <div
      className="bdb-font-picker"
      role="region"
      aria-label="字体选择器"
      onKeyDown={handleKeyDown}
    >
      {/* Top row: Search + Upload + Reset + Close */}
      <div className="bdb-font-picker-head">
        <input
          type="text"
          className="bdb-inline-input"
          placeholder="搜索字体名或中文名（如 思源、Mono、Serif、Pixel）..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />

        <button
          type="button"
          className="bdb-inline-btn"
          disabled={disabled || uploadingFont}
          title="上传 .woff2 / .ttf / .otf 自定义字体文件"
          onClick={() => fontFileInputRef.current?.click()}
        >
          <Upload size={12} strokeWidth={1.75} />
          <span>上传字体 (.woff2/.ttf/.otf)</span>
        </button>
        <input
          ref={fontFileInputRef}
          type="file"
          accept={ACCEPTED_FONT_ATTR}
          className="bdb-sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void handleUploadFontFile(e);
          }}
        />

        <button
          type="button"
          className="bdb-inline-btn"
          disabled={disabled}
          onClick={() => {
            onResetFont();
            onClose();
          }}
        >
          恢复默认字体
        </button>

        <button
          type="button"
          className="bdb-inline-btn bdb-inline-close"
          title="关闭"
          aria-label="关闭字体选择器"
          onClick={onClose}
        >
          <X size={12} />
        </button>
      </div>

      {/* Category tabs */}
      <div className="bdb-font-tabs" role="tablist" aria-label="字体分类">
        {PICKER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`bdb-font-tab${activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === 'custom' && customFonts.length > 0 ? ` (${customFonts.length})` : ''}
          </button>
        ))}
      </div>

      {/* Scrollable visual preview grid */}
      <div className="bdb-font-list" role="listbox" aria-label="字体列表">
        {filteredItems.length === 0 ? (
          <div className="bdb-font-empty">
            {activeTab === 'custom'
              ? '暂无自定义字体，可点击上方“上传字体”或下方加载任意 Google Font。'
              : '未找到匹配的字体，可在下方直接输入 Google Fonts 名称加载。'}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isSelected =
              currentPrimary !== '' &&
              primaryFontFamily(item.cssValue) === currentPrimary;
            return (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`bdb-font-item${isSelected ? ' is-active' : ''}`}
                onMouseEnter={() => {
                  if (item.source === 'google') {
                    ensureGoogleFontLoaded(item.family, item.weights);
                  }
                }}
                onFocus={() => {
                  if (item.source === 'google') {
                    ensureGoogleFontLoaded(item.family, item.weights);
                  }
                }}
                onClick={() => {
                  if (item.source === 'google') {
                    ensureGoogleFontLoaded(item.family, item.weights);
                    onAddGoogleFont?.(item.family);
                  }
                  onSelectFont(item.cssValue);
                  onClose();
                }}
              >
                <span className="bdb-font-item-preview" style={{ fontFamily: item.cssValue }}>
                  {item.label}
                </span>
                <span className="bdb-font-item-badge">{item.badge}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Arbitrary Google Font quick loader */}
      <form className="bdb-font-google-bar" onSubmit={handleLoadGoogleFont}>
        <span className="bdb-inline-label">任意 Google Font:</span>
        <input
          type="text"
          className="bdb-inline-input"
          placeholder="输入字体名，如 Syne、Silkscreen、Instrument Serif..."
          value={googleInput}
          onChange={(e) => {
            setGoogleInput(e.target.value);
            setErrorMsg(null);
          }}
          disabled={disabled}
        />
        <button
          type="submit"
          className="bdb-inline-btn bdb-inline-btn--primary"
          disabled={disabled}
        >
          加载并使用
        </button>
      </form>

      {statusMsg && (
        <div className="bdb-font-status" role="status">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bdb-inline-error bdb-font-error" role="alert">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
