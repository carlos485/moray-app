import { useEffect } from 'react';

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
  useEffect(() => {
    window.addEventListener('click', onClose);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('click', onClose);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  return (
    <ul
      role="menu"
      style={{ left: x, top: y }}
      className="fixed z-50 min-w-40 rounded border border-border bg-bar py-1 text-sm shadow-lg"
    >
      {items.map((item) => (
        <li key={item.label} role="none">
          <button
            type="button"
            role="menuitem"
            className="w-full px-3 py-1 text-left hover:bg-accent hover:text-on-accent"
            onClick={item.onSelect}
          >
            {item.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
