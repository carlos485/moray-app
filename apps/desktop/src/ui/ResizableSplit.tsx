import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

const MIN_RATIO = 0.2;
const MAX_RATIO = 0.8;
const DEFAULT_RATIO = 0.55;
const KEY_STEP = 0.05;
const PERCENT = 100;

export type SplitOrientation = 'stacked' | 'side-by-side';

function clampRatio(ratio: number): number {
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}

interface ResizableSplitProps {
  primary: ReactNode;
  secondary: ReactNode;
  /** Accessible name of the divider. */
  label: string;
  /** `stacked` puts the second pane below the first, `side-by-side` to its right. */
  orientation?: SplitOrientation;
}

const KEYS: Record<SplitOrientation, { less: string; more: string }> = {
  stacked: { less: 'ArrowUp', more: 'ArrowDown' },
  'side-by-side': { less: 'ArrowLeft', more: 'ArrowRight' },
};

/** Two panes with a draggable divider that also answers to the arrow keys. */
export function ResizableSplit({
  primary,
  secondary,
  label,
  orientation = 'stacked',
}: ResizableSplitProps) {
  const container = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(DEFAULT_RATIO);
  const [dragging, setDragging] = useState(false);
  const stacked = orientation === 'stacked';

  const moveTo = (event: PointerEvent) => {
    const bounds = container.current?.getBoundingClientRect();
    const size = stacked ? bounds?.height : bounds?.width;
    if (!bounds || !size) return;
    const offset = stacked ? event.clientY - bounds.top : event.clientX - bounds.left;
    setRatio(clampRatio(offset / size));
  };

  const startDragging = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const handleKey = (event: KeyboardEvent) => {
    if (event.key === KEYS[orientation].less) setRatio((current) => clampRatio(current - KEY_STEP));
    if (event.key === KEYS[orientation].more) setRatio((current) => clampRatio(current + KEY_STEP));
  };

  return (
    <div ref={container} className={`flex min-h-0 flex-1 ${stacked ? 'flex-col' : 'flex-row'}`}>
      <div style={{ flexBasis: `${ratio * PERCENT}%` }} className="min-h-0 min-w-0 shrink-0 grow-0">
        {primary}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation={stacked ? 'horizontal' : 'vertical'}
        aria-label={label}
        aria-valuemin={MIN_RATIO * PERCENT}
        aria-valuemax={MAX_RATIO * PERCENT}
        aria-valuenow={Math.round(ratio * PERCENT)}
        className={`shrink-0 rounded bg-border hover:bg-accent focus-visible:bg-accent ${
          stacked ? 'my-1 h-1.5 cursor-row-resize' : 'mx-1 w-1.5 cursor-col-resize'
        } ${dragging ? 'bg-accent' : ''}`}
        onPointerDown={startDragging}
        onPointerMove={(event) => dragging && moveTo(event)}
        onPointerUp={() => setDragging(false)}
        onKeyDown={handleKey}
      />
      <div className="min-h-0 min-w-0 flex-1">{secondary}</div>
    </div>
  );
}
