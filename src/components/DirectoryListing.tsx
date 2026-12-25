import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import {
  formatApacheDate,
  getChildren,
  getDescendantIds,
  getNodePath,
  type ArchiveNode,
  type ArchiveNodeKind,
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
  dirtyNodeIds?: ReadonlySet<string>;
  isEditMode?: boolean;
  disabled?: boolean;
  onCreateNode?: (kind: ArchiveNodeKind, name: string) => void;
  onRenameNode?: (nodeId: string, newName: string) => void;
  onDeleteNode?: (nodeId: string) => void;
}

export function DirectoryListing({
  nodes,
  currentFolderId,
  currentFolderLabel,
  activeNodeId,
  parentHref,
  dirtyNodeIds,
  isEditMode = false,
  disabled = false,
  onCreateNode,
  onRenameNode,
  onDeleteNode,
}: DirectoryListingProps) {
  const [creatingKind, setCreatingKind] = useState<ArchiveNodeKind | null>(
    null,
  );
  const [createName, setCreateName] = useState('');

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Reset transient inline forms when navigating folders or leaving edit mode
  useEffect(() => {
    setCreatingKind(null);
    setCreateName('');
    setRenamingId(null);
    setRenameValue('');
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
  };

  const handleRenameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed || !renamingId || !onRenameNode) return;
    onRenameNode(renamingId, trimmed);
    setRenamingId(null);
    setRenameValue('');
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

  return (
    <nav className="dir-list" aria-label="Archive directory listing">
      <div className="dir-row dir-row-parent">
        <span className="dir-cell-icon">
          <ParentDirIcon />
        </span>
        <span className="dir-cell-name">
          <Link href={parentHref} className="apache-link">
            Parent Directory
          </Link>
        </span>
        <span className="dir-cell-update" aria-hidden="true" />
        <span className="dir-cell-size">-</span>
      </div>

      {visibleChildren.length === 0 && (
        <div className="dir-empty-row">
          {isEditMode ? '(当前目录为空)' : '(empty)'}
        </div>
      )}

      {visibleChildren.map((node) => {
        const isActive = node.id === activeNodeId;
        const isDirty = isEditMode && Boolean(dirtyNodeIds?.has(node.id));
        const href = getNodePath(nodes, node.id);
        const useFolderIcon = node.kind === 'folder' || node.parentId === null;
        const cannotDelete = node.parentId === null && rootCount <= 1;
        const descendantCount =
          confirmDeleteId === node.id && node.kind === 'folder'
            ? getDescendantIds(nodes, node.id).size
            : 0;

        return (
          <div key={node.id} className="dir-item-wrap">
            <div className={`dir-row${isActive ? ' dir-row-active' : ''}`}>
              <span className="dir-cell-icon">
                {useFolderIcon ? (
                  isActive ? (
                    <OpenFolderIcon />
                  ) : (
                    <ClosedFolderIcon />
                  )
                ) : isActive ? (
                  <ActiveDocumentIcon />
                ) : (
                  <DocumentIcon />
                )}
              </span>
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
              <span className="dir-cell-update">
                {formatApacheDate(node.updatedAt)}
              </span>
              <span className="dir-cell-size">{node.sizeKo} Ko</span>
            </div>

            {isEditMode && (
              <div className="dir-row-edit-controls">
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => openRenameForm(node)}
                  disabled={disabled}
                >
                  [ 重命名 ]
                </button>
                <button
                  type="button"
                  className="dir-mini-btn"
                  onClick={() => openDeleteConfirm(node.id)}
                  disabled={disabled || cannotDelete}
                  title={cannotDelete ? '至少保留一个根目录项' : `删除 ${node.dirName}`}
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
                    maxLength={80}
                    disabled={disabled}
                    required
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
                  maxLength={80}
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
