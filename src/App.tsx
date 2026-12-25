import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  computeTreeMetrics,
  findNodeByPath,
  getAncestors,
  getChildren,
  getDescendantIds,
  getNodePath,
  slugifySegment,
  type ArchiveNode,
  type ArchiveNodeKind,
  type SiteContent,
} from '../shared/schema';
import { AuthModal } from './components/AuthModal';
import { ContentViewer } from './components/ContentViewer';
import { DirectoryListing } from './components/DirectoryListing';
import { RichEditor } from './components/RichEditor';
import { useSecretSequence } from './hooks/useSecretSequence';
import {
  ApiError,
  fetchContent,
  fetchSession,
  logout,
  saveContent,
  uploadMedia,
  type StorageMode,
} from './lib/api';
import { DEFAULT_SITE_CONTENT } from './lib/fallbackContent';

type SyncState =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

function areNodeCoreFieldsEqual(a: ArchiveNode, b: ArchiveNode): boolean {
  return (
    a.id === b.id &&
    a.slug === b.slug &&
    a.dirName === b.dirName &&
    a.title === b.title &&
    a.kind === b.kind &&
    a.parentId === b.parentId &&
    a.html === b.html
  );
}

function areSiteContentsEqual(a: SiteContent, b: SiteContent): boolean {
  if (
    a.siteTitle !== b.siteTitle ||
    a.serverSignature !== b.serverSignature ||
    a.nodes.length !== b.nodes.length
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

export function App() {
  const [location, setLocation] = useLocation();

  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [draftContent, setDraftContent] = useState<SiteContent | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [isLoading, setIsLoading] = useState(true);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [showMetaEditor, setShowMetaEditor] = useState(false);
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

    // matched.kind === 'folder': open folder listing on left, auto-display first child page on right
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
    if (isEditMode) return;
    if (isAuthenticated) {
      setIsEditMode(true);
      setSyncState({ kind: 'idle' });
      return;
    }
    setIsAuthModalOpen(true);
  }, [isAuthenticated, isEditMode]);

  useSecretSequence('(.)', handleSecretHandshake, {
    timeoutMs: 3000,
    enabled: !isAuthModalOpen,
  });

  const handleAuthenticated = useCallback((mode: StorageMode) => {
    setStorageMode(mode);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    setIsEditMode(true);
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
        setLocation(getNodePath(nextNodes, newNode.id));
      }
    },
    [applyDraftMutation, currentFolderId, effectiveContent.nodes, setLocation],
  );

  const handleRenameNode = useCallback(
    (nodeId: string, rawName: string) => {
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
          return {
            ...node,
            dirName: nextDirName,
            title: nextTitle,
            updatedAt: nowIso,
          };
        }),
      }));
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
    setShowMetaEditor(false);
    setConfirmExitPrompt(false);
    setSyncState({ kind: 'idle' });
  }, [hasUnsavedChanges]);

  const handleConfirmExitDiscard = useCallback(() => {
    setDraftContent(null);
    setIsEditMode(false);
    setShowMetaEditor(false);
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
    setShowMetaEditor(false);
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

  const activeTitle = activeNode?.title ?? currentFolder?.title ?? 'Index';

  return (
    <div className="archive-page">
      <header className="archive-top">
        <h1 className="archive-title">
          {folderAncestors.length === 0 ? (
            effectiveContent.siteTitle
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
          <div className="dir-header-grid" aria-hidden="true">
            <span className="dir-header-spacer" />
            <span className="archive-col-label">Name</span>
            <span className="archive-col-label">Update</span>
            <span className="archive-col-label">Size</span>
          </div>

          <div className="content-header-cell desktop-only">
            <span className="archive-col-label">{activeTitle}</span>
          </div>
        </div>
      </header>

      <hr className="archive-hr archive-hr-top" />

      <main className="archive-main">
        <section className="archive-left">
          <DirectoryListing
            nodes={effectiveContent.nodes}
            currentFolderId={currentFolderId}
            currentFolderLabel={currentFolderLabel}
            activeNodeId={activeNode?.id ?? null}
            parentHref={parentHref}
            dirtyNodeIds={dirtyNodeIds}
            isEditMode={isEditMode}
            disabled={syncState.kind === 'syncing'}
            onCreateNode={handleCreateNode}
            onRenameNode={handleRenameNode}
            onDeleteNode={handleDeleteNode}
          />
        </section>

        <section className="archive-right" aria-label={activeTitle}>
          <div className="mobile-content-header">
            <hr className="archive-hr archive-hr-mobile" />
            <span className="archive-col-label">{activeTitle}</span>
          </div>

          {isEditMode && activeNode && (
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
                    className={`retro-btn${showMetaEditor ? ' retro-btn-active' : ''}`}
                    onClick={() => setShowMetaEditor((prev) => !prev)}
                    disabled={syncState.kind === 'syncing'}
                  >
                    [ 网站设置 ]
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

              {showMetaEditor && (
                <div className="edit-meta-panel">
                  <label className="edit-meta-field">
                    <span>页面标题:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={activeNode.title}
                      onChange={(event) => {
                        const value = event.target.value;
                        const targetId = activeNode.id;
                        applyDraftMutation((current) => ({
                          ...current,
                          nodes: current.nodes.map((node) =>
                            node.id === targetId
                              ? { ...node, title: value }
                              : node,
                          ),
                        }));
                      }}
                      maxLength={120}
                    />
                  </label>
                  <label className="edit-meta-field">
                    <span>目录名称:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={activeNode.dirName}
                      onChange={(event) => {
                        const value = event.target.value;
                        const targetId = activeNode.id;
                        applyDraftMutation((current) => ({
                          ...current,
                          nodes: current.nodes.map((node) =>
                            node.id === targetId
                              ? { ...node, dirName: value }
                              : node,
                          ),
                        }));
                      }}
                      maxLength={80}
                    />
                  </label>
                  <label className="edit-meta-field">
                    <span>站点标题:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={effectiveContent.siteTitle}
                      onChange={(event) => {
                        const value = event.target.value;
                        applyDraftMutation((current) => ({
                          ...current,
                          siteTitle: value,
                        }));
                      }}
                      maxLength={120}
                    />
                  </label>
                  <label className="edit-meta-field">
                    <span>页脚署名:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={effectiveContent.serverSignature}
                      onChange={(event) => {
                        const value = event.target.value;
                        applyDraftMutation((current) => ({
                          ...current,
                          serverSignature: value,
                        }));
                      }}
                      maxLength={180}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {isEditMode && isViewingFolderOverview && (
            <div className="edit-folder-hint">
              当前文件夹暂无子页面：可在左侧点击「+ 新建页面」或「+
              新建文件夹」创建内容，也可直接在此编辑该文件夹的简介。
            </div>
          )}

          {isLoading ? (
            <p className="archive-loading">Loading index...</p>
          ) : isEditMode && activeNode ? (
            <RichEditor
              key={`${activeNode.id}:${editorResetCount}`}
              initialHtml={activeNode.html}
              onChange={handleEditorHtmlChange}
              onUploadImage={handleUploadImage}
              disabled={syncState.kind === 'syncing'}
            />
          ) : activeNode && activeNode.html.trim().length > 0 ? (
            <ContentViewer html={activeNode.html} />
          ) : (
            <p className="archive-loading">(empty directory)</p>
          )}
        </section>
      </main>

      <hr className="archive-hr archive-hr-bottom" />

      <footer className="archive-footer">
        {effectiveContent.serverSignature}
      </footer>

      <AuthModal
        isOpen={isAuthModalOpen}
        siteTitle={effectiveContent.siteTitle}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}

export default App;
