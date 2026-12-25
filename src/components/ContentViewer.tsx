import { useMemo } from 'react';
import { sanitizeArchiveHtml } from '../lib/sanitize';

export interface ContentViewerProps {
  html: string;
}

export function ContentViewer({ html }: ContentViewerProps) {
  const safeHtml = useMemo(() => sanitizeArchiveHtml(html), [html]);

  return (
    <article
      className="archive-content"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
