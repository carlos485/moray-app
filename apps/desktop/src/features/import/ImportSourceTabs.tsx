import { es } from '../../i18n/es';
import { IMPORT_SOURCES, type ImportSource } from './parse-source';

interface ImportSourceTabsProps {
  value: ImportSource;
  onChange: (source: ImportSource) => void;
}

export function ImportSourceTabs({ value, onChange }: ImportSourceTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={es.importer.tabsLabel}
      className="flex gap-0.5 border-b border-border"
    >
      {IMPORT_SOURCES.map((source) => (
        <button
          key={source}
          type="button"
          role="tab"
          aria-selected={source === value}
          className={`-mb-px border-b-2 px-3 py-1.5 ${
            source === value
              ? 'border-accent text-fg'
              : 'border-transparent text-fg-muted hover:text-fg'
          }`}
          onClick={() => onChange(source)}
        >
          {es.importer.tabs[source]}
        </button>
      ))}
    </div>
  );
}
