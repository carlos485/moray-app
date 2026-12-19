import { useEffect, useId, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** For panels with a list and a detail pane. */
  wide?: boolean;
}

export function Dialog({ title, onClose, children, footer, wide = false }: DialogProps) {
  const titleId = useId();

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-24">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`${wide ? 'w-[56rem]' : 'w-105'} max-w-[90vw] rounded-md border border-border bg-bar text-fg shadow-xl`}
      >
        <h2 id={titleId} className="border-b border-border px-4 py-3 text-sm font-semibold">
          {title}
        </h2>
        <div className="px-4 py-3 text-sm">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">{footer}</div>
        )}
      </div>
    </div>
  );
}
