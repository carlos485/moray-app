import { CollectionColor } from '../core/collections/collection-color';
import { WATERCOLOR_PALETTE } from './watercolor/constants';

/** The watercolor pigment behind each collection color: the same in both themes, as a dot. */
export const COLLECTION_COLOR_HEX: Record<CollectionColor, string> = {
  [CollectionColor.Siena]: WATERCOLOR_PALETTE.siena,
  [CollectionColor.Ocre]: WATERCOLOR_PALETTE.ocre,
  [CollectionColor.Salvia]: WATERCOLOR_PALETTE.salvia,
  [CollectionColor.Ultramar]: WATERCOLOR_PALETTE.ultramar,
};
