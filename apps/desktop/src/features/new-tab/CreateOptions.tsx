import type { ReactNode } from 'react';
import { es } from '../../i18n/es';
import { NewTabWash } from '../../ui/watercolor/Details';
import type { NewTabMode } from './use-new-tab';

type CreateMode = Exclude<NewTabMode, 'list'>;

const ICONS: Record<CreateMode, ReactNode> = {
  create: <path d="M8 3v10M3 8h10" />,
  import: <path d="M8 2v8M5 7l3 3 3-3M3 12v2h10v-2" />,
  example: (
    <>
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="3" />
    </>
  ),
};

const MODES: readonly CreateMode[] = ['create', 'import', 'example'];

/** The three ways to start a collection, beside the list of existing ones. */
export function CreateOptions({ onChoose }: { onChoose: (mode: CreateMode) => void }) {
  const copy = es.newTab;
  return (
    <aside aria-label={copy.createLabel} className="flex flex-col gap-2">
      <h2 className="px-0.5 pt-2 pb-0.5 text-[11px] font-semibold tracking-wider text-fg-muted uppercase">
        {copy.orCreate}
      </h2>
      {MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          className="flex w-full items-start gap-3 rounded-lg border border-border bg-field p-3 text-left hover:border-accent"
          onClick={() => onChoose(mode)}
        >
          <span className="flex size-7.5 shrink-0 items-center justify-center rounded-md bg-chip">
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              {ICONS[mode]}
            </svg>
          </span>
          <span className="flex flex-col gap-0.75">
            <span className="font-semibold">{copy.options[mode].title}</span>
            <span className="text-xs text-fg-muted">{copy.options[mode].body}</span>
          </span>
        </button>
      ))}
      <NewTabWash />
    </aside>
  );
}
