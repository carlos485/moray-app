/** The watercolor palette a collection can be tagged with. Values are stored as-is on the server. */
export enum CollectionColor {
  Siena = 'siena',
  Ocre = 'ocre',
  Salvia = 'salvia',
  Ultramar = 'ultramar',
}

export const COLLECTION_COLORS: readonly CollectionColor[] = Object.values(CollectionColor);

export const DEFAULT_COLLECTION_COLOR = CollectionColor.Siena;

/** Environments share the palette; ocre is the first swatch the design offers. */
export const DEFAULT_ENVIRONMENT_COLOR = CollectionColor.Ocre;

/** Falls back to the default for anything unknown, e.g. a color added by a newer version. */
export function parseCollectionColor(value: string): CollectionColor {
  return COLLECTION_COLORS.find((color) => color === value) ?? DEFAULT_COLLECTION_COLOR;
}
