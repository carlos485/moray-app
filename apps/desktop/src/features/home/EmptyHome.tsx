import { es } from '../../i18n/es';
import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from '../../ui/watercolor/constants';

interface EmptyHomeProps {
  onCreate: () => void;
  onImport: () => void;
  onExample: () => void;
}

const CARD_CLASS = 'card-hover flex flex-col gap-1.5 rounded-[10px] border bg-card p-4 text-left';

function StartCard({
  icon,
  title,
  body,
  primary = false,
  onSelect,
}: {
  icon: string;
  title: string;
  body: string;
  primary?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`${CARD_CLASS} ${primary ? 'border-accent' : 'border-border'}`}
      onClick={onSelect}
    >
      <span aria-hidden="true" className={`text-xl ${primary ? 'text-accent' : 'text-fg-muted'}`}>
        {icon}
      </span>
      <span className="text-sm font-semibold">{title}</span>
      <span className="leading-[18px] text-fg-muted">{body}</span>
    </button>
  );
}

function TerracesWash() {
  const palette = WATERCOLOR_PALETTE;
  const wash = { opacity: 'var(--wash-opacity)' };
  return (
    <svg width="260" height="160" viewBox="0 0 260 160" aria-hidden="true">
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`} style={wash}>
        <ellipse cx="130" cy="82" rx="118" ry="66" fill={palette.siena} />
        <ellipse cx="130" cy="85" rx="86" ry="46" fill={palette.ocre} />
        <ellipse cx="130" cy="88" rx="56" ry="28" fill={palette.salvia} />
        <ellipse cx="130" cy="90" rx="26" ry="12" fill={palette.ultramar} />
      </g>
    </svg>
  );
}

/** What a person with no collections sees: three ways to start (design §3, «Desde cero»). */
export function EmptyHome({ onCreate, onImport, onExample }: EmptyHomeProps) {
  const copy = es.home.empty;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
      <TerracesWash />
      <div className="max-w-130">
        <h1 className="mb-1.5 text-2xl font-semibold">{copy.title}</h1>
        <p className="text-sm leading-[21px] text-fg-muted">{copy.body}</p>
      </div>
      <div className="grid w-full max-w-205 grid-cols-3 gap-3.5">
        <StartCard icon="+" primary {...copy.create} onSelect={onCreate} />
        <StartCard icon="↓" {...copy.import} onSelect={onImport} />
        <StartCard icon="◎" {...copy.example} onSelect={onExample} />
      </div>
      <p className="text-xs text-fg-muted">{copy.sharedNote}</p>
    </div>
  );
}
