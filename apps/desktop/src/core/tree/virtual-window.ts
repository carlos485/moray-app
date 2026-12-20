/** SPEC §14: the tree is virtualized from this many rows on. */
export const VIRTUALIZE_FROM = 500;
/** Rows drawn above and below the viewport so a fast scroll never shows a gap. */
export const OVERSCAN_ROWS = 10;

export interface RowWindow {
  /** Index of the first row to draw. */
  start: number;
  /** Index after the last row to draw. */
  end: number;
}

interface WindowInput {
  rowCount: number;
  rowHeight: number;
  /** Distance scrolled past the top of the list, in pixels. */
  scrollTop: number;
  viewportHeight: number;
}

/** The slice of rows worth drawing; below `VIRTUALIZE_FROM` every row is drawn. */
export function visibleRows({
  rowCount,
  rowHeight,
  scrollTop,
  viewportHeight,
}: WindowInput): RowWindow {
  if (rowCount < VIRTUALIZE_FROM || rowHeight <= 0) return { start: 0, end: rowCount };
  const visibleCount = Math.ceil(viewportHeight / rowHeight);
  // A scroll position left over from a longer list (a search just narrowed it) must not point
  // past the last row.
  const lastFirst = Math.max(0, rowCount - visibleCount);
  const first = Math.min(Math.floor(Math.max(0, scrollTop) / rowHeight), lastFirst);
  return {
    start: Math.max(0, first - OVERSCAN_ROWS),
    end: Math.min(rowCount, first + visibleCount + OVERSCAN_ROWS),
  };
}
