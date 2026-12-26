import { useState } from 'react';
import { joinNames } from '../../core/format/list';
import { collectionOverrides } from '../../core/variables/shadowing';
import type { CollectionRecord, EnvironmentRecord, VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { RichText } from '../../ui/RichText';
import { VariableDialog } from '../variables/VariableDialog';
import { VariableTable } from '../variables/VariableTable';

type Pending =
  { kind: 'edit'; variable?: VariableRecord } | { kind: 'delete'; variable: VariableRecord };

interface EnvironmentVariablesProps {
  collection: CollectionRecord;
  content: CollectionContent;
  environment: EnvironmentRecord;
}

/** The variables of one environment. Unlike the fields above, each change is saved at once. */
export function EnvironmentVariables({
  collection,
  content,
  environment,
}: EnvironmentVariablesProps) {
  const { data } = useStores();
  const [pending, setPending] = useState<Pending | null>(null);
  const copy = es.environments;

  const variables = content.variables.filter(
    (variable) => variable.environmentId === environment.id,
  );
  const overrides = collectionOverrides(
    variables,
    content.variables.filter((variable) => variable.environmentId === null),
  );

  const deleteVariable = async (variable: VariableRecord) => {
    await data.getState().deleteVariable(variable);
    setPending(null);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-fg-muted">{copy.variables}</h3>
        <Button type="button" onClick={() => setPending({ kind: 'edit' })}>
          {copy.addVariable}
        </Button>
      </div>
      {variables.length === 0 ? (
        <p className="text-xs text-fg-muted">{copy.noVariables}</p>
      ) : (
        <VariableTable
          variables={variables}
          location={`${collection.name} / ${environment.name}`}
          noteFor={() => null}
          onToggleEnabled={(target) =>
            void data.getState().saveVariable({ ...target, enabled: !target.enabled })
          }
          onEdit={(variable) => setPending({ kind: 'edit', variable })}
          onDelete={(variable) => setPending({ kind: 'delete', variable })}
        />
      )}
      {overrides.length > 0 && (
        <p role="status" className="rounded-md border border-warn bg-warn/10 px-2.5 py-1.75">
          <RichText
            text={copy.overrides(joinNames(overrides), overrides.length, environment.name)}
          />
        </p>
      )}
      {pending?.kind === 'edit' && (
        <VariableDialog
          key={pending.variable?.id ?? 'new'}
          collection={collection}
          content={content}
          environmentId={environment.id}
          existing={pending.variable}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title={es.variables.deleteTitle}
          message={es.variables.deleteMessage(pending.variable.key)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteVariable(pending.variable)}
          onClose={() => setPending(null)}
        />
      )}
    </>
  );
}
