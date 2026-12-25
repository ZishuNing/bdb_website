import { Link } from 'wouter';
import { formatApacheDate, type PageItem } from '../../shared/schema';
import { ClosedFolderIcon, OpenFolderIcon, ParentDirIcon } from './ApacheIcons';

export interface DirectoryListingProps {
  pages: PageItem[];
  activeSlug: string;
  dirtySlugs?: ReadonlySet<string>;
  isEditMode?: boolean;
}

export function slugToHref(slug: string): string {
  return slug === 'index' ? '/' : `/${slug}`;
}

export function DirectoryListing({
  pages,
  activeSlug,
  dirtySlugs,
  isEditMode = false,
}: DirectoryListingProps) {
  return (
    <nav className="dir-list" aria-label="Archive directory listing">
      <div className="dir-row dir-row-parent">
        <span className="dir-cell-icon">
          <ParentDirIcon />
        </span>
        <span className="dir-cell-name">
          <Link href="/" className="apache-link">
            Parent Directory
          </Link>
        </span>
        <span className="dir-cell-update" aria-hidden="true" />
        <span className="dir-cell-size">-</span>
      </div>

      {pages.map((page) => {
        const isActive = page.slug === activeSlug;
        const isDirty = isEditMode && Boolean(dirtySlugs?.has(page.slug));
        const href = slugToHref(page.slug);

        return (
          <div
            key={page.slug}
            className={`dir-row${isActive ? ' dir-row-active' : ''}`}
          >
            <span className="dir-cell-icon">
              {isActive ? <OpenFolderIcon /> : <ClosedFolderIcon />}
            </span>
            <span className="dir-cell-name">
              {isActive ? (
                <span className="dir-active-label" aria-current="page">
                  {page.dirName}
                </span>
              ) : (
                <Link href={href} className="apache-link">
                  {page.dirName}
                </Link>
              )}
              {isDirty && (
                <span className="dir-dirty-mark" title="Unsaved changes">
                  *
                </span>
              )}
            </span>
            <span className="dir-cell-update">
              {formatApacheDate(page.updatedAt)}
            </span>
            <span className="dir-cell-size">{page.sizeKo} Ko</span>
          </div>
        );
      })}
    </nav>
  );
}
