import { editParams } from '../../core/editor/endpoint-edit';
import type { VariableContext } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { KeyValueTable } from '../../ui/KeyValueTable';
import { PathParamsTable } from './PathParamsTable';
import type { EndpointTabProps } from './tab-props';

export function ParamsTab(props: EndpointTabProps & { variables: VariableContext }) {
  const { endpoint, onChange, variableInfo } = props;
  return (
    <div className="flex flex-col gap-4.5">
      <PathParamsTable {...props} />
      <section aria-label={es.editor.params.query} className="flex flex-col gap-1.5">
        <h3 className="font-semibold">{es.editor.params.query}</h3>
        <KeyValueTable
          withDescription
          rows={endpoint.params}
          variableInfo={variableInfo}
          onChange={(params) => onChange(editParams(endpoint, params))}
        />
      </section>
    </div>
  );
}
