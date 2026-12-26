import type { ReactNode } from 'react';
import { tabIndicators } from '../../core/editor/endpoint-edit';
import type { Endpoint } from '../../core/model';
import { es } from '../../i18n/es';

export type EditorTab = 'params' | 'headers' | 'body' | 'auth' | 'preScript' | 'postScript';

const TABS: EditorTab[] = ['params', 'headers', 'body', 'auth', 'preScript', 'postScript'];

const DOT = '•';

type ScriptedEndpoint = Endpoint & { preScript: string; postScript: string };

function indicatorFor(tab: EditorTab, endpoint: ScriptedEndpoint): string | null {
  const indicators = tabIndicators(endpoint);
  switch (tab) {
    case 'params':
      return indicators.params > 0 ? String(indicators.params) : null;
    case 'headers':
      return indicators.headers > 0 ? String(indicators.headers) : null;
    case 'body':
      return indicators.body ? DOT : null;
    case 'auth':
      return indicators.auth ? DOT : null;
    case 'preScript':
      return endpoint.preScript.trim() !== '' ? DOT : null;
    case 'postScript':
      return endpoint.postScript.trim() !== '' ? DOT : null;
  }
}

interface EditorTabsProps {
  endpoint: ScriptedEndpoint;
  /** Type of the auth this endpoint inherits, shown next to the tab name. */
  inheritedAuth?: string | null;
  active: EditorTab;
  /** Controls at the end of the row, e.g. the body format. */
  trailing?: ReactNode;
  onSelect: (tab: EditorTab) => void;
}

export function EditorTabs({
  endpoint,
  active,
  trailing,
  onSelect,
  inheritedAuth = null,
}: EditorTabsProps) {
  return (
    <div
      role="tablist"
      aria-label={es.editor.tabsLabel}
      className="flex gap-0.5 border-b border-border"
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
            className={`-mb-px border-b-2 px-2.5 py-1.5 text-sm ${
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
      <span className="flex-1" />
      {trailing}
    </div>
  );
}
