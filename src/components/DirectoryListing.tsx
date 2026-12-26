import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import {
  formatApacheDate,
  getChildren,
  getDescendantIds,
  getNodePath,
  type ArchiveNode,
  type ArchiveNodeKind,
  type ResolvedSiteTheme,
} from '../../shared/schema';
import {
  ActiveDocumentIcon,
  ClosedFolderIcon,
  DocumentIcon,
  OpenFolderIcon,
  ParentDirIcon,
} from './ApacheIcons';

export interface DirectoryListingProps {
  nodes: ArchiveNode[];
  currentFolderId: string | null;
  currentFolderLabel: string;
  activeNodeId: string | null;
  parentHref: string;
  theme: ResolvedSiteTheme;
  dirtyNodeIds?: ReadonlySet<string>;
  isEditMode?: boolean;
  disabled?: boolean;
  onCreateNode?: (kind: ArchiveNodeKind, name: string) => void;
  onRenameNode?: (nodeId: string, newName: string, newMeta?: string) => void;
  onMoveSibling?: (nodeId: string, direction: 'up' | 'down') => void;
  onDeleteNode?: (nodeId: string) => void;
}

export function DirectoryListing({
  nodes,
  currentFolderId,
  currentFolderLabel,
  activeNodeId,
  parentHref,
  theme,
  dirtyNodeIds,
  isEditMode = false,
  disabled = false,
  onCreateNode,
  onRenameNode,
  onMoveSibling,
  onDeleteNode,
}: DirectoryListingProps) {
  const [creatingKind, setCreatingKind] = useState<ArchiveNodeKind | null>(
    null,
  );
  const [createName, setCreateName] = useState('');

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameMetaValue, setRenameMetaValue] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCreatingKind(null);
    setCreateName('');
    setRenamingId(null);
    setRenameValue('');
    setRenameMetaValue('');
    setConfirmDeleteId(null);
  }, [currentFolderId, isEditMode]);

  useEffect(() => {
    if (creatingKind) {
      window.requestAnimationFrame(() => createInputRef.current?.focus());
    }
  }, [creatingKind]);

  useEffect(() => {
    if (renamingId) {
      window.requestAnimationFrame(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      });
    }
  }, [renamingId]);

  const visibleChildren = getChildren(nodes, currentFolderId);
  const rootCount = getChildren(nodes, null).length;

  const showUpdateCol = theme.dirColumns !== 'name-only';
  const showMetaCol = theme.dirColumns === 'name-update-meta';
  const showIconCol = theme.iconStyle !== 'none';

  const openCreateForm = (kind: ArchiveNodeKind) => {
    setRenamingId(null);
    setConfirmDeleteId(null);
    setCreatingKind(kind);
    setCreateName('');
  };

  const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = createName.trim();
    if (!trimmed || !creatingKind || !onCreateNode) return;
    onCreateNode(creatingKind, trimmed);
    setCreatingKind(null);
    setCreateName('');
  };

  const openRenameForm = (node: ArchiveNode) => {
    setCreatingKind(null);
    setConfirmDeleteId(null);
    setRenamingId(node.id);
    setRenameValue(node.dirName);
    setRenameMetaValue(node.meta ?? '');
  };

  const handleRenameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || !renamingId || !onRenameNode) return;
    onRenameNode(renamingId, trimmed, renameMetaValue.trim());
    setRenamingId(null);
    setRenameValue('');
    setRenameMetaValue('');
  };

  const openDeleteConfirm = (nodeId: string) => {
    setCreatingKind(null);
    setRenamingId(null);
    setConfirmDeleteId(nodeId);
  };

  const handleConfirmDelete = (nodeId: string) => {
    if (!onDeleteNode) return;
    onDeleteNode(nodeId);
    setConfirmDeleteId(null);
  };

  const renderParentIcon = () => {
    if (theme.iconStyle === 'ascii') {
      return <span className="apache-ascii-icon">[..]</span>;
    }
    return <ParentDirIcon />;
  };

  const renderNodeIcon = (node: ArchiveNode, isActive: boolean) => {
    const useFolderIcon = node.kind === 'folder' || node.parentId === null;
    if (theme.iconStyle === 'ascii') {
      if (useFolderIcon) {
        return (
          <span className="apache-ascii-icon">
            {isActive ? '[OPEN]' : '[DIR]'}
          </span>
        );
      }
      return (
        <span className="apache-ascii-icon">
          {isActive ? '[*]' : '[DOC]'}
        </span>
      );
    }
    if (useFolderIcon) {
      return isActive ? <OpenFolderIcon /> : <ClosedFolderIcon />;
    }
    return isActive ? <ActiveDocumentIcon /> : <DocumentIcon />;
  };

  return (
    <nav className="dir-list" aria-label="Archive directory listing">
      {theme.showParentDir && (
        <div className="dir-row dir-row-parent">
          {showIconCol && (
            <span className="dir-cell-icon">{renderParentIcon()}</span>
          )}
          <span className="dir-cell-name">
            <Link href={parentHref} className="apache-link">
              {theme.parentDirLabel || 'Parent Directory'}
            </Link>
          </span>
          {showUpdateCol && (
            <span className="dir-cell-update" aria-hidden="true" />
          )}
          {showMetaCol && <span className="dir-cell-meta">-</span>}
        </div>
      )}

      {visibleChildren.length === 0 && (
        <div className="dir-empty-row">
          {isEditMode ? '(当前目录为空)' : '(empty)'}
        </div>
      )}

      {visibleChildren.map((node, index) => {
        const isActive = node.id === activeNodeId;
        const isDirty = isEditMode && Boolean(dirtyNodeIds?.has(node.id));
        const href = getNodePath(nodes, node.id);
        const cannotDelete = node.parentId === null && rootCount <= 1;
        const descendantCount =
          confirmDeleteId === node.id && node.kind === 'folder'
            ? getDescendantIds(nodes, node.id).size
            : 0;
        const isFirst = index === 0;
        const isLast = index === visibleChildren.length - 1;

        return (
          <div key={node.id} className="dir-item-wrap">
            <div className={`dir-row${isActive ? ' dir-row-active' : ''}`}>
              {showIconCol && (
                <span className="dir-cell-icon">
                  {renderNodeIcon(node, isActive)}
                </span>
              )}
              <span className="dir-cell-name">
                {isActive ? (
                  <span className="dir-active-label" aria-current="page">
                    {node.dirName}
                  </span>
                ) : (
                  <Link href={href} className="apache-link">
                    {node.dirName}
                  </Link>
                )}
                {isDirty && (
                  <span className="dir-dirty-mark" title="有未保存修改">
                    *
                  </span>
                )}
              </span>
              {showUpdateCol && (
                <span className="dir-cell-update">
                  {formatApacheDate(node.updatedAt)}
                </span>
              )}
              {showMetaCol && (
                <span className="dir-cell-meta">{node.meta || ''}</span>
              )}
            </div>

            {isEditMode && (
              <div className="dir-row-edit-controls">
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => onMoveSibling?.(node.id, 'up')}
                  disabled={disabled || isFirst}
                  title="上移一项"
                >
                  [ ↑ ]
                </button>
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => onMoveSibling?.(node.id, 'down')}
                  disabled={disabled || isLast}
                  title="下移一项"
                >
                  [ ↓ ]
                </button>
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => openRenameForm(node)}
                  disabled={disabled}
                >
                  {showMetaCol ? '[ 重命名/备注 ]' : '[ 重命名 ]'}
                </button>
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => openDeleteConfirm(node.id)}
                  disabled={disabled || cannotDelete}
                  title={
                    cannotDelete
                      ? '至少保留一个根目录项'
                      : `删除 ${node.dirName}`
                  }
                >
                  [ 删除 ]
                </button>
              </div>
            )}

            {isEditMode && renamingId === node.id && (
              <form
                className="dir-inline-box"
                onSubmit={handleRenameSubmit}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    setRenamingId(null);
                  }
                }}
              >
                <label className="dir-inline-label" htmlFor={`rename-${node.id}`}>
                  重命名「{node.dirName}」:
                </label>
                <div className="dir-inline-row">
                  <input
                    ref={renameInputRef}
                    id={`rename-${node.id}`}
                    type="text"
                    className="dir-inline-input"
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    maxLength={120}
                    disabled={disabled}
                    required
                  />
                </div>
                <label
                  className="dir-inline-label"
                  htmlFor={`rename-meta-${node.id}`}
                >
                  目录备注（可选，如 2026 / FILM）:
                </label>
                <div className="dir-inline-row">
                  <input
                    id={`rename-meta-${node.id}`}
                    type="text"
                    className="dir-inline-input"
                    value={renameMetaValue}
                    onChange={(event) => setRenameMetaValue(event.target.value)}
                    placeholder="留空则不显示备注"
                    maxLength={120}
                    disabled={disabled}
                  />
                  <button
                    type="submit"
                    className="retro-btn retro-btn-primary"
                    disabled={disabled || !renameValue.trim()}
                  >
                    [ 确定 ]
                  </button>
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={() => setRenamingId(null)}
                    disabled={disabled}
                  >
                    [ 取消 ]
                  </button>
                </div>
              </form>
            )}

            {isEditMode && confirmDeleteId === node.id && (
              <div className="dir-inline-box dir-inline-box-danger" role="alert">
                <p className="dir-inline-msg">
                  {descendantCount > 0
                    ? `确定删除文件夹「${node.dirName}」及其包含的 ${descendantCount} 个子项？`
                    : `确定删除「${node.dirName}」？`}
                </p>
                <div className="dir-inline-row">
                  <button
                    type="button"
                    className="retro-btn retro-btn-primary"
                    onClick={() => handleConfirmDelete(node.id)}
                    disabled={disabled}
                  >
                    [ 确认删除 ]
                  </button>
                  <button
                    type="button"
                    className="retro-btn"
                    onClick={() => setConfirmDeleteId(null)}
                    disabled={disabled}
                  >
                    [ 取消 ]
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {isEditMode && (
        <div className="dir-create-section">
          <div className="dir-create-actions">
            <button
              type="button"
              className={`retro-btn${creatingKind === 'page' ? ' retro-btn-active' : ''}`}
              onClick={() => openCreateForm('page')}
              disabled={disabled}
            >
              [ + 新建页面 ]
            </button>
            <button
              type="button"
              className={`retro-btn${creatingKind === 'folder' ? ' retro-btn-active' : ''}`}
              onClick={() => openCreateForm('folder')}
              disabled={disabled}
            >
              [ + 新建文件夹 ]
            </button>
          </div>

          {creatingKind && (
            <form
              className="dir-inline-box"
              onSubmit={handleCreateSubmit}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setCreatingKind(null);
                }
              }}
            >
              <label className="dir-inline-label" htmlFor="bdb-create-node-name">
                在 {currentFolderLabel} 中新建
                {creatingKind === 'folder' ? '文件夹' : '页面'}:
              </label>
              <div className="dir-inline-row">
                <input
                  ref={createInputRef}
                  id="bdb-create-node-name"
                  type="text"
                  className="dir-inline-input"
                  value={createName}
                  onChange={(event) => setCreateName(event.target.value)}
                  placeholder={
                    creatingKind === 'folder'
                      ? '输入文件夹名称（如：2026）'
                      : '输入页面名称（如：新作品）'
                  }
                  maxLength={120}
                  disabled={disabled}
                  required
                />
                <button
                  type="submit"
                  className="retro-btn retro-btn-primary"
                  disabled={disabled || !createName.trim()}
                >
                  [ 创建 ]
                </button>
                <button
                  type="button"
                  className="retro-btn"
                  onClick={() => setCreatingKind(null)}
                  disabled={disabled}
                >
                  [ 取消 ]
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </nav>
  );
}
