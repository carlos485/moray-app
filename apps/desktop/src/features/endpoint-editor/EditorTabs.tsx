import { tabIndicators } from '../../core/editor/endpoint-edit';
import type { Endpoint } from '../../core/model';
import { es } from '../../i18n/es';

export type EditorTab = 'params' | 'headers' | 'body' | 'auth' | 'preScript' | 'postScript';

interface TabDefinition {
  id: EditorTab;
  disabled: boolean;
}

const TABS: TabDefinition[] = [
  { id: 'params', disabled: false },
  { id: 'headers', disabled: false },
  { id: 'body', disabled: false },
  { id: 'auth', disabled: false },
  { id: 'preScript', disabled: true },
  { id: 'postScript', disabled: true },
];

function indicatorFor(tab: EditorTab, endpoint: Endpoint): string | null {
  const indicators = tabIndicators(endpoint);
  switch (tab) {
    case 'params':
      return indicators.params > 0 ? String(indicators.params) : null;
    case 'headers':
      return indicators.headers > 0 ? String(indicators.headers) : null;
    case 'body':
      return indicators.body ? '●' : null;
    case 'auth':
      return indicators.auth ? '●' : null;
    default:
      return null;
  }
}

interface EditorTabsProps {
  endpoint: Endpoint;
  active: EditorTab;
  onSelect: (tab: EditorTab) => void;
}

export function EditorTabs({ endpoint, active, onSelect }: EditorTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={es.editor.tabsLabel}
      className="flex gap-1 border-b border-border"
    >
      {TABS.map(({ id, disabled }) => {
        const indicator = indicatorFor(id, endpoint);
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`editor-tab-${id}`}
            aria-selected={active === id}
            aria-controls="editor-tabpanel"
            disabled={disabled}
            title={disabled ? es.editor.scriptsPending : undefined}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm disabled:opacity-50 ${
              active === id
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-muted hover:text-fg'
            }`}
            onClick={() => onSelect(id)}
          >
            {es.editor.tabs[id]}
            {indicator && (
              <span aria-label={es.editor.hasContent} className="ml-1 text-xs text-accent">
                {indicator}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
