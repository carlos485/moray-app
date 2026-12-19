import type { CustomTarget } from '../../core/variables/types';
import { es } from '../../i18n/es';
import {
  ALL_COLLECTIONS,
  hasTarget,
  isTargetActive,
  targetLabel,
  toggleTarget,
  type TargetCollection,
} from './targets';

interface TargetOptionProps {
  label: string;
  caption?: string;
  checked: boolean;
  inactive?: boolean;
  onToggle: () => void;
}

function TargetOption({
  label,
  caption = label,
  checked,
  inactive = false,
  onToggle,
}: TargetOptionProps) {
  return (
    <label
      className={`flex items-center gap-2 ${inactive ? 'opacity-50' : ''}`}
      title={inactive ? es.customVariables.inactiveHint : undefined}
    >
      <input type="checkbox" aria-label={label} checked={checked} onChange={onToggle} />
      {caption}
      {inactive && <span className="text-xs">({es.customVariables.inactive})</span>}
    </label>
  );
}

interface TargetPickerProps {
  targets: CustomTarget[];
  collections: TargetCollection[];
  onChange: (targets: CustomTarget[]) => void;
}

export function TargetPicker({ targets, collections, onChange }: TargetPickerProps) {
  const toggle = (target: CustomTarget) => onChange(toggleTarget(targets, target));
  const inactiveTargets = targets.filter((target) => !isTargetActive(target, collections));

  return (
    <fieldset className="flex flex-col gap-1 rounded border border-border p-2">
      <legend className="px-1">{es.customVariables.targets}</legend>
      <TargetOption
        label={es.customVariables.targetAll}
        checked={hasTarget(targets, ALL_COLLECTIONS)}
        onToggle={() => toggle(ALL_COLLECTIONS)}
      />
      {collections.map((collection) => {
        const collectionTarget: CustomTarget = { kind: 'collection', collectionId: collection.id };
        return (
          <div key={collection.id} className="flex flex-col gap-1">
            <TargetOption
              label={targetLabel(collectionTarget, collections)}
              checked={hasTarget(targets, collectionTarget)}
              onToggle={() => toggle(collectionTarget)}
            />
            {collection.environments.map((environment) => {
              const environmentTarget: CustomTarget = {
                kind: 'environment',
                collectionId: collection.id,
                environmentId: environment.id,
              };
              return (
                <div key={environment.id} className="pl-6">
                  <TargetOption
                    label={targetLabel(environmentTarget, collections)}
                    caption={environment.name}
                    checked={hasTarget(targets, environmentTarget)}
                    onToggle={() => toggle(environmentTarget)}
                  />
                </div>
              );
            })}
          </div>
        );
      })}
      {inactiveTargets.map((target) => (
        <TargetOption
          key={targetLabel(target, collections) + JSON.stringify(target)}
          label={targetLabel(target, collections)}
          checked
          inactive
          onToggle={() => toggle(target)}
        />
      ))}
    </fieldset>
  );
}
