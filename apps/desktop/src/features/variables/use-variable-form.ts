import { useEffect, useState } from 'react';
import { VariableKind } from '../../core/variables/kind';
import type { CustomTarget, VariableContext } from '../../core/variables/types';
import type { CollectionRecord, EndpointRecord, VariableRecord } from '../../data/local/records';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores } from '../../state/stores-context';
import { checkCustomVariable } from '../custom-variables/custom-variable-validation';
import { targetLabel } from '../custom-variables/targets';
import { useTargetData } from '../custom-variables/use-target-data';
import { useVariableValue } from '../vault/use-variable-value';
import { describeVaultError } from '../vault/vault-error-message';
import { buildCollectionScope, checkVariable, describeWarning } from './variable-validation';

export type VariableLevel = 'collection' | 'environment' | 'personal';

export interface VariableFormOptions {
  collection: CollectionRecord;
  content: CollectionContent;
  /** Where a new variable is created at first: `null` for the collection. */
  environmentId: string | null;
  existing?: VariableRecord;
  /** Set when the variable is created from an endpoint that already refers to it. */
  origin?: { name: string; endpoint: EndpointRecord; variables: VariableContext };
}

interface Check {
  /** Blocks saving. */
  problem: string | null;
  /** Informs about shadowing; never blocks. */
  notes: string[];
}

export function useVariableForm({
  collection,
  content,
  environmentId,
  existing,
  origin,
}: VariableFormOptions) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const targetData = useTargetData();
  const [id] = useState(() => existing?.id ?? newId());
  const [key, setKey] = useState(existing?.key ?? origin?.name ?? '');
  const [level, setLevel] = useState<VariableLevel>(
    environmentId === null ? 'collection' : 'environment',
  );
  const [chosenEnvironment, setChosenEnvironment] = useState(
    environmentId ?? content.environments[0]?.id ?? null,
  );
  const [targets, setTargets] = useState<CustomTarget[]>([
    { kind: 'collection', collectionId: collection.id },
  ]);
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [alsoElsewhere, setAlsoElsewhere] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);

  const savedEnvironmentId = level === 'environment' ? chosenEnvironment : null;
  const environmentName = content.environments.find(
    (candidate) => candidate.id === savedEnvironmentId,
  )?.name;
  const valueEditor = useVariableValue(id, existing, {
    name: existing?.key ?? '',
    location: environmentName ? `${collection.name} / ${environmentName}` : collection.name,
  });

  useEffect(() => {
    void data.getState().loadAllContents();
  }, [data]);

  const trimmedKey = key.trim();
  /** Environments that would still lack the variable after creating it in the chosen one. */
  const otherEnvironments =
    origin && level === 'environment'
      ? content.environments.filter(
          (environment) =>
            environment.id !== chosenEnvironment &&
            !content.variables.some(
              (variable) =>
                variable.environmentId === environment.id && variable.key === trimmedKey,
            ),
        )
      : [];

  const checkPersonal = (): Check => {
    const { nameError, conflictTarget, affected } = checkCustomVariable({
      id,
      key: trimmedKey,
      targets,
      existing: customVariables,
      scopes: targetData.scopes,
    });
    if (nameError === 'invalid') return { problem: es.variables.nameInvalid, notes: [] };
    if (nameError === 'no-targets') return { problem: es.customVariables.noTargets, notes: [] };
    if (conflictTarget) {
      const label = targetLabel(conflictTarget, targetData.targetCollections);
      return { problem: es.customVariables.conflict(trimmedKey, label), notes: [] };
    }
    const notes =
      affected.length > 0
        ? [describeWarning({ kind: 'overrides-existing', affected }, trimmedKey)]
        : [];
    return { problem: null, notes };
  };

  const checkScoped = (): Check => {
    const { nameError, warnings } = checkVariable({
      id,
      key: trimmedKey,
      environmentId: savedEnvironmentId,
      scope: buildCollectionScope(collection, content),
      customVariables,
    });
    if (nameError === 'invalid') return { problem: es.variables.nameInvalid, notes: [] };
    if (nameError === 'duplicate') return { problem: es.variables.nameDuplicate, notes: [] };
    return { problem: null, notes: warnings.map((item) => describeWarning(item, trimmedKey)) };
  };

  const unnamed: Check = { problem: null, notes: [] };
  const check =
    trimmedKey === '' ? unnamed : level === 'personal' ? checkPersonal() : checkScoped();
  const canSave = trimmedKey !== '' && check.problem === null;

  const setKind = async (kind: VariableKind) => {
    if (kind === VariableKind.Protected) return valueEditor.changeProtected(true);
    if (valueEditor.isProtected && !(await valueEditor.changeProtected(false))) return;
    valueEditor.setIsSecret(kind === VariableKind.Secret);
  };

  const kind = valueEditor.isProtected
    ? VariableKind.Protected
    : valueEditor.isSecret
      ? VariableKind.Secret
      : VariableKind.Normal;

  const save = async (): Promise<boolean> => {
    if (!canSave) return false;
    try {
      const stored = await valueEditor.build();
      const variable = { id, key: trimmedKey, ...stored, enabled };
      if (level === 'personal') {
        await data.getState().saveCustomVariable({ ...variable, targets });
      } else {
        await data.getState().saveVariable({
          ...variable,
          collectionId: collection.id,
          environmentId: savedEnvironmentId,
        });
        for (const environment of alsoElsewhere ? otherEnvironments : []) {
          await data.getState().saveVariable({
            ...variable,
            id: newId(),
            value: '',
            sealed: null,
            collectionId: collection.id,
            environmentId: environment.id,
          });
        }
      }
      return true;
    } catch (error) {
      setSaveError(describeVaultError(error));
      return false;
    }
  };

  return {
    key,
    setKey,
    level,
    setLevel,
    chosenEnvironment,
    setChosenEnvironment,
    targets,
    setTargets,
    targetCollections: targetData.targetCollections,
    enabled,
    setEnabled,
    valueEditor,
    kind,
    setKind,
    ...check,
    canSave,
    otherEnvironments,
    alsoElsewhere,
    setAlsoElsewhere,
    saveError,
    save,
  };
}
