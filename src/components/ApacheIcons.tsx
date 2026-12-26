interface IconProps {
  className?: string;
}

/**
 * Classic 1990s Apache "Parent Directory" curved black pixel arrow.
 */
export function ParentDirIcon({ className = 'apache-icon' }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Arrowhead pointing left */}
      <rect x="2" y="9" width="2" height="2" fill="currentColor" />
      <rect x="4" y="8" width="2" height="4" fill="currentColor" />
      <rect x="6" y="7" width="2" height="6" fill="currentColor" />
      {/* Curved stem coming from top-right */}
      <rect x="8" y="9" width="5" height="2" fill="currentColor" />
      <rect x="11" y="8" width="3" height="2" fill="currentColor" />
      <rect x="12" y="6" width="3" height="3" fill="currentColor" />
      <rect x="11" y="4" width="3" height="2" fill="currentColor" />
      <rect x="9" y="3" width="3" height="2" fill="currentColor" />
      <rect x="7" y="2" width="3" height="2" fill="currentColor" />
      {/* Subtle anti-alias pixel accents matching classic Apache GIF */}
      <rect x="8" y="8" width="1" height="1" fill="currentColor" fillOpacity="0.45" />
      <rect x="13" y="9" width="1" height="1" fill="currentColor" fillOpacity="0.45" />
    </svg>
  );
}

/**
 * Classic 1990s tan/ochre closed folder icon for inactive directory rows.
 */
export function ClosedFolderIcon({ className = 'apache-icon' }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Outer outline */}
      <rect x="2" y="2" width="6" height="1" fill="#3a2815" />
      <rect x="1" y="3" width="1" height="11" fill="#3a2815" />
      <rect x="8" y="3" width="1" height="1" fill="#3a2815" />
      <rect x="9" y="4" width="7" height="1" fill="#3a2815" />
      <rect x="16" y="5" width="1" height="9" fill="#3a2815" />
      <rect x="2" y="14" width="14" height="1" fill="#3a2815" />
      {/* Tab fill */}
      <rect x="2" y="3" width="6" height="2" fill="#e5b870" />
      <rect x="2" y="3" width="5" height="1" fill="#fff0d4" />
      {/* Front folder body */}
      <rect x="2" y="5" width="14" height="9" fill="#f2cf94" />
      {/* Top highlight */}
      <rect x="2" y="5" width="13" height="1" fill="#fff4de" />
      {/* Right & bottom bevel shadow */}
      <rect x="15" y="5" width="1" height="9" fill="#c7954a" />
      <rect x="2" y="13" width="14" height="1" fill="#c7954a" />
    </svg>
  );
}

/**
 * Classic active/open folder icon with paper document peeking out,
 * matching the selected `archives/` row in the 2007 MMM Apache index.
 */
export function OpenFolderIcon({ className = 'apache-icon' }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Paper sheet peeking out from top of folder */}
      <rect x="4" y="1" width="7" height="1" fill="#444444" />
      <rect x="3" y="2" width="1" height="4" fill="#444444" />
      <rect x="11" y="2" width="1" height="4" fill="#444444" />
      <rect x="4" y="2" width="7" height="4" fill="#ffffff" />
      {/* Tiny pixel lines on paper */}
      <rect x="5" y="3" width="4" height="1" fill="#999999" />
      <rect x="5" y="5" width="5" height="1" fill="#bbbbbb" />

      {/* Back folder tab edge behind paper */}
      <rect x="1" y="4" width="2" height="1" fill="#3a2815" />
      <rect x="12" y="4" width="4" height="1" fill="#3a2815" />
      <rect x="2" y="5" width="1" height="1" fill="#e5b870" />
      <rect x="12" y="5" width="4" height="1" fill="#e5b870" />

      {/* Front open folder body */}
      <rect x="1" y="5" width="1" height="9" fill="#3a2815" />
      <rect x="2" y="6" width="14" height="1" fill="#3a2815" />
      <rect x="16" y="5" width="1" height="9" fill="#3a2815" />
      <rect x="2" y="14" width="14" height="1" fill="#3a2815" />

      <rect x="2" y="7" width="14" height="7" fill="#f2cf94" />
      <rect x="2" y="7" width="13" height="1" fill="#fff4de" />
      <rect x="15" y="7" width="1" height="7" fill="#c7954a" />
      <rect x="2" y="13" width="14" height="1" fill="#c7954a" />
    </svg>
  );
}

/**
 * Classic 1990s Apache white folded-corner page icon for inactive page items inside subfolders.
 */
export function DocumentIcon({ className = 'apache-icon' }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Page white body */}
      <rect x="4" y="2" width="7" height="12" fill="#ffffff" />
      <rect x="11" y="5" width="3" height="9" fill="#ffffff" />
      {/* Outer outline */}
      <rect x="3" y="1" width="8" height="1" fill="#444444" />
      <rect x="3" y="2" width="1" height="12" fill="#444444" />
      <rect x="3" y="14" width="12" height="1" fill="#444444" />
      <rect x="14" y="5" width="1" height="9" fill="#444444" />
      {/* Folded top-right dog-ear corner */}
      <rect x="11" y="2" width="1" height="3" fill="#444444" />
      <rect x="11" y="4" width="3" height="1" fill="#444444" />
      <rect x="12" y="2" width="1" height="1" fill="#666666" />
      <rect x="13" y="3" width="1" height="1" fill="#666666" />
      <rect x="12" y="3" width="1" height="1" fill="#e6e6e6" />
      {/* Pixel text lines */}
      <rect x="5" y="6" width="7" height="1" fill="#888888" />
      <rect x="5" y="8" width="7" height="1" fill="#888888" />
      <rect x="5" y="10" width="5" height="1" fill="#aaaaaa" />
      <rect x="5" y="12" width="6" height="1" fill="#aaaaaa" />
    </svg>
  );
}

/**
 * Active folded-corner document icon for the currently open page inside a subfolder.
 */
export function ActiveDocumentIcon({ className = 'apache-icon' }: IconProps) {
  return (
    <svg
      className={className}
      width="18"
      height="16"
      viewBox="0 0 18 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Crisp white body with subtle archive tint & bold black outline */}
      <rect x="4" y="2" width="7" height="12" fill="#f4f4f4" />
      <rect x="11" y="5" width="3" height="9" fill="#f4f4f4" />
      {/* Sharp black outline */}
      <rect x="3" y="1" width="8" height="1" fill="#000000" />
      <rect x="3" y="2" width="1" height="12" fill="#000000" />
      <rect x="3" y="14" width="12" height="1" fill="#000000" />
      <rect x="14" y="5" width="1" height="9" fill="#000000" />
      {/* Solid black dog-ear corner to mark active document */}
      <rect x="11" y="2" width="1" height="3" fill="#000000" />
      <rect x="11" y="4" width="3" height="1" fill="#000000" />
      <rect x="12" y="2" width="1" height="2" fill="#000000" />
      <rect x="13" y="3" width="1" height="1" fill="#000000" />
      {/* Bold black text lines */}
      <rect x="5" y="6" width="7" height="1" fill="#000000" />
      <rect x="5" y="8" width="7" height="1" fill="#000000" />
      <rect x="5" y="10" width="5" height="1" fill="#333333" />
      <rect x="5" y="12" width="6" height="1" fill="#333333" />
    </svg>
  );
}
