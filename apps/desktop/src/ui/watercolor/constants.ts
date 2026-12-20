/** Ids of the filters below, for the `filter="url(#…)"` of every watercolor piece. */
export const WATERCOLOR_FILTERS = {
  /** Soft, wobbly wash: tab brush stroke, sidebar stain and the lock illustration. */
  wash: 'moray-wash',
  /** Large wash of the sign-in illustration. */
  wideWash: 'moray-wash-wide',
  wideEdge: 'moray-edge-wide',
  /** The logo's rings and their wet edge. */
  logoRings: 'moray-logo-rings',
  logoEdge: 'moray-logo-edge',
} as const;

/** Palette of the watercolor details (SPEC: siena, ocre, salvia, ultramar). */
export const WATERCOLOR_PALETTE = {
  siena: '#C27C4E',
  ocre: '#D9A441',
  salvia: '#7FA38A',
  ultramar: '#3F63B8',
  edge: '#7A4E2E',
} as const;
