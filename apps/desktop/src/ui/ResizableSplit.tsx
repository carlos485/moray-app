import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

const MIN_RATIO = 0.2;
const MAX_RATIO = 0.8;
const DEFAULT_RATIO = 0.55;
const KEY_STEP = 0.05;
const PERCENT = 100;

function clampRatio(ratio: number): number {
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}

interface ResizableSplitProps {
  primary: ReactNode;
  secondary: ReactNode;
  /** Accessible name of the divider. */
  label: string;
}

/** Two stacked panes with a draggable divider that also answers to the arrow keys. */
export function ResizableSplit({ primary, secondary, label }: ResizableSplitProps) {
  const container = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(DEFAULT_RATIO);
  const [dragging, setDragging] = useState(false);

  const moveTo = (clientY: number) => {
    const bounds = container.current?.getBoundingClientRect();
    if (!bounds || bounds.height === 0) return;
    setRatio(clampRatio((clientY - bounds.top) / bounds.height));
  };

  const startDragging = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };

  const handleKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowUp') setRatio((current) => clampRatio(current - KEY_STEP));
    if (event.key === 'ArrowDown') setRatio((current) => clampRatio(current + KEY_STEP));
  };

  return (
    <div ref={container} className="flex min-h-0 flex-1 flex-col">
      <div style={{ flexBasis: `${ratio * PERCENT}%` }} className="min-h-0 shrink-0 grow-0">
        {primary}
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-label={label}
        aria-valuemin={MIN_RATIO * PERCENT}
        aria-valuemax={MAX_RATIO * PERCENT}
        aria-valuenow={Math.round(ratio * PERCENT)}
        className={`my-1 h-1.5 shrink-0 cursor-row-resize rounded bg-border hover:bg-accent focus-visible:bg-accent ${dragging ? 'bg-accent' : ''}`}
        onPointerDown={startDragging}
        onPointerMove={(event) => dragging && moveTo(event.clientY)}
        onPointerUp={() => setDragging(false)}
        onKeyDown={handleKey}
      />
      <div className="min-h-0 flex-1">{secondary}</div>
    </div>
  );
}
