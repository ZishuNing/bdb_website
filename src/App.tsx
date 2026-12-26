import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useLocation } from 'wouter';
import { normalizeGoogleFontName } from '../shared/fonts';
import {
  DEFAULT_SITE_THEME,
  computeTreeMetrics,
  findNodeByPath,
  getAncestors,
  getChildren,
  getDescendantIds,
  getNodePath,
  resolveSiteTheme,
  slugifySegment,
  type ArchiveNode,
  type ArchiveNodeKind,
  type CustomFont,
  type PageSticker,
  type PageStyle,
  type SiteContent,
  type SiteTheme,
} from '../shared/schema';
import { AuthModal } from './components/AuthModal';
import { ContentViewer } from './components/ContentViewer';
import { DirectoryListing } from './components/DirectoryListing';
import { PageStylePanel } from './components/PageStylePanel';
import { RichEditor } from './components/RichEditor';
import { SiteDesignPanel } from './components/SiteDesignPanel';
import {
  StickerLayer,
  StickerMobileCollage,
  StickerToolbar,
} from './components/StickerLayer';
import { useSecretSequence } from './hooks/useSecretSequence';
import {
  ApiError,
  fetchContent,
  fetchSession,
  logout,
  saveContent,
  uploadAsset,
  uploadMedia,
  type StorageMode,
} from './lib/api';
import { DEFAULT_SITE_CONTENT } from './lib/fallbackContent';
import { syncSiteFonts } from './lib/fontLoader';
import {
  isSafeMediaUrl,
  resolveEffectiveVisuals,
  syncDocumentChrome,
} from './lib/themeEngine';

type EditTab = 'content' | 'stickers' | 'pageStyle' | 'siteDesign';

type SyncState =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

