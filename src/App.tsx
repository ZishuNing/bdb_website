import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import {
  computeSizeKo,
  type PageItem,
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

interface PageDraft {
  html?: string;
  title?: string;
}

interface SiteMetaDraft {
  siteTitle?: string;
  serverSignature?: string;
}

type SyncState =
  | { kind: 'idle' }
  | { kind: 'syncing' }
  | { kind: 'saved'; message: string }
  | { kind: 'error'; message: string };

function resolveSlugFromPath(pathname: string, pages: PageItem[]): string {
  const clean = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!clean || clean === 'index') {
    return (
      pages.find((page) => page.slug === 'index')?.slug ??
      pages[0]?.slug ??
      'index'
    );
  }
  const matched = pages.find((page) => page.slug.toLowerCase() === clean);
  return matched?.slug ?? pages[0]?.slug ?? 'index';
}

export function App() {
  const [location] = useLocation();

  const [savedContent, setSavedContent] = useState<SiteContent | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [isLoading, setIsLoading] = useState(true);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [draftsBySlug, setDraftsBySlug] = useState<Record<string, PageDraft>>(
    {},
  );
  const [siteMetaDraft, setSiteMetaDraft] = useState<SiteMetaDraft>({});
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
        setSavedContent(contentRes.content);
        setStorageMode(contentRes.mode);
        if (sessionRes) {
          setIsAuthenticated(sessionRes.authenticated);
          setStorageMode(sessionRes.mode);
        }
      } catch {
        if (cancelled) return;
        setSavedContent(DEFAULT_SITE_CONTENT);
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

  const baseContent = savedContent ?? DEFAULT_SITE_CONTENT;

  const effectiveContent = useMemo<SiteContent>(() => {
    const pages = baseContent.pages.map((page) => {
      const draft = draftsBySlug[page.slug];
      if (!draft) return page;
      const html = draft.html ?? page.html;
      const title = draft.title ?? page.title;
      return {
        ...page,
        html,
        title,
        sizeKo: draft.html !== undefined ? computeSizeKo(html) : page.sizeKo,
      };
    });

    return {
      siteTitle: siteMetaDraft.siteTitle ?? baseContent.siteTitle,
      serverSignature:
        siteMetaDraft.serverSignature ?? baseContent.serverSignature,
      pages,
    };
  }, [baseContent, draftsBySlug, siteMetaDraft]);

  const dirtySlugs = useMemo(() => {
    const dirty = new Set<string>();
    for (const page of baseContent.pages) {
      const draft = draftsBySlug[page.slug];
      if (!draft) continue;
      const htmlChanged =
        draft.html !== undefined && draft.html !== page.html;
      const titleChanged =
        draft.title !== undefined && draft.title !== page.title;
      if (htmlChanged || titleChanged) {
        dirty.add(page.slug);
      }
    }
    return dirty;
  }, [baseContent.pages, draftsBySlug]);

  const hasMetaChanges = useMemo(() => {
    const titleChanged =
      siteMetaDraft.siteTitle !== undefined &&
      siteMetaDraft.siteTitle !== baseContent.siteTitle;
    const sigChanged =
      siteMetaDraft.serverSignature !== undefined &&
      siteMetaDraft.serverSignature !== baseContent.serverSignature;
    return titleChanged || sigChanged;
  }, [baseContent.serverSignature, baseContent.siteTitle, siteMetaDraft]);

  const hasUnsavedChanges = dirtySlugs.size > 0 || hasMetaChanges;

  const activeSlug = useMemo(
    () => resolveSlugFromPath(location, effectiveContent.pages),
    [location, effectiveContent.pages],
  );

  const activePage = useMemo(
    () =>
      effectiveContent.pages.find((page) => page.slug === activeSlug) ??
      effectiveContent.pages[0],
    [effectiveContent.pages, activeSlug],
  );

  const savedActivePage = useMemo(
    () =>
      baseContent.pages.find((page) => page.slug === activeSlug) ??
      baseContent.pages[0],
    [baseContent.pages, activeSlug],
  );

  useEffect(() => {
    const baseTitle = effectiveContent.siteTitle || 'bracketdotbracket';
    if (!activePage || activePage.slug === 'index') {
      document.title = `Index of /${baseTitle}`;
    } else {
      document.title = `Index of /${baseTitle}/${activePage.slug}`;
    }
  }, [activePage, effectiveContent.siteTitle]);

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

  const handleSecretHandshake = useCallback(() => {
    if (isEditMode) return;
    if (isAuthenticated) {
      setIsEditMode(true);
      setSyncState({ kind: 'idle' });
      return;
    }
    setIsAuthModalOpen(true);
  }, [isAuthenticated, isEditMode]);

  useSecretSequence('bdb', handleSecretHandshake, {
    timeoutMs: 2500,
    enabled: !isAuthModalOpen,
  });

  const handleAuthenticated = useCallback((mode: StorageMode) => {
    setStorageMode(mode);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    setIsEditMode(true);
    setSyncState({ kind: 'idle' });
  }, []);

  const updatePageDraft = useCallback(
    (slug: string, patch: PageDraft) => {
      const savedPage = baseContent.pages.find((page) => page.slug === slug);
      setDraftsBySlug((prev) => {
        const current = prev[slug] ?? {};
        const merged: PageDraft = { ...current, ...patch };

        const htmlMatchesSaved =
          merged.html === undefined ||
          (savedPage !== undefined && merged.html === savedPage.html);
        const titleMatchesSaved =
          merged.title === undefined ||
          (savedPage !== undefined && merged.title === savedPage.title);

        if (htmlMatchesSaved && titleMatchesSaved) {
          if (!(slug in prev)) return prev;
          const next = { ...prev };
          delete next[slug];
          return next;
        }

        if (
          current.html === merged.html &&
          current.title === merged.title
        ) {
          return prev;
        }

        return { ...prev, [slug]: merged };
      });

      setSyncState((prev) =>
        prev.kind === 'saved' || prev.kind === 'error'
          ? { kind: 'idle' }
          : prev,
      );
      setConfirmExitPrompt(false);
    },
    [baseContent.pages],
  );

  const handleEditorHtmlChange = useCallback(
    (nextHtml: string) => {
      if (!activePage) return;
      if (nextHtml === activePage.html) return;
      updatePageDraft(activePage.slug, { html: nextHtml });
    },
    [activePage, updatePageDraft],
  );

  const handleSaveAndSync = useCallback(async (): Promise<boolean> => {
    if (syncState.kind === 'syncing') return false;

    const payload: SiteContent = {
      siteTitle: effectiveContent.siteTitle.trim() || baseContent.siteTitle,
      serverSignature:
        effectiveContent.serverSignature.trim() || baseContent.serverSignature,
      pages: effectiveContent.pages.map((page) => {
        const fallback = baseContent.pages.find((p) => p.slug === page.slug);
        return {
          ...page,
          title: page.title.trim() || fallback?.title || page.title,
        };
      }),
    };

    setSyncState({ kind: 'syncing' });
    setConfirmExitPrompt(false);

    try {
      const response = await saveContent(payload);
      setSavedContent(response.content);
      setStorageMode(response.mode);
      setDraftsBySlug({});
      setSiteMetaDraft({});
      setSyncState({
        kind: 'saved',
        message:
          response.mode === 'github'
            ? 'Synced to GitHub ✓'
            : 'Saved locally ✓',
      });
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setIsAuthenticated(false);
        setIsAuthModalOpen(true);
        setSyncState({
          kind: 'error',
          message: 'Session expired — please re-authenticate.',
        });
        return false;
      }
      const message =
        err instanceof Error ? err.message : 'Failed to save changes.';
      setSyncState({ kind: 'error', message });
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

  const handleDiscard = useCallback(() => {
    setDraftsBySlug({});
    setSiteMetaDraft({});
    setConfirmExitPrompt(false);
    setEditorResetCount((count) => count + 1);
    setSyncState({ kind: 'idle' });
  }, []);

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

  const handleDiscardAndExit = useCallback(() => {
    setDraftsBySlug({});
    setSiteMetaDraft({});
    setIsEditMode(false);
    setShowMetaEditor(false);
    setConfirmExitPrompt(false);
    setSyncState({ kind: 'idle' });
  }, []);

  const handleSaveAndExit = useCallback(async () => {
    const ok = await handleSaveAndSync();
    if (ok) {
      setIsEditMode(false);
      setShowMetaEditor(false);
      setConfirmExitPrompt(false);
    }
  }, [handleSaveAndSync]);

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
    setDraftsBySlug({});
    setSiteMetaDraft({});
    setSyncState({ kind: 'idle' });
  }, []);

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

  const activeTitle = activePage?.title ?? 'Index';

  return (
    <div className="archive-page">
      <header className="archive-top">
        <h1 className="archive-title">{effectiveContent.siteTitle}</h1>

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
            pages={effectiveContent.pages}
            activeSlug={activeSlug}
            dirtySlugs={dirtySlugs}
            isEditMode={isEditMode}
          />
        </section>

        <section className="archive-right" aria-label={activeTitle}>
          <div className="mobile-content-header">
            <hr className="archive-hr archive-hr-mobile" />
            <span className="archive-col-label">{activeTitle}</span>
          </div>

          {isEditMode && activePage && (
            <div className="edit-bar" role="region" aria-label="Edit mode controls">
              <div className="edit-bar-row">
                <div className="edit-bar-status">
                  <span className="edit-bar-tag">
                    EDIT MODE // {activePage.dirName}
                  </span>
                  {hasUnsavedChanges && (
                    <span className="edit-bar-unsaved">
                      * UNSAVED
                      {dirtySlugs.size > 1 ? ` (${dirtySlugs.size} DIRS)` : ''}
                    </span>
                  )}
                  {syncState.kind === 'syncing' && (
                    <span className="edit-bar-sync">Syncing...</span>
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
                        ? 'Save and commit changes to GitHub (Ctrl+S)'
                        : 'Save changes locally (Ctrl+S)'
                    }
                  >
                    [ Save &amp; Sync ]
                  </button>
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={handleDiscard}
                    disabled={
                      syncState.kind === 'syncing' || !hasUnsavedChanges
                    }
                  >
                    [ Discard ]
                  </button>
                  <button
                    type="button"
                    className={`retro-btn${showMetaEditor ? ' retro-btn-active' : ''}`}
                    onClick={() => setShowMetaEditor((prev) => !prev)}
                    disabled={syncState.kind === 'syncing'}
                  >
                    [ Meta ]
                  </button>
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={handleExitEditMode}
                    disabled={syncState.kind === 'syncing'}
                  >
                    [ Exit ]
                  </button>
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={() => void handleLogout()}
                    disabled={syncState.kind === 'syncing'}
                    title="Clear edit session cookie"
                  >
                    [ Logout ]
                  </button>
                </div>
              </div>

              {confirmExitPrompt && (
                <div className="edit-bar-confirm" role="alert">
                  <span>Unsaved changes pending:</span>
                  <div className="edit-bar-actions">
                    <button
                      type="button"
                      className="retro-btn retro-btn-primary"
                      onClick={() => void handleSaveAndExit()}
                    >
                      [ Save &amp; Exit ]
                    </button>
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={handleDiscardAndExit}
                    >
                      [ Discard &amp; Exit ]
                    </button>
                    <button
                      type="button"
                      className="retro-btn"
                      onClick={() => setConfirmExitPrompt(false)}
                    >
                      [ Stay ]
                    </button>
                  </div>
                </div>
              )}

              {showMetaEditor && (
                <div className="edit-meta-panel">
                  <label className="edit-meta-field">
                    <span>Section Header ({activePage.dirName}):</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={activePage.title}
                      onChange={(event) =>
                        updatePageDraft(activePage.slug, {
                          title: event.target.value,
                        })
                      }
                      placeholder={savedActivePage?.title}
                      maxLength={80}
                    />
                  </label>
                  <label className="edit-meta-field">
                    <span>Site Title:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={effectiveContent.siteTitle}
                      onChange={(event) =>
                        setSiteMetaDraft((prev) => ({
                          ...prev,
                          siteTitle: event.target.value,
                        }))
                      }
                      maxLength={120}
                    />
                  </label>
                  <label className="edit-meta-field">
                    <span>Server Signature:</span>
                    <input
                      type="text"
                      className="edit-meta-input"
                      value={effectiveContent.serverSignature}
                      onChange={(event) =>
                        setSiteMetaDraft((prev) => ({
                          ...prev,
                          serverSignature: event.target.value,
                        }))
                      }
                      maxLength={180}
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {isLoading ? (
            <p className="archive-loading">Loading index...</p>
          ) : isEditMode && activePage ? (
            <RichEditor
              key={`${activePage.slug}:${editorResetCount}`}
              initialHtml={activePage.html}
              onChange={handleEditorHtmlChange}
              onUploadImage={handleUploadImage}
              disabled={syncState.kind === 'syncing'}
            />
          ) : (
            <ContentViewer html={activePage?.html ?? ''} />
          )}
        </section>
      </main>

      <hr className="archive-hr archive-hr-bottom" />

      <footer className="archive-footer">
        {effectiveContent.serverSignature}
      </footer>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}

export default App;
