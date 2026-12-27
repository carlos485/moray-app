import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from './constants';

/** The stroke that runs along the bottom of the URL while its request is in flight. */
export function SweepStroke() {
  return (
    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden">
      <svg
        height="6"
        viewBox="0 0 120 6"
        preserveAspectRatio="none"
        className="animate-sweep absolute -top-px w-2/5 motion-reduce:w-full motion-reduce:animate-none"
      >
        <path
          d="M2 3.5 C30 1.5, 70 5, 118 2.5"
          stroke="var(--accent)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          filter={`url(#${WATERCOLOR_FILTERS.wash})`}
        />
      </svg>
    </span>
  );
}

/** The brush stroke under the active collection tab; sized by its container. */
export function BrushStroke() {
  return (
    <svg
      width="100%"
      height="6"
      viewBox="0 0 120 6"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-0"
    >
      <path
        d="M2 3.5 C30 1.5, 70 5, 118 2.5"
        stroke="var(--accent)"
        strokeWidth="3.2"
        fill="none"
        strokeLinecap="round"
        filter={`url(#${WATERCOLOR_FILTERS.wash})`}
        opacity="0.9"
      />
    </svg>
  );
}

const WASH_OPACITY = { opacity: 'var(--wash-opacity)' };

/** The faint stain at the foot of the sidebar. */
export function SidebarWash() {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg
      width="272"
      height="150"
      viewBox="0 0 272 150"
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-0"
    >
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`}>
        <ellipse cx="210" cy="150" rx="120" ry="58" fill={palette.siena} style={WASH_OPACITY} />
        <ellipse cx="210" cy="150" rx="84" ry="38" fill={palette.ocre} style={WASH_OPACITY} />
        <ellipse cx="210" cy="150" rx="50" ry="20" fill={palette.salvia} style={WASH_OPACITY} />
      </g>
    </svg>
  );
}

/** The stain above the text of a scope that has no variables yet. */
export function EmptyScopeWash() {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg width="160" height="96" viewBox="0 0 160 96" aria-hidden="true" className="shrink-0">
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`}>
        <ellipse cx="80" cy="48" rx="70" ry="38" fill={palette.siena} style={WASH_OPACITY} />
        <ellipse cx="80" cy="50" rx="48" ry="25" fill={palette.ocre} style={WASH_OPACITY} />
        <ellipse cx="80" cy="52" rx="26" ry="12" fill={palette.salvia} style={WASH_OPACITY} />
      </g>
    </svg>
  );
}

/** The stain under the creation options of a new tab. */
export function NewTabWash() {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg
      width="220"
      height="120"
      viewBox="0 0 220 120"
      aria-hidden="true"
      className="mt-2 self-end"
    >
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`} opacity="0.5">
        <ellipse cx="130" cy="64" rx="80" ry="42" fill={palette.siena} opacity="0.35" />
        <ellipse cx="128" cy="62" rx="52" ry="28" fill={palette.ocre} opacity="0.45" />
        <ellipse cx="126" cy="61" rx="26" ry="14" fill={palette.salvia} opacity="0.6" />
      </g>
    </svg>
  );
}

/** The lock of the vault dialogs over a blue and ochre wash. */
export function LockIllustration({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`}>
        <circle cx="32" cy="32" r="28" fill={WATERCOLOR_PALETTE.ultramar} opacity="0.35" />
        <circle cx="36" cy="28" r="18" fill={WATERCOLOR_PALETTE.ocre} opacity="0.3" />
      </g>
      <g fill="none" stroke="var(--fg)" strokeWidth="2.4" strokeLinecap="round">
        <rect x="20" y="29" width="24" height="18" rx="3" />
        <path d="M25 29v-5a7 7 0 0 1 14 0v5" />
      </g>
      <circle cx="32" cy="38" r="2.2" fill="var(--fg)" />
    </svg>
  );
}

/** The large illustration of the sign-in screen: terraces as concentric washes. */
export function SignInIllustration() {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg
      viewBox="0 0 640 760"
      preserveAspectRatio="xMaxYMin slice"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    >
      <g filter={`url(#${WATERCOLOR_FILTERS.wideWash})`}>
        <ellipse cx="400" cy="290" rx="290" ry="215" fill={palette.siena} opacity="0.32" />
        <ellipse cx="400" cy="298" rx="222" ry="163" fill={palette.ocre} opacity="0.34" />
        <ellipse cx="400" cy="306" rx="160" ry="116" fill={palette.salvia} opacity="0.38" />
        <ellipse cx="400" cy="312" rx="104" ry="74" fill="#5E8C9C" opacity="0.36" />
        <ellipse cx="400" cy="317" rx="52" ry="36" fill={palette.ultramar} opacity="0.4" />
        <ellipse cx="90" cy="640" rx="160" ry="60" fill={palette.ocre} opacity="0.12" />
      </g>
      <g
        filter={`url(#${WATERCOLOR_FILTERS.wideEdge})`}
        fill="none"
        stroke={palette.edge}
        strokeWidth="1.4"
        opacity="0.28"
      >
        <ellipse cx="400" cy="290" rx="290" ry="215" />
        <ellipse cx="400" cy="298" rx="222" ry="163" />
        <ellipse cx="400" cy="306" rx="160" ry="116" />
        <ellipse cx="400" cy="312" rx="104" ry="74" />
      </g>
    </svg>
  );
}
