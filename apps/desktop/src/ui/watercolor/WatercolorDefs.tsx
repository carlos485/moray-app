import { WATERCOLOR_FILTERS } from './constants';

/**
 * The SVG filters watercolor pieces refer to (SPEC: `feTurbulence` + `feDisplacementMap`, no
 * images). Mounted once for the whole window; it draws nothing by itself.
 */
export function WatercolorDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <filter id={WATERCOLOR_FILTERS.wash} x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="5" />
        <feDisplacementMap in="SourceGraphic" scale="12" />
        <feGaussianBlur stdDeviation="1.4" />
      </filter>
      <filter id={WATERCOLOR_FILTERS.wideWash} x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="46" />
        <feGaussianBlur stdDeviation="3" />
      </filter>
      <filter id={WATERCOLOR_FILTERS.wideEdge} x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="11" />
        <feDisplacementMap in="SourceGraphic" scale="18" />
      </filter>
      <filter id={WATERCOLOR_FILTERS.logoRings} x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="5" />
        <feGaussianBlur stdDeviation="0.5" />
      </filter>
      <filter id={WATERCOLOR_FILTERS.logoEdge} x="-25%" y="-25%" width="150%" height="150%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="9" />
        <feDisplacementMap in="SourceGraphic" scale="3" />
      </filter>
    </svg>
  );
}
