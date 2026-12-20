import { tabIndicators } from '../../core/editor/endpoint-edit';
import type { Endpoint } from '../../core/model';
import { es } from '../../i18n/es';

export type EditorTab = 'params' | 'headers' | 'body' | 'auth' | 'preScript' | 'postScript';

const TABS: EditorTab[] = ['params', 'headers', 'body', 'auth', 'preScript', 'postScript'];

type ScriptedEndpoint = Endpoint & { preScript: string; postScript: string };

function indicatorFor(tab: EditorTab, endpoint: ScriptedEndpoint): string | null {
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
    case 'preScript':
      return endpoint.preScript.trim() !== '' ? '●' : null;
    case 'postScript':
      return endpoint.postScript.trim() !== '' ? '●' : null;
  }
}

interface EditorTabsProps {
  endpoint: ScriptedEndpoint;
  /** Type of the auth this endpoint inherits, shown next to the tab name. */
  inheritedAuth?: string | null;
  active: EditorTab;
  onSelect: (tab: EditorTab) => void;
}

export function EditorTabs({ endpoint, active, onSelect, inheritedAuth = null }: EditorTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={es.editor.tabsLabel}
      className="flex gap-1 border-b border-border"
    >
      {TABS.map((id) => {
        const indicator = indicatorFor(id, endpoint);
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`editor-tab-${id}`}
            aria-selected={active === id}
            aria-controls="editor-tabpanel"
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm ${
              active === id
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-muted hover:text-fg'
            }`}
            onClick={() => onSelect(id)}
          >
            {es.editor.tabs[id]}
            {id === 'auth' && inheritedAuth && (
              <span aria-hidden="true" className="ml-1 text-[11px]">
                {es.editor.inheritedAuth(inheritedAuth)}
              </span>
            )}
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