function stableJson(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function areNodeCoreFieldsEqual(a: ArchiveNode, b: ArchiveNode): boolean {
  return (
    a.id === b.id &&
    a.slug === b.slug &&
    a.dirName === b.dirName &&
    a.title === b.title &&
    a.kind === b.kind &&
    a.parentId === b.parentId &&
    a.html === b.html &&
    (a.meta ?? '') === (b.meta ?? '') &&
    stableJson(a.pageStyle) === stableJson(b.pageStyle) &&
    stableJson(a.stickers ?? []) === stableJson(b.stickers ?? [])
  );
}

function areSiteContentsEqual(a: SiteContent, b: SiteContent): boolean {
  if (
    a.siteTitle !== b.siteTitle ||
    a.serverSignature !== b.serverSignature ||
    a.nodes.length !== b.nodes.length ||
    stableJson(resolveSiteTheme(a.theme)) !==
      stableJson(resolveSiteTheme(b.theme)) ||
    stableJson(a.customFonts ?? []) !== stableJson(b.customFonts ?? [])
  ) {
    return false;
  }
  for (let i = 0; i < a.nodes.length; i += 1) {
    if (!areNodeCoreFieldsEqual(a.nodes[i], b.nodes[i])) {
      return false;
    }
  }
  return true;
}

function createUniqueNodeId(
  slug: string,
  parentId: string | null,
  existingNodes: readonly ArchiveNode[],
): string {
  const used = new Set(existingNodes.map((node) => node.id));
  if (!used.has(slug)) return slug;

  const base = parentId ? `${parentId}-${slug}` : slug;
  const trimmedBase = base.slice(0, 56);
  if (!used.has(trimmedBase)) return trimmedBase;

  let suffix = 2;
  while (used.has(`${trimmedBase}-${suffix}`)) {
    suffix += 1;
  }
  return `${trimmedBase}-${suffix}`;
}

interface InlineEditableTextProps {
  value: string;
  editable: boolean;
  onCommit: (next: string) => void;
  className?: string;
  inputClassName?: string;
  maxLength?: number;
  ariaLabel?: string;
}

function InlineEditableText({
  value,
  editable,
  onCommit,
  className = '',
  inputClassName = '',
  maxLength = 120,
  ariaLabel,
}: InlineEditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (!editable) setEditing(false);
  }, [editable]);

  useEffect(() => {
    if (editing) {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [editing]);

  if (!editable) {
    return <span className={className}>{value}</span>;
  }

  if (editing) {
    const commit = () => {
      const trimmed = draft.trim();
      setEditing(false);
      if (trimmed && trimmed !== value) {
        onCommit(trimmed);
      } else {
        setDraft(value);
      }
    };

    return (
      <input
        ref={inputRef}
        type="text"
        className={`inline-chrome-input ${inputClassName}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            setDraft(value);
            setEditing(false);
          }
        }}
        maxLength={maxLength}
        aria-label={ariaLabel}
      />
    );
  }

  return (
    <span
      className={`${className} inline-chrome-editable`}
      role="button"
      tabIndex={0}
      title="点击直接编辑"
      aria-label={ariaLabel ? `${ariaLabel}（点击直接编辑）` : '点击直接编辑'}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setEditing(true);
        }
      }}
    >
      {value}
    </span>
  );
}

export function App() {
  const [location, setLocation] = useLocation();
  const stageRef = useRef<HTMLDivElement>(null);

  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [draftContent, setDraftContent] = useState<SiteContent | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [isLoading, setIsLoading] = useState(true);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [editTab, setEditTab] = useState<EditTab>('content');
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(
    null,
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [confirmExitPrompt, setConfirmExitPrompt] = useState(false);
  const [editorResetCount, setEditorResetCount] = useState(0);
  const [syncState, setSyncState] = useState<SyncState>({ kind: 'idle' });

  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const [contentRes, sessionRes] = await Promise.all([
          fetchContent(),
          fetchSession().catch(() => null),
        ]);
        if (cancelled) return;
        setSavedContent({
          ...contentRes.content,
          nodes: computeTreeMetrics(contentRes.content.nodes),
        });
        setStorageMode(contentRes.mode);
        if (sessionRes) {
          setIsAuthenticated(sessionRes.authenticated);
          setStorageMode(sessionRes.mode);
        }
      } catch {
        if (cancelled) return;
        setSavedContent({
          ...DEFAULT_SITE_CONTENT,
          nodes: computeTreeMetrics(DEFAULT_SITE_CONTENT.nodes),
        });
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const baseContent = useMemo<SiteContent>(() => {
    if (savedContent) return savedContent;
    return {
      ...DEFAULT_SITE_CONTENT,
      nodes: computeTreeMetrics(DEFAULT_SITE_CONTENT.nodes),
    };
  }, [savedContent]);

  const effectiveContent = useMemo<SiteContent>(() => {
    if (!draftContent) return baseContent;
    return {
      ...draftContent,
      nodes: computeTreeMetrics(draftContent.nodes),
    };
  }, [baseContent, draftContent]);

  const resolvedTheme = useMemo(
    () => resolveSiteTheme(effectiveContent.theme),
    [effectiveContent.theme],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!draftContent) return false;
    return !areSiteContentsEqual(draftContent, baseContent);
  }, [baseContent, draftContent]);

  const dirtyNodeIds = useMemo(() => {
    const dirty = new Set<string>();
    if (!draftContent) return dirty;
    const savedById = new Map(baseContent.nodes.map((node) => [node.id, node]));
    for (const node of draftContent.nodes) {
      const saved = savedById.get(node.id);
      if (!saved || !areNodeCoreFieldsEqual(node, saved)) {
        dirty.add(node.id);
      }
    }
    return dirty;
  }, [baseContent.nodes, draftContent]);

  const navigationState = useMemo(() => {
    const { nodes } = effectiveContent;
    const matched = findNodeByPath(nodes, location);

    if (!matched) {
      const rootChildren = getChildren(nodes, null);
      const defaultNode =
        rootChildren.find((node) => node.slug === 'about') ??
        rootChildren.find((node) => node.kind === 'page') ??
        rootChildren[0] ??
        null;
      return {
        currentFolderId: null as string | null,
        currentFolder: null as ArchiveNode | null,
        activeNode: defaultNode,
      };
    }

    if (matched.kind === 'page') {
      const parentFolder =
        matched.parentId !== null
          ? (nodes.find((node) => node.id === matched.parentId) ?? null)
          : null;
      return {
        currentFolderId: matched.parentId,
        currentFolder: parentFolder,
        activeNode: matched,
      };
    }

    const folderChildren = getChildren(nodes, matched.id);
    const firstChildPage =
      folderChildren.find((node) => node.kind === 'page') ?? null;

    return {
      currentFolderId: matched.id,
      currentFolder: matched,
      activeNode: firstChildPage ?? matched,
    };
  }, [effectiveContent, location]);

  const { currentFolderId, currentFolder, activeNode } = navigationState;
  const activeStickers = activeNode?.stickers ?? [];

  // Reset selected sticker when changing pages
  useEffect(() => {
    setSelectedStickerId(null);
  }, [activeNode?.id]);

  // Sync Google Fonts + uploaded @font-face rules automatically in BOTH visitor & edit modes
  useEffect(() => {
    syncSiteFonts(effectiveContent);
  }, [effectiveContent]);

  const effectiveVisuals = useMemo(
    () => resolveEffectiveVisuals(resolvedTheme, activeNode?.pageStyle),
    [resolvedTheme, activeNode?.pageStyle],
  );

  // Sync favicon, custom CSS, and root background (using inverted palette when filterPreset === 'invert')
  useEffect(() => {
    syncDocumentChrome(
      resolvedTheme,
      effectiveVisuals.effectiveBg,
      effectiveVisuals.effectiveInk,
    );
  }, [resolvedTheme, effectiveVisuals.effectiveBg, effectiveVisuals.effectiveInk]);

  const folderAncestors = useMemo(() => {
    if (!currentFolderId) return [];
    return getAncestors(effectiveContent.nodes, currentFolderId);
  }, [currentFolderId, effectiveContent.nodes]);

  const parentHref = useMemo(() => {
    if (!currentFolder || currentFolder.parentId === null) return '/';
    return getNodePath(effectiveContent.nodes, currentFolder.parentId);
  }, [currentFolder, effectiveContent.nodes]);

  const currentFolderLabel = useMemo(() => {
    if (folderAncestors.length === 0) return '/';
    return `/${folderAncestors.map((item) => item.dirName.replace(/\/+$/, '')).join('/')}/`;
  }, [folderAncestors]);

  const activeEditPathLabel = useMemo(() => {
    if (!activeNode) return currentFolderLabel;
    const chain = getAncestors(effectiveContent.nodes, activeNode.id);
    return `/${chain.map((item) => item.dirName.replace(/\/+$/, '')).join('/')}`;
  }, [activeNode, currentFolderLabel, effectiveContent.nodes]);

  const isViewingFolderOverview =
    activeNode !== null &&
    currentFolder !== null &&
    activeNode.id === currentFolder.id;

  useEffect(() => {
    const baseTitle = effectiveContent.siteTitle || 'bracketdotbracket';
    if (!activeNode) {
      document.title = `Index of /${baseTitle}`;
      return;
    }
    const path = getNodePath(effectiveContent.nodes, activeNode.id);
    document.title = `Index of /${baseTitle}${path === '/' ? '' : path}`;
  }, [activeNode, effectiveContent.nodes, effectiveContent.siteTitle]);

  useEffect(() => {
    if (!isEditMode || !hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isEditMode, hasUnsavedChanges]);

  const applyDraftMutation = useCallback(
    (updater: (current: SiteContent) => SiteContent) => {
      setDraftContent((prev) => {
        const source = prev ?? baseContent;
        const next = updater(source);
        const computed: SiteContent = {
          ...next,
          nodes: computeTreeMetrics(next.nodes),
        };
        return areSiteContentsEqual(computed, baseContent) ? null : computed;
      });

      setSyncState((prev) =>
        prev.kind === 'saved' || prev.kind === 'error'
          ? { kind: 'idle' }
          : prev,
      );
      setConfirmExitPrompt(false);
    },
    [baseContent],
  );

  const handleSecretHandshake = useCallback(() => {
    if (isEditMode) {
      if (isPreviewing) setIsPreviewing(false);
      return;
    }
    if (isAuthenticated) {
      setIsEditMode(true);
      setIsPreviewing(false);
      setSyncState({ kind: 'idle' });
      return;
    }
    setIsAuthModalOpen(true);
  }, [isAuthenticated, isEditMode, isPreviewing]);

  useSecretSequence('(.)', handleSecretHandshake, {
    timeoutMs: 3000,
    enabled: !isAuthModalOpen,
  });

  const handleAuthenticated = useCallback((mode: StorageMode) => {
    setStorageMode(mode);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    setIsEditMode(true);
    setIsPreviewing(false);
    setSyncState({ kind: 'idle' });
  }, []);

  const handleEditorHtmlChange = useCallback(
    (nextHtml: string) => {
      if (!activeNode) return;
      if (nextHtml === activeNode.html) return;
      const targetId = activeNode.id;
      const nowIso = new Date().toISOString();

      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.map((node) =>
          node.id === targetId
            ? { ...node, html: nextHtml, updatedAt: nowIso }
            : node,
        ),
      }));
    },
    [activeNode, applyDraftMutation],
  );

  const handleUpdateTheme = useCallback(
    (patch: Partial<SiteTheme>) => {
      applyDraftMutation((current) => ({
        ...current,
        theme: {
          ...resolveSiteTheme(current.theme),
          ...patch,
        },
      }));
    },
    [applyDraftMutation],
  );

  const handleResetTheme = useCallback(() => {
    applyDraftMutation((current) => ({
      ...current,
      theme: {
        ...DEFAULT_SITE_THEME,
        googleFonts: [...DEFAULT_SITE_THEME.googleFonts],
      },
    }));
  }, [applyDraftMutation]);

  const handleAddGoogleFont = useCallback(
    (rawFamily: string) => {
      const clean = normalizeGoogleFontName(rawFamily);
      if (!clean) return;
      applyDraftMutation((current) => {
        const curTheme = resolveSiteTheme(current.theme);
        if (
          curTheme.googleFonts.some(
            (item) => item.toLowerCase() === clean.toLowerCase(),
          )
        ) {
          return current;
        }
        return {
          ...current,
          theme: {
            ...curTheme,
            googleFonts: [...curTheme.googleFonts, clean].slice(0, 60),
          },
        };
      });
    },
    [applyDraftMutation],
  );

  const handleRemoveGoogleFont = useCallback(
    (family: string) => {
      applyDraftMutation((current) => {
        const curTheme = resolveSiteTheme(current.theme);
        return {
          ...current,
          theme: {
            ...curTheme,
            googleFonts: curTheme.googleFonts.filter(
              (item) => item.toLowerCase() !== family.toLowerCase(),
            ),
          },
        };
      });
    },
    [applyDraftMutation],
  );

  const handleAddCustomFont = useCallback(
    (font: CustomFont) => {
      applyDraftMutation((current) => {
        const existing = current.customFonts ?? [];
        if (existing.length >= 30) return current;
        return {
          ...current,
          customFonts: [...existing, font],
        };
      });
    },
    [applyDraftMutation],
  );

  const handleRemoveCustomFont = useCallback(
    (fontId: string) => {
      applyDraftMutation((current) => ({
        ...current,
        customFonts: (current.customFonts ?? []).filter(
          (font) => font.id !== fontId,
        ),
      }));
    },
    [applyDraftMutation],
  );

  const handleUpdateActivePageStyle = useCallback(
    (nextStyle: PageStyle | undefined) => {
      if (!activeNode) return;
      const targetId = activeNode.id;
      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.map((node) => {
          if (node.id !== targetId) return node;
          if (!nextStyle || Object.keys(nextStyle).length === 0) {
            const { pageStyle: _removed, ...rest } = node;
            return rest;
          }
          return { ...node, pageStyle: nextStyle };
        }),
      }));
    },
    [activeNode, applyDraftMutation],
  );

  const handleUpdateActiveNodeMeta = useCallback(
    (patch: { title?: string; dirName?: string; meta?: string }) => {
      if (!activeNode) return;
      const targetId = activeNode.id;
      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.map((node) => {
          if (node.id !== targetId) return node;
          const next: ArchiveNode = {
            ...node,
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            ...(patch.dirName !== undefined ? { dirName: patch.dirName } : {}),
          };
          if (patch.meta !== undefined) {
            if (patch.meta.trim()) {
              next.meta = patch.meta;
            } else {
              delete next.meta;
            }
          }
          return next;
        }),
      }));
    },
    [activeNode, applyDraftMutation],
  );

  const updateActiveStickers = useCallback(
    (updater: (prev: readonly PageSticker[]) => PageSticker[]) => {
      if (!activeNode) return;
      const targetId = activeNode.id;
      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.map((node) => {
          if (node.id !== targetId) return node;
          const nextList = updater(node.stickers ?? []);
          if (nextList.length === 0) {
            const { stickers: _removed, ...rest } = node;
            return rest;
          }
          return { ...node, stickers: nextList };
        }),
      }));
    },
    [activeNode, applyDraftMutation],
  );

  const handleAddSticker = useCallback(
    (sticker: PageSticker) => {
      updateActiveStickers((prev) => [...prev, sticker].slice(0, 50));
    },
    [updateActiveStickers],
  );

  const handleUpdateSticker = useCallback(
    (stickerId: string, patch: Partial<PageSticker>) => {
      updateActiveStickers((prev) =>
        prev.map((item) =>
          item.id === stickerId ? { ...item, ...patch } : item,
        ),
      );
    },
    [updateActiveStickers],
  );

  const handleDuplicateSticker = useCallback(
    (stickerId: string) => {
      const source = activeStickers.find((item) => item.id === stickerId);
      if (!source || activeStickers.length >= 50) return;
      const clone: PageSticker = {
        ...source,
        id: `stk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        x: Math.min(92, source.x + 4),
        ...(typeof source.yPx === 'number'
          ? { yPx: Math.min(5000, source.yPx + 24) }
          : { y: Math.min(92, source.y + 4) }),
      };
      updateActiveStickers((prev) => [...prev, clone]);
      setSelectedStickerId(clone.id);
    },
    [activeStickers, updateActiveStickers],
  );

  const handleDeleteSticker = useCallback(
    (stickerId: string) => {
      updateActiveStickers((prev) =>
        prev.filter((item) => item.id !== stickerId),
      );
      setSelectedStickerId((cur) => (cur === stickerId ? null : cur));
    },
    [updateActiveStickers],
  );

  const handleCreateNode = useCallback(
    (kind: ArchiveNodeKind, rawName: string) => {
      const trimmed = rawName.trim();
      if (!trimmed) return;

      const currentNodes = effectiveContent.nodes;
      const siblingSlugs = getChildren(currentNodes, currentFolderId).map(
        (node) => node.slug,
      );
      const slug = slugifySegment(
        trimmed,
        siblingSlugs,
        kind === 'folder' ? 'folder' : 'page',
      );
      const id = createUniqueNodeId(slug, currentFolderId, currentNodes);

      const cleanTitle = trimmed.replace(/\/+$/, '') || trimmed;
      const dirName =
        kind === 'folder'
          ? trimmed.endsWith('/')
            ? trimmed
            : `${trimmed}/`
          : currentFolderId === null && !trimmed.endsWith('/')
            ? `${trimmed}/`
            : trimmed;

      const newNode: ArchiveNode = {
        id,
        slug,
        dirName,
        title: cleanTitle,
        kind,
        parentId: currentFolderId,
        updatedAt: new Date().toISOString(),
        sizeKo: 1,
        html: kind === 'page' ? '<p></p>' : '',
      };

      const nextNodes = computeTreeMetrics([...currentNodes, newNode]);
      applyDraftMutation((current) => ({
        ...current,
        nodes: [...current.nodes, newNode],
      }));

      if (kind === 'page') {
        setEditTab('content');
        setLocation(getNodePath(nextNodes, newNode.id));
      }
    },
    [applyDraftMutation, currentFolderId, effectiveContent.nodes, setLocation],
  );

  const handleRenameNode = useCallback(
    (nodeId: string, rawName: string, rawMeta?: string) => {
      const trimmed = rawName.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();

      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.map((node) => {
          if (node.id !== nodeId) return node;
          const nextDirName =
            node.kind === 'folder'
              ? trimmed.endsWith('/')
                ? trimmed
                : `${trimmed}/`
              : trimmed;
          const prevCleanDir = node.dirName.replace(/\/+$/, '').toLowerCase();
          const shouldSyncTitle =
            node.title.trim().toLowerCase() === prevCleanDir;
          const nextTitle = shouldSyncTitle
            ? nextDirName.replace(/\/+$/, '') || nextDirName
            : node.title;
          const updated: ArchiveNode = {
            ...node,
            dirName: nextDirName,
            title: nextTitle,
            updatedAt: nowIso,
          };
          if (rawMeta !== undefined) {
            if (rawMeta.trim()) {
              updated.meta = rawMeta.trim();
            } else {
              delete updated.meta;
            }
          }
          return updated;
        }),
      }));
    },
    [applyDraftMutation],
  );

  const handleMoveSibling = useCallback(
    (nodeId: string, direction: 'up' | 'down') => {
      applyDraftMutation((current) => {
        const target = current.nodes.find((node) => node.id === nodeId);
        if (!target) return current;

        const siblingIndices: number[] = [];
        current.nodes.forEach((node, idx) => {
          if (node.parentId === target.parentId) {
            siblingIndices.push(idx);
          }
        });

        const pos = siblingIndices.findIndex(
          (idx) => current.nodes[idx].id === nodeId,
        );
        if (pos === -1) return current;
        const swapPos = direction === 'up' ? pos - 1 : pos + 1;
        if (swapPos < 0 || swapPos >= siblingIndices.length) return current;

        const nextNodes = [...current.nodes];
        const aIdx = siblingIndices[pos];
        const bIdx = siblingIndices[swapPos];
        const temp = nextNodes[aIdx];
        nextNodes[aIdx] = nextNodes[bIdx];
        nextNodes[bIdx] = temp;

        return {
          ...current,
          nodes: nextNodes,
        };
      });
    },
    [applyDraftMutation],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      const currentNodes = effectiveContent.nodes;
      const target = currentNodes.find((node) => node.id === nodeId);
      if (!target) return;

      const rootNodes = getChildren(currentNodes, null);
      if (target.parentId === null && rootNodes.length <= 1) {
        return;
      }

      const toDelete = new Set<string>([
        nodeId,
        ...getDescendantIds(currentNodes, nodeId),
      ]);
      const remaining = currentNodes.filter((node) => !toDelete.has(node.id));
      if (remaining.length === 0) return;

      applyDraftMutation((current) => ({
        ...current,
        nodes: current.nodes.filter((node) => !toDelete.has(node.id)),
      }));

      if (
        (activeNode && toDelete.has(activeNode.id)) ||
        (currentFolderId && toDelete.has(currentFolderId))
      ) {
        if (target.parentId !== null && !toDelete.has(target.parentId)) {
          setLocation(getNodePath(remaining, target.parentId));
        } else {
          setLocation('/');
        }
      }
    },
    [
      activeNode,
      applyDraftMutation,
      currentFolderId,
      effectiveContent.nodes,
      setLocation,
    ],
  );

  const handleSaveAndSync = useCallback(async (): Promise<boolean> => {
    if (syncState.kind === 'syncing') return false;

    const savedById = new Map(baseContent.nodes.map((node) => [node.id, node]));
    const sanitizedNodes = effectiveContent.nodes.map((node) => {
      const fallback = savedById.get(node.id);
      const rawDir = node.dirName.trim() || fallback?.dirName || node.slug;
      const dirName =
        node.kind === 'folder' && !rawDir.endsWith('/') ? `${rawDir}/` : rawDir;
      const title =
        node.title.trim() ||
        fallback?.title ||
        dirName.replace(/\/+$/, '') ||
        node.slug;
      return {
        ...node,
        dirName,
        title,
      };
    });

    const payload: SiteContent = {
      siteTitle: effectiveContent.siteTitle.trim() || baseContent.siteTitle,
      serverSignature:
        effectiveContent.serverSignature.trim() || baseContent.serverSignature,
      nodes: computeTreeMetrics(sanitizedNodes),
      ...(effectiveContent.theme ? { theme: effectiveContent.theme } : {}),
      ...(effectiveContent.customFonts && effectiveContent.customFonts.length > 0
        ? { customFonts: effectiveContent.customFonts }
        : {}),
    };

    setSyncState({ kind: 'syncing' });
    setConfirmExitPrompt(false);

    try {
      const response = await saveContent(payload);
      setSavedContent({
        ...response.content,
        nodes: computeTreeMetrics(response.content.nodes),
      });
      setStorageMode(response.mode);
      setDraftContent(null);
      setSyncState({
        kind: 'saved',
        message:
          response.mode === 'github'
            ? '已同步到 GitHub ✓'
            : '已保存到本地 ✓',
      });
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsAuthenticated(false);
        setIsAuthModalOpen(true);
        setSyncState({
          kind: 'error',
          message: '登录已过期，请重新输入密码验证。',
        });
        return false;
      }
      const message =
        err instanceof Error ? err.message : '保存失败，请稍后重试。';
      setSyncState({ kind: 'error', message: `保存失败：${message}` });
      return false;
    }
  }, [baseContent, effectiveContent, syncState.kind]);

  useEffect(() => {
    if (!isEditMode) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (hasUnsavedChanges) {
          void handleSaveAndSync();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isEditMode, hasUnsavedChanges, handleSaveAndSync]);

  const resetLocationIfMissingInBase = useCallback(() => {
    if (location !== '/' && !findNodeByPath(baseContent.nodes, location)) {
      setLocation('/');
    }
  }, [baseContent.nodes, location, setLocation]);

  const handleDiscard = useCallback(() => {
    setDraftContent(null);
    setConfirmExitPrompt(false);
    setEditorResetCount((count) => count + 1);
    setSyncState({ kind: 'idle' });
    resetLocationIfMissingInBase();
  }, [resetLocationIfMissingInBase]);

  const handleExitEditMode = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmExitPrompt(true);
      return;
    }
    setIsEditMode(false);
    setIsPreviewing(false);
    setEditTab('content');
    setConfirmExitPrompt(false);
    setSyncState({ kind: 'idle' });
  }, [hasUnsavedChanges]);

  const handleConfirmExitDiscard = useCallback(() => {
    setDraftContent(null);
    setIsEditMode(false);
    setIsPreviewing(false);
    setEditTab('content');
    setConfirmExitPrompt(false);
    setEditorResetCount((count) => count + 1);
    setSyncState({ kind: 'idle' });
    resetLocationIfMissingInBase();
  }, [resetLocationIfMissingInBase]);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
    } catch {
      // Clear local auth state even if network request fails.
    }
    setIsAuthenticated(false);
    setIsEditMode(false);
    setIsPreviewing(false);
    setEditTab('content');
    setConfirmExitPrompt(false);
    setDraftContent(null);
    setEditorResetCount((count) => count + 1);
    setSyncState({ kind: 'idle' });
    resetLocationIfMissingInBase();
  }, [resetLocationIfMissingInBase]);

  const handleUploadImage = useCallback(async (file: File): Promise<string> => {
    try {
      const result = await uploadMedia(file);
      return result.url;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsAuthenticated(false);
        setIsAuthModalOpen(true);
      }
      throw err;
    }
  }, []);

  const handleUploadAsset = useCallback(async (file: File): Promise<string> => {
    try {
      const result = await uploadAsset(file);
      return result.url;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsAuthenticated(false);
        setIsAuthModalOpen(true);
      }
      throw err;
    }
  }, []);

  const activeTitle = activeNode?.title ?? currentFolder?.title ?? 'Index';
  const showEditChrome = isEditMode && !isPreviewing;
  const isStickerEditMode = showEditChrome && editTab === 'stickers';

  const showUpdateCol = resolvedTheme.dirColumns !== 'name-only';
  const showMetaCol = resolvedTheme.dirColumns === 'name-update-meta';
  const showIconCol = resolvedTheme.iconStyle !== 'none';
  const hasLogo = isSafeMediaUrl(resolvedTheme.titleLogoUrl);
  const marqueeText = resolvedTheme.marqueeText.trim();

  const renderMarquee = (position: 'top' | 'bottom') => {
    if (!marqueeText || resolvedTheme.marqueePosition !== position) return null;
    const repeated = [0, 1, 2, 3];
    return (
      <div
        className={`archive-marquee archive-marquee-${position}`}
        data-speed={resolvedTheme.marqueeSpeed}
        aria-label={marqueeText}
      >
        <div className="archive-marquee-track">
          <div className="archive-marquee-group">
            {repeated.map((idx) => (
              <span
                key={`a-${idx}`}
                className="archive-marquee-item"
                aria-hidden={idx > 0}
              >
                {marqueeText}
              </span>
            ))}
          </div>
          <div className="archive-marquee-group" aria-hidden="true">
            {repeated.map((idx) => (
              <span key={`b-${idx}`} className="archive-marquee-item">
                {marqueeText}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
    <div
      className={[
        'archive-page',
        effectiveVisuals.hideSidebar ? 'archive-sidebar-hidden' : '',
        showEditChrome ? 'archive-is-editing' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={effectiveVisuals.cssVars}
      data-layout={resolvedTheme.layoutMode}
      data-hr={resolvedTheme.hrStyle}
      data-dir-cols={resolvedTheme.dirColumns}
      data-icon-style={resolvedTheme.iconStyle}
      data-link-hover={resolvedTheme.linkHoverStyle}
      data-filter={effectiveVisuals.filterPreset}
      data-cursor={
        effectiveVisuals.hasCustomCursor
          ? 'custom'
          : resolvedTheme.cursorStyle
      }
    >
      {effectiveVisuals.bgLayerStyle && (
        <div
          className={`archive-bg-layer${effectiveVisuals.bgFixed ? ' archive-bg-fixed' : ''}`}
          style={effectiveVisuals.bgLayerStyle}
          aria-hidden="true"
        />
      )}

      {renderMarquee('top')}

      <div className="archive-shell">
        <header className="archive-top">
          <h1 className="archive-title">
            {hasLogo ? (
              <Link href="/" className="archive-logo-link">
                <img
                  src={resolvedTheme.titleLogoUrl}
                  alt={effectiveContent.siteTitle}
                  className="archive-title-logo"
                />
              </Link>
            ) : folderAncestors.length === 0 ? (
              <InlineEditableText
                value={effectiveContent.siteTitle}
                editable={showEditChrome}
                onCommit={(next) =>
                  applyDraftMutation((cur) => ({ ...cur, siteTitle: next }))
                }
                ariaLabel="站点大标题"
              />
            ) : (
              <span className="archive-breadcrumb">
                <Link href="/" className="archive-breadcrumb-link">
                  {effectiveContent.siteTitle}
                </Link>
                {folderAncestors.map((folder, index) => {
                  const label = folder.dirName.replace(/\/+$/, '');
                  const isLast = index === folderAncestors.length - 1;
                  const folderPath = getNodePath(
                    effectiveContent.nodes,
                    folder.id,
                  );
                  return (
                    <Fragment key={folder.id}>
                      <span className="archive-breadcrumb-sep"> / </span>
                      {isLast ? (
                        <span>{label} /</span>
                      ) : (
                        <Link
                          href={folderPath}
                          className="archive-breadcrumb-link"
                        >
                          {label}
                        </Link>
                      )}
                    </Fragment>
                  );
                })}
              </span>
            )}
          </h1>

          <div className="archive-head-row">
            {!effectiveVisuals.hideSidebar && (
              <div className="dir-header-grid">
                {showIconCol && (
                  <span className="dir-header-spacer" aria-hidden="true" />
                )}
                <InlineEditableText
                  value={resolvedTheme.colNameLabel || 'Name'}
                  editable={showEditChrome}
                  onCommit={(next) => handleUpdateTheme({ colNameLabel: next })}
                  className="archive-col-label"
                  maxLength={60}
                  ariaLabel="名称列标题"
                />
                {showUpdateCol && (
                  <InlineEditableText
                    value={resolvedTheme.colUpdateLabel || 'Update'}
                    editable={showEditChrome}
                    onCommit={(next) =>
                      handleUpdateTheme({ colUpdateLabel: next })
                    }
                    className="archive-col-label"
                    maxLength={60}
                    ariaLabel="日期列标题"
                  />
                )}
                {showMetaCol && (
                  <InlineEditableText
                    value={resolvedTheme.colMetaLabel || 'Info'}
                    editable={showEditChrome}
                    onCommit={(next) =>
                      handleUpdateTheme({ colMetaLabel: next })
                    }
                    className="archive-col-label"
                    maxLength={60}
                    ariaLabel="备注列标题"
                  />
                )}
              </div>
            )}

            <div className="content-header-cell desktop-only">
              <InlineEditableText
                value={activeTitle}
                editable={showEditChrome && Boolean(activeNode)}
                onCommit={(next) => handleUpdateActiveNodeMeta({ title: next })}
                className="archive-col-label"
                maxLength={200}
                ariaLabel="当前页面标题"
              />
            </div>
          </div>
        </header>

        <hr className="archive-hr archive-hr-top" />

        <main className="archive-main">
          {!effectiveVisuals.hideSidebar && (
            <section className="archive-left">
              <DirectoryListing
                nodes={effectiveContent.nodes}
                currentFolderId={currentFolderId}
                currentFolderLabel={currentFolderLabel}
                activeNodeId={activeNode?.id ?? null}
                parentHref={parentHref}
                theme={resolvedTheme}
                dirtyNodeIds={dirtyNodeIds}
                isEditMode={showEditChrome}
                disabled={syncState.kind === 'syncing'}
                onCreateNode={handleCreateNode}
                onRenameNode={handleRenameNode}
                onMoveSibling={handleMoveSibling}
                onDeleteNode={handleDeleteNode}
              />
            </section>
          )}

          <section className="archive-right" aria-label={activeTitle}>
            <div className="mobile-content-header">
              {!effectiveVisuals.hideSidebar && (
                <hr className="archive-hr archive-hr-mobile" />
              )}
              <span className="archive-col-label">{activeTitle}</span>
            </div>

            {showEditChrome && activeNode && (
              <div
                className="edit-bar"
                role="region"
                aria-label="编辑模式控制栏"
              >
                <div className="edit-bar-row">
                  <div className="edit-bar-status">
                    <span className="edit-bar-tag">
                      编辑模式 // {activeEditPathLabel}
                    </span>
                    {hasUnsavedChanges && (
                      <span className="edit-bar-unsaved">有未保存修改</span>
                    )}
                    {syncState.kind === 'syncing' && (
                      <span className="edit-bar-sync">正在同步...</span>
                    )}
                    {syncState.kind === 'saved' && (
                      <span className="edit-bar-sync">{syncState.message}</span>
                    )}
                    {syncState.kind === 'error' && (
                      <span className="edit-bar-error" role="alert">
                        {syncState.message}
                      </span>
                    )}
                  </div>

                  <div className="edit-bar-actions">
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={() => setIsPreviewing(true)}
                      disabled={syncState.kind === 'syncing'}
                      title="隐藏所有编辑工具栏，预览访客看到的最终效果"
                    >
                      [ 访客预览 ]
                    </button>
                    <button
                      type="button"
                      className={`retro-btn${
                        hasUnsavedChanges ? ' retro-btn-primary' : ''
                      }`}
                      onClick={() => void handleSaveAndSync()}
                      disabled={
                        syncState.kind === 'syncing' || !hasUnsavedChanges
                      }
                      title={
                        storageMode === 'github'
                          ? '保存并同步到 GitHub（Ctrl+S）'
                          : '保存到本地文件（Ctrl+S）'
                      }
                    >
                      [ 保存并同步 ]
                    </button>
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={handleDiscard}
                      disabled={
                        syncState.kind === 'syncing' || !hasUnsavedChanges
                      }
                    >
                      [ 放弃修改 ]
                    </button>
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={handleExitEditMode}
                      disabled={syncState.kind === 'syncing'}
                    >
                      [ 退出编辑 ]
                    </button>
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={() => void handleLogout()}
                      disabled={syncState.kind === 'syncing'}
                      title="清除登录会话并退出编辑"
                    >
                      [ 退出登录 ]
                    </button>
                  </div>
                </div>

                {/* Main studio tabs */}
                <div className="edit-bar-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'content'}
                    className={`retro-btn${editTab === 'content' ? ' retro-btn-active' : ''}`}
                    onClick={() => setEditTab('content')}
                  >
                    [ 内容编辑 ]
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'stickers'}
                    className={`retro-btn${editTab === 'stickers' ? ' retro-btn-active' : ''}`}
                    onClick={() => setEditTab('stickers')}
                  >
                    [ 贴纸图层 ({activeStickers.length}) ]
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'pageStyle'}
                    className={`retro-btn${editTab === 'pageStyle' ? ' retro-btn-active' : ''}`}
                    onClick={() => setEditTab('pageStyle')}
                  >
                    [ 本页风格 ]
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'siteDesign'}
                    className={`retro-btn${editTab === 'siteDesign' ? ' retro-btn-active' : ''}`}
                    onClick={() => setEditTab('siteDesign')}
                  >
                    [ 全站设计 ]
                  </button>
                </div>

                {effectiveVisuals.hideSidebar && (
                  <div className="edit-bar-quicknav">
                    <span>侧栏已隐藏 · 快捷切换目录:</span>
                    {getChildren(effectiveContent.nodes, null).map((rootNode) => (
                      <Link
                        key={rootNode.id}
                        href={getNodePath(effectiveContent.nodes, rootNode.id)}
                        className="dir-mini-btn edit-quicknav-link"
                      >
                        {rootNode.dirName}
                      </Link>
                    ))}
                  </div>
                )}

                {confirmExitPrompt && (
                  <div className="edit-bar-confirm" role="alert">
                    <span>有未保存的修改，确定退出编辑模式？</span>
                    <div className="edit-bar-actions">
                      <button
                        type="button"
                        className="retro-btn retro-btn-primary"
                        onClick={handleConfirmExitDiscard}
                      >
                        [ 确认退出 ]
                      </button>
                      <button
                        type="button"
                        className="retro-btn"
                        onClick={() => setConfirmExitPrompt(false)}
                      >
                        [ 继续编辑 ]
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {showEditChrome && editTab === 'pageStyle' && activeNode && (
              <PageStylePanel
                node={activeNode}
                siteTheme={resolvedTheme}
                disabled={syncState.kind === 'syncing'}
                onUpdateNodeMeta={handleUpdateActiveNodeMeta}
                onUpdatePageStyle={handleUpdateActivePageStyle}
                onUploadAsset={handleUploadAsset}
              />
            )}

            {showEditChrome && editTab === 'siteDesign' && (
              <SiteDesignPanel
                theme={resolvedTheme}
                siteTitle={effectiveContent.siteTitle}
                serverSignature={effectiveContent.serverSignature}
                customFonts={effectiveContent.customFonts ?? []}
                disabled={syncState.kind === 'syncing'}
                onUpdateTheme={handleUpdateTheme}
                onResetTheme={handleResetTheme}
                onUpdateSiteIdentity={(patch) =>
                  applyDraftMutation((cur) => ({
                    ...cur,
                    ...(patch.siteTitle !== undefined
                      ? { siteTitle: patch.siteTitle }
                      : {}),
                    ...(patch.serverSignature !== undefined
                      ? { serverSignature: patch.serverSignature }
                      : {}),
                  }))
                }
                onAddGoogleFont={handleAddGoogleFont}
                onRemoveGoogleFont={handleRemoveGoogleFont}
                onAddCustomFont={handleAddCustomFont}
                onRemoveCustomFont={handleRemoveCustomFont}
                onUploadAsset={handleUploadAsset}
              />
            )}

            {isStickerEditMode && activeNode && (
              <StickerToolbar
                stickers={activeStickers}
                selectedStickerId={selectedStickerId}
                stageRef={stageRef}
                customFonts={effectiveContent.customFonts ?? []}
                googleFonts={resolvedTheme.googleFonts}
                disabled={syncState.kind === 'syncing'}
                onSelectSticker={setSelectedStickerId}
                onAddSticker={handleAddSticker}
                onUpdateSticker={handleUpdateSticker}
                onDuplicateSticker={handleDuplicateSticker}
                onDeleteSticker={handleDeleteSticker}
                onUploadImage={handleUploadImage}
              />
            )}

            {showEditChrome &&
              editTab === 'content' &&
              activeStickers.length > 0 && (
                <div className="edit-sticker-notice" role="status">
                  <span>
                    本页有 {activeStickers.length}{' '}
                    个贴纸（内容编辑时暂隐，切至「贴纸图层」或「访客预览」查看）
                  </span>
                  <button
                    type="button"
                    className="dir-mini-btn"
                    onClick={() => setEditTab('stickers')}
                  >
                    [ 切至贴纸图层 ]
                  </button>
                </div>
              )}

            {showEditChrome &&
              editTab === 'content' &&
              isViewingFolderOverview && (
                <div className="edit-folder-hint">
                  当前文件夹暂无子页面：可在左侧点击「+ 新建页面」或「+
                  新建文件夹」创建内容，也可直接在此编辑该文件夹的简介。
                </div>
              )}

            <div
              ref={stageRef}
              className={`archive-right-stage${isStickerEditMode ? ' archive-right-stage-sticker-edit' : ''}`}
              onPointerDown={(event) => {
                if (
                  isStickerEditMode &&
                  !(event.target as HTMLElement).closest('.sticker-item')
                ) {
                  setSelectedStickerId(null);
                }
              }}
            >
              <div className="archive-stage-content">
                {isLoading ? (
                  <p className="archive-loading">Loading index...</p>
                ) : showEditChrome && editTab === 'content' && activeNode ? (
                  <RichEditor
                    key={`${activeNode.id}:${editorResetCount}`}
                    initialHtml={activeNode.html}
                    onChange={handleEditorHtmlChange}
                    onUploadImage={handleUploadImage}
                    onUploadAsset={handleUploadAsset}
                    customFonts={effectiveContent.customFonts ?? []}
                    googleFonts={resolvedTheme.googleFonts}
                    onAddGoogleFont={handleAddGoogleFont}
                    onAddCustomFont={handleAddCustomFont}
                    disabled={syncState.kind === 'syncing'}
                  />
                ) : activeNode && activeNode.html.trim().length > 0 ? (
                  <ContentViewer html={activeNode.html} />
                ) : (
                  <p className="archive-loading">(empty directory)</p>
                )}
              </div>

              {(!showEditChrome || editTab !== 'content') && (
                <StickerLayer
                  stickers={activeStickers}
                  stageRef={stageRef}
                  isEditMode={isStickerEditMode}
                  selectedStickerId={selectedStickerId}
                  disabled={syncState.kind === 'syncing'}
                  onSelectSticker={setSelectedStickerId}
                  onUpdateSticker={handleUpdateSticker}
                />
              )}
            </div>

            {isStickerEditMode && (
              <div className="sticker-stage-footer-hint">
                提示：虚线框仅为定位参考，不占任何边距；向下拖动贴纸会自动延伸页面高度，编辑与访客预览完全一致。
              </div>
            )}

            <StickerMobileCollage
              stickers={activeStickers}
              isEditMode={isStickerEditMode}
            />
          </section>
        </main>

        {resolvedTheme.showFooter && (
          <>
            <hr className="archive-hr archive-hr-bottom" />
            <footer className="archive-footer">
              <InlineEditableText
                value={effectiveContent.serverSignature}
                editable={showEditChrome}
                onCommit={(next) =>
                  applyDraftMutation((cur) => ({
                    ...cur,
                    serverSignature: next,
                  }))
                }
                maxLength={180}
                ariaLabel="页脚署名"
              />
            </footer>
          </>
        )}
      </div>

      {renderMarquee('bottom')}
    </div>

      {isEditMode && isPreviewing && (
        <button
          type="button"
          className="preview-exit-fab"
          onClick={() => setIsPreviewing(false)}
        >
          [ 返回编辑模式 ]
        </button>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        siteTitle={effectiveContent.siteTitle}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </>
  );
}

export default App;
