import { useRef, useState } from 'react';
import type {
  ArchiveNode,
  BgRepeat,
  BgSize,
  FilterPreset,
  PageStyle,
  ResolvedSiteTheme,
} from '../../shared/schema';

export interface PageStylePanelProps {
  node: ArchiveNode;
  siteTheme: ResolvedSiteTheme;
  disabled?: boolean;
  onUpdateNodeMeta: (patch: {
    title?: string;
    dirName?: string;
    meta?: string;
  }) => void;
  onUpdatePageStyle: (next: PageStyle | undefined) => void;
  onUploadAsset: (file: File) => Promise<string>;
}

const FILTER_OPTIONS: Array<{ value: '' | FilterPreset; label: string }> = [
  { value: '', label: '跟随全站' },
  { value: 'none', label: '无滤镜' },
  { value: 'invert', label: '反色 (Invert)' },
  { value: 'crt', label: 'CRT 扫描线' },
  { value: 'grain', label: '胶片噪点' },
  { value: 'high-contrast', label: '高对比黑白' },
  { value: 'green-terminal', label: '绿磷终端' },
  { value: 'paper', label: '复古纸张' },
];

export function PageStylePanel({
  node,
  siteTheme,
  disabled = false,
  onUpdateNodeMeta,
  onUpdatePageStyle,
  onUploadAsset,
}: PageStylePanelProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ps: PageStyle = node.pageStyle ?? {};

  const patchStyle = (patch: Partial<PageStyle>) => {
    const merged: PageStyle = { ...ps, ...patch };
    for (const key of Object.keys(merged) as Array<keyof PageStyle>) {
      if (merged[key] === undefined) {
        delete merged[key];
      }
    }
    onUpdatePageStyle(Object.keys(merged).length > 0 ? merged : undefined);
  };

  const handleUploadBg = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const url = await onUploadAsset(file);
      patchStyle({
        bgImage: url,
        bgSize: ps.bgSize ?? 'cover',
        bgRepeat: ps.bgRepeat ?? 'no-repeat',
        bgOpacity: ps.bgOpacity ?? 1,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '背景图上传失败');
    } finally {
      setUploading(false);
    }
  };

  const hasCustomPageStyle =
    node.pageStyle !== undefined && Object.keys(node.pageStyle).length > 0;

  return (
    <div className="studio-panel" role="region" aria-label="本页独立风格设置">
      <div className="studio-panel-head">
        <span className="studio-panel-title">
          本页风格与信息 // {node.dirName}
        </span>
        <button
          type="button"
          className="retro-btn"
          onClick={() => onUpdatePageStyle(undefined)}
          disabled={disabled || !hasCustomPageStyle}
        >
          [ 清除本页独立风格（跟随全站） ]
        </button>
      </div>

      {/* Node identity fields */}
      <div className="studio-grid studio-grid-3">
        <label className="studio-field">
          <span>页面标题（右栏顶部）</span>
          <input
            type="text"
            className="studio-input"
            value={node.title}
            onChange={(e) => onUpdateNodeMeta({ title: e.target.value })}
            disabled={disabled}
            maxLength={200}
          />
        </label>
        <label className="studio-field">
          <span>目录显示名</span>
          <input
            type="text"
            className="studio-input"
            value={node.dirName}
            onChange={(e) => onUpdateNodeMeta({ dirName: e.target.value })}
            disabled={disabled}
            maxLength={120}
          />
        </label>
        <label className="studio-field">
          <span>目录备注（Info 列，如 2026 / FILM）</span>
          <input
            type="text"
            className="studio-input"
            value={node.meta ?? ''}
            onChange={(e) => onUpdateNodeMeta({ meta: e.target.value })}
            placeholder="可选简短标签"
            disabled={disabled}
            maxLength={120}
          />
        </label>
      </div>

      {/* Color overrides */}
      <div className="studio-section-title">独立配色覆盖（留空则跟随全站）</div>
      <div className="studio-grid studio-grid-4">
        {(
          [
            ['bg', '背景色', siteTheme.bg],
            ['ink', '文字色', siteTheme.ink],
            ['link', '链接色', siteTheme.link],
            ['rule', '分割线色', siteTheme.rule],
          ] as const
        ).map(([key, label, fallback]) => {
          const activeVal = ps[key];
          return (
            <div key={key} className="studio-color-field">
              <span className="studio-field-label">{label}</span>
              <div className="studio-color-row">
                <input
                  type="color"
                  className="studio-color-input"
                  value={activeVal || fallback}
                  onChange={(e) => patchStyle({ [key]: e.target.value })}
                  disabled={disabled}
                />
                <span className="studio-color-code">
                  {activeVal || '跟随全站'}
                </span>
                {activeVal && (
                  <button
                    type="button"
                    className="dir-mini-btn"
                    onClick={() => patchStyle({ [key]: undefined })}
                    disabled={disabled}
                  >
                    重置
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Per-page background image / GIF */}
      <div className="studio-section-title">本页独立背景图 / GIF</div>
      <div className="studio-row-wrap">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
          className="studio-hidden-file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void handleUploadBg(file);
          }}
        />
        <button
          type="button"
          className="retro-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || uploading}
        >
          {uploading ? '[ 上传中... ]' : '[ 上传背景图/GIF ]'}
        </button>
        <input
          type="text"
          className="studio-input studio-input-grow"
          value={ps.bgImage ?? ''}
          onChange={(e) =>
            patchStyle({ bgImage: e.target.value.trim() || undefined })
          }
          placeholder="或粘贴图片/GIF URL（留空跟随全站）"
          disabled={disabled}
        />
        {ps.bgImage && (
          <button
            type="button"
            className="retro-btn"
            onClick={() =>
              patchStyle({
                bgImage: undefined,
                bgSize: undefined,
                bgRepeat: undefined,
                bgOpacity: undefined,
              })
            }
            disabled={disabled}
          >
            [ 清除背景图 ]
          </button>
        )}
      </div>
      {uploadError && <p className="studio-error">{uploadError}</p>}

      {ps.bgImage && (
        <div className="studio-grid studio-grid-3 studio-mt-sm">
          <label className="studio-field">
            <span>铺放方式</span>
            <select
              className="studio-select"
              value={ps.bgSize ?? 'cover'}
              onChange={(e) =>
                patchStyle({ bgSize: e.target.value as BgSize })
              }
              disabled={disabled}
            >
              <option value="cover">铺满画布 (cover)</option>
              <option value="contain">完整适应 (contain)</option>
              <option value="auto">原始尺寸 (auto)</option>
            </select>
          </label>
          <label className="studio-field">
            <span>平铺重复</span>
            <select
              className="studio-select"
              value={ps.bgRepeat ?? 'no-repeat'}
              onChange={(e) =>
                patchStyle({ bgRepeat: e.target.value as BgRepeat })
              }
              disabled={disabled}
            >
              <option value="no-repeat">不平铺</option>
              <option value="repeat">平铺重复</option>
            </select>
          </label>
          <label className="studio-field">
            <span>背景透明度 ({Math.round((ps.bgOpacity ?? 1) * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((ps.bgOpacity ?? 1) * 100)}
              onChange={(e) =>
                patchStyle({ bgOpacity: Number(e.target.value) / 100 })
              }
              disabled={disabled}
            />
          </label>
        </div>
      )}

      {/* Filter, sidebar toggle, content width */}
      <div className="studio-grid studio-grid-3 studio-mt-sm">
        <label className="studio-field">
          <span>本页氛围滤镜</span>
          <select
            className="studio-select"
            value={ps.filterPreset ?? ''}
            onChange={(e) =>
              patchStyle({
                filterPreset: (e.target.value || undefined) as
                  | FilterPreset
                  | undefined,
              })
            }
            disabled={disabled}
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.value || 'inherit'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="studio-field">
          <span>
            本页内容最大宽度 (
            {ps.contentMaxWidth && ps.contentMaxWidth > 0
              ? `${ps.contentMaxWidth}px`
              : '跟随全站'}
            )
          </span>
          <input
            type="range"
            min={0}
            max={2400}
            step={40}
            value={ps.contentMaxWidth ?? 0}
            onChange={(e) => {
              const val = Number(e.target.value);
              patchStyle({ contentMaxWidth: val === 0 ? undefined : val });
            }}
            disabled={disabled}
          />
        </label>

        <label className="studio-checkbox-field">
          <input
            type="checkbox"
            checked={Boolean(ps.hideSidebar)}
            onChange={(e) =>
              patchStyle({
                hideSidebar: e.target.checked ? true : undefined,
              })
            }
            disabled={disabled}
          />
          <span>隐藏左侧目录栏（本页全宽展示）</span>
        </label>
      </div>
    </div>
  );
}
