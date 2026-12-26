import type { CollectionColor } from '../../core/collections/collection-color';
import { COLLECTION_COLOR_HEX } from '../../ui/collection-colors';

/** The environment's pigment as a dot; `null` is the dashed ring of «no environment». */
export function EnvironmentDot({
  color,
  sizePx,
}: {
  color: CollectionColor | null;
  sizePx: number;
}) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: sizePx,
        height: sizePx,
        ...(color ? { background: COLLECTION_COLOR_HEX[color] } : {}),
      }}
      className={`shrink-0 rounded-full ${color ? '' : 'border-[1.5px] border-dashed border-fg-muted'}`}
    />
  );
}
