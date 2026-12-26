import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type JSX } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { CustomFont } from '../../shared/schema';
import { EditorToolbar } from './EditorToolbar';
import {
  ACCEPTED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  createEditorExtensions,
} from './editorExtensions';
import '../styles/editor.css';

export interface RichEditorProps {
  initialHtml: string;
  onChange: (html: string) => void;
  onUploadImage: (file: File) => Promise<string>;
  onUploadAsset?: (file: File) => Promise<string>;
  customFonts?: readonly CustomFont[];
  googleFonts?: readonly string[];
  onAddGoogleFont?: (family: string) => void;
  onAddCustomFont?: (font: CustomFont) => void;
  disabled?: boolean;
}

function isSupportedImageFile(file: File): boolean {
  return (ACCEPTED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type);
}

export function RichEditor({
  initialHtml,
  onChange,
  onUploadImage,
  onUploadAsset,
  customFonts = [],
  googleFonts = [],
  onAddGoogleFont,
  onAddCustomFont,
  disabled = false,
}: RichEditorProps): JSX.Element {
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const onChangeRef = useRef(onChange);
  const onUploadImageRef = useRef(onUploadImage);
  const onUploadAssetRef = useRef(onUploadAsset ?? onUploadImage);
  const disabledRef = useRef(disabled);
  const lastEmittedHtmlRef = useRef<string>(initialHtml);
  const dragDepthRef = useRef(0);

  onChangeRef.current = onChange;
  onUploadImageRef.current = onUploadImage;
  onUploadAssetRef.current = onUploadAsset ?? onUploadImage;
  disabledRef.current = disabled;

  const extensions = useMemo(() => createEditorExtensions(), []);

  // Forward ref to access editor inside drop/paste handlers cleanly
  const editorInstanceRef = useRef<ReturnType<typeof useEditor>>(null);

  const uploadAndInsertFile = useCallback(async (file: File, insertPos?: number) => {
    const activeEditor = editorInstanceRef.current;
    if (!activeEditor || disabledRef.current) return;

    if (!isSupportedImageFile(file)) {
      setUploadError(
        `不支持的文件格式“${file.name || '剪贴板图片'}”，仅支持 PNG、JPG、GIF、WebP 或 SVG。`,
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(`“${file.name || '图片'}”超过 6 MB 上传限制，请压缩后重试。`);
      return;
    }

    setUploadError(null);
    setUploadingName(file.name || '图片');

    try {
      const url = await onUploadImageRef.current(file);
      if (!url) {
        throw new Error('上传完成但未返回图片地址。');
      }

      const chain = activeEditor.chain().focus();
      if (typeof insertPos === 'number') {
        chain.insertContentAt(insertPos, {
          type: 'image',
          attrs: {
            src: url,
            alt: file.name ? file.name.replace(/\.[^.]+$/, '') : '',
          },
        });
      } else {
        chain.setImage({
          src: url,
          alt: file.name ? file.name.replace(/\.[^.]+$/, '') : '',
        });
      }
      chain.run();
    } catch (err) {
      const message = err instanceof Error ? err.message : '图片上传失败，请稍后重试。';
      setUploadError(message);
    } finally {
      setUploadingName(null);
    }
  }, []);

  const uploadMultipleFiles = useCallback(
    async (files: File[], insertPos?: number) => {
      let currentPos = insertPos;
      for (const file of files) {
        await uploadAndInsertFile(file, currentPos);
        currentPos = undefined;
      }
    },
    [uploadAndInsertFile],
  );

  const handleUploadAsset = useCallback(async (file: File): Promise<string> => {
    return onUploadAssetRef.current(file);
  }, []);

  const editor = useEditor({
    extensions,
    content: initialHtml,
    editable: !disabled,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      lastEmittedHtmlRef.current = html;
      onChangeRef.current(html);
    },
    editorProps: {
      attributes: {
        class: 'bdb-prose',
        spellcheck: 'true',
      },
      handleDOMEvents: {
        // Prevent clicking inside <summary> from collapsing <details open> while editing
        click: (_view, event) => {
          const target = event.target;
          if (target instanceof HTMLElement && target.closest('summary.bdb-details-summary')) {
            event.preventDefault();
          }
          return false;
        },
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || disabledRef.current) return false;
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith('image/'),
        );
        if (files.length === 0) return false;

        event.preventDefault();
        setIsDraggingFile(false);
        dragDepthRef.current = 0;

        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        void uploadMultipleFiles(files, coords?.pos);
        return true;
      },
      handlePaste: (_view, event) => {
        if (disabledRef.current) return false;
        const clipboardFiles: File[] = [];
        const items = event.clipboardData?.items;
        if (items) {
          for (let i = 0; i < items.length; i += 1) {
            const item = items[i];
            if (item.kind === 'file' && item.type.startsWith('image/')) {
              const file = item.getAsFile();
              if (file) clipboardFiles.push(file);
            }
          }
        }
        if (clipboardFiles.length === 0) return false;

        event.preventDefault();
        void uploadMultipleFiles(clipboardFiles);
        return true;
      },
    },
  });

  editorInstanceRef.current = editor;

  // Keep editable state synced with `disabled` prop
  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  // Sync external `initialHtml` changes (e.g. switching directories or discarding edits)
  // without triggering an extraneous dirty-state loop.
  useEffect(() => {
    if (!editor) return;
    if (initialHtml === lastEmittedHtmlRef.current) {
      return;
    }
    const currentHtml = editor.getHTML();
    if (currentHtml !== initialHtml) {
      editor.commands.setContent(initialHtml, false);
      lastEmittedHtmlRef.current = editor.getHTML();
      setUploadError(null);
      setResetSignal((n) => n + 1);
    }
  }, [editor, initialHtml]);

  function hasDraggedFiles(event: DragEvent<HTMLDivElement>): boolean {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    if (disabled || !hasDraggedFiles(event)) return;
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    if (disabled || !hasDraggedFiles(event)) return;
    event.preventDefault();
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!hasDraggedFiles(event)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFile(false);
    }
  }

  function handleDropWrapper() {
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
  }

  return (
    <div
      className={`bdb-editor-shell${disabled ? ' is-disabled' : ''}${isDraggingFile ? ' is-dragging' : ''}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDropWrapper}
    >
      <EditorToolbar
        editor={editor}
        disabled={disabled}
        uploadingName={uploadingName}
        uploadError={uploadError}
        onDismissUploadError={() => setUploadError(null)}
        onUploadFile={(file) => uploadAndInsertFile(file)}
        onUploadAsset={handleUploadAsset}
        customFonts={customFonts}
        googleFonts={googleFonts}
        onAddGoogleFont={onAddGoogleFont}
        onAddCustomFont={onAddCustomFont}
        resetSignal={resetSignal}
      />

      {isDraggingFile && (
        <div className="bdb-drop-banner" aria-live="polite">
          松开鼠标即可上传 PNG / JPG / GIF / WebP / SVG 图片到归档
        </div>
      )}

      <div className="bdb-editor-body bdb-editor-content">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
