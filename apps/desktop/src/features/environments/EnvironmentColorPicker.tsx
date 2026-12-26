import { CollectionColor } from '../../core/collections/collection-color';
import { es } from '../../i18n/es';
import { COLLECTION_COLOR_HEX } from '../../ui/collection-colors';

/** The order the design lists the swatches in. */
const SWATCHES: readonly CollectionColor[] = [
  CollectionColor.Ocre,
  CollectionColor.Salvia,
  CollectionColor.Siena,
  CollectionColor.Ultramar,
];

interface EnvironmentColorPickerProps {
  value: CollectionColor;
  onChange: (color: CollectionColor) => void;
}

export function EnvironmentColorPicker({ value, onChange }: EnvironmentColorPickerProps) {
  return (
    <div className="flex flex-col gap-[7px] text-fg-muted">
      {es.environments.form.color}
      <div role="radiogroup" aria-label={es.environments.form.color} className="flex gap-2 pb-1.5">
        {SWATCHES.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={value === color}
            aria-label={es.environments.form.colors[color]}
            title={es.environments.form.colors[color]}
            style={{ background: COLLECTION_COLOR_HEX[color] }}
            className={`size-5 rounded-full border-2 ${value === color ? 'border-fg' : 'border-transparent'}`}
            onClick={() => onChange(color)}
          />
        ))}
      </div>
    </div>
  );
}
