import type { PathParam } from '../../core/model';
import { pathParamRows, setPathParam } from '../../core/url/path-params';
import { maskedPreview } from '../../core/variables/missing';
import type { VariableContext } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import type { EndpointTabProps } from './tab-props';

const CELL_CLASS = 'border-t border-border px-2.5 py-1.5 align-top';
const HEADER_CLASS = 'px-2.5 py-1 text-left font-medium';

type RowProps = Pick<EndpointTabProps, 'variableInfo'> & {
  param: PathParam;
  variables: VariableContext;
  onChange: (patch: Partial<PathParam>) => void;
};

function PathParamRow({ param, variables, variableInfo, onChange }: RowProps) {
  const copy = es.editor.params;
  const isBlank = param.value.trim() === '';
  const preview = maskedPreview(param.value, variables);

  return (
    <tr>
      <td className={CELL_CLASS}>
        <span className="rounded border border-pv-line bg-pv-bg px-1 font-mono text-pv">
          :{param.name}
        </span>
      </td>
      <td className={CELL_CLASS}>
        <CodeInput
          className={isBlank ? 'border-method-delete!' : ''}
          ariaLabel={copy.valueOf(param.name)}
          placeholder={copy.valueRequired}
          value={param.value}
          variableInfo={variableInfo}
          onChange={(value) => onChange({ value })}
        />
        {preview !== null && <p className="font-mono text-[11px] text-fg-muted">= {preview}</p>}
        {isBlank && <p className="text-[11.5px] text-method-delete">{copy.missingValue}</p>}
      </td>
      <td className={CELL_CLASS}>
        <input
          aria-label={copy.descriptionOf(param.name)}
          placeholder={copy.description}
          value={param.description ?? ''}
          className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-fg-muted hover:border-border focus:border-accent focus:outline-none"
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </td>
    </tr>
  );
}

/** One row per `:name` of the URL; the values belong to this endpoint only (SPEC §6.3). */
export function PathParamsTable({
  endpoint,
  onChange,
  variableInfo,
  variables,
}: EndpointTabProps & { variables: VariableContext }) {
  const copy = es.editor.params;
  const rows = pathParamRows(endpoint.url, endpoint.pathParams);

  if (rows.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border-strong px-2.5 py-2 text-xs text-fg-muted">
        {copy.noPathParams}
      </p>
    );
  }
  return (
    <section aria-label={copy.path} className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <h3 className="font-semibold">{copy.path}</h3>
        <span className="text-xs text-fg-muted">{copy.pathSummary(rows.length)}</span>
      </div>
      <table className="w-full table-fixed border-collapse border border-border text-[12.5px]">
        <thead className="bg-sidebar text-[11.5px] text-fg-muted">
          <tr>
            <th className={`${HEADER_CLASS} w-[22%]`}>{copy.name}</th>
            <th className={`${HEADER_CLASS} w-[40%]`}>{copy.value}</th>
            <th className={HEADER_CLASS}>{copy.description}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((param) => (
            <PathParamRow
              key={param.name}
              param={param}
              variables={variables}
              variableInfo={variableInfo}
              onChange={(patch) =>
                onChange({
                  ...endpoint,
                  pathParams: setPathParam(endpoint.pathParams, param.name, patch),
                })
              }
            />
          ))}
        </tbody>
      </table>
      <p className="text-xs text-fg-muted">{copy.pathHint}</p>
    </section>
  );
}
