import { useEffect, useRef } from 'react';

export interface ContextMenuItem {
  label: string;
  onSelect: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Listening to `pointerdown` (not `click`) keeps the click that opened the menu
    // from reaching this listener and closing the menu in the same event.
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      onClose();
    };
    window.addEventListener('pointerdown', closeOnOutsidePointer);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('pointerdown', closeOnOutsidePointer);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  return (
    <ul
      ref={menuRef}
      role="menu"
      style={{ left: x, top: y }}
      className="animate-pop fixed z-50 min-w-40 rounded-md border border-border-strong bg-pop py-1 text-sm shadow-lg"
    >
      {items.map((item) => (
        <li key={item.label} role="none">
          <button
            type="button"
            role="menuitem"
            className="w-full px-3 py-1 text-left hover:bg-sel"
            onClick={item.onSelect}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
