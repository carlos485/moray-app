import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { es } from '../i18n/es';

interface DialogProps {
  title: string;
  /** Dim text right after the title, e.g. the collection the dialog works on. */
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** For panels with a list and a detail pane. */
  wide?: boolean;
  /** Small text at the end of the header: a step counter, a shortcut. */
  aside?: ReactNode;
  /** Width in rem for dialogs that are neither default nor wide. */
  widthRem?: number;
  /** No header bar: the content carries its own title; the name stays for screen readers. */
  bare?: boolean;
  /** The content lays out its own panes and reaches the edges. */
  flush?: boolean;
}

/** Stacked dialogs sit later in the document: Escape belongs to the last one only. */
function useCloseOnEscape(dialog: RefObject<HTMLDivElement | null>, onClose: () => void) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const open = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (open[open.length - 1] !== dialog.current) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [dialog, onClose]);
}

export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
  aside,
  widthRem,
  bare = false,
  flush = false,
}: DialogProps) {
  const titleId = useId();

  const dialog = useRef<HTMLDivElement>(null);
  useCloseOnEscape(dialog, onClose);

  const sizeClass = wide ? 'w-[56rem]' : 'w-105';
  return (
    <div className="animate-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-24">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={widthRem ? { width: `${widthRem}rem` } : undefined}
        className={`${widthRem ? '' : sizeClass} animate-pop relative max-w-[90vw] rounded-[10px] border border-border bg-pop text-fg shadow-2xl`}
      >
        <div
          className={
            bare
              ? 'absolute right-3 top-2.5'
              : 'flex items-center gap-2.5 border-b border-border px-4 py-3'
          }
        >
          <h2
            id={titleId}
            className={bare ? 'sr-only' : `${subtitle ? '' : 'flex-1 '}text-[15px] font-semibold`}
          >
            {title}
          </h2>
          {subtitle && <span className="flex-1 text-fg-muted">{subtitle}</span>}
          {aside && <span className="text-xs text-fg-muted">{aside}</span>}
          <button
            type="button"
            aria-label={es.common.closeWindow}
            className="text-base text-fg-muted hover:text-fg"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className={flush ? 'text-sm' : 'px-4 py-3 text-sm'}>{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}
