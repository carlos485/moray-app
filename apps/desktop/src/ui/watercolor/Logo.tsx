import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from './constants';

interface LogoProps {
  size?: number;
  /** Spoken name; the logo is decorative when omitted. */
  label?: string;
}

/** Option 1 of the logo study, «Anillos»: the terraces seen from above. */
export function Logo({ size = 22, label }: LogoProps) {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g filter={`url(#${WATERCOLOR_FILTERS.logoRings})`} fill="none">
        <circle cx="50" cy="50" r="40" stroke={palette.siena} strokeWidth="11" opacity="0.75" />
        <circle cx="51" cy="49" r="26" stroke={palette.ocre} strokeWidth="10" opacity="0.8" />
        <circle cx="49.5" cy="50.5" r="13" stroke={palette.salvia} strokeWidth="9" opacity="0.85" />
        <circle cx="50" cy="50" r="5" fill={palette.ultramar} opacity="0.95" />
      </g>
      <g
        filter={`url(#${WATERCOLOR_FILTERS.logoEdge})`}
        fill="none"
        stroke={palette.edge}
        strokeWidth="0.8"
        opacity="0.45"
      >
        <circle cx="50" cy="50" r="45.5" />
        <circle cx="51" cy="49" r="31" />
      </g>
    </svg>
  );
}
