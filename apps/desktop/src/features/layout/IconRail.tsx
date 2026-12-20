import type { ReactNode } from 'react';
import { es } from '../../i18n/es';

const BUTTON_CLASS =
  'flex h-[30px] w-[30px] items-center justify-center rounded-md text-fg-muted hover:text-fg';

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

interface IconRailProps {
  onEnvironments: () => void;
  onVariables: () => void;
}

/** The 40 px strip left of the sidebar: where the collection's panels open (SPEC §3.1). */
export function IconRail({ onEnvironments, onVariables }: IconRailProps) {
  return (
    <nav
      aria-label={es.rail.label}
      className="flex w-10 shrink-0 flex-col items-center gap-1 border-r border-border bg-bar pt-2"
    >
      <span
        role="img"
        aria-label={es.sidebar.endpoints}
        title={es.sidebar.endpoints}
        className={`${BUTTON_CLASS} bg-sel text-fg`}
      >
        <Icon>
          <path d="M2 4h12M2 8h8M2 12h10" />
        </Icon>
      </span>
      <button
        type="button"
        aria-label={es.sidebar.environments}
        title={es.sidebar.environments}
        className={BUTTON_CLASS}
        onClick={onEnvironments}
      >
        <Icon>
          <circle cx="8" cy="8" r="6" />
          <path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" />
        </Icon>
      </button>
      <button
        type="button"
        aria-label={es.sidebar.variables}
        title={es.sidebar.variables}
        className={`${BUTTON_CLASS} font-mono text-[11px]`}
        onClick={onVariables}
      >
        {'{x}'}
      </button>
      <button
        type="button"
        disabled
        aria-label={es.rail.share}
        title={es.common.comingSoon}
        className={`${BUTTON_CLASS} opacity-50`}
      >
        <Icon>
          <circle cx="4" cy="8" r="2" />
          <circle cx="12" cy="4" r="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 7l4-2M6 9l4 2" />
        </Icon>
      </button>
    </nav>
  );
}
