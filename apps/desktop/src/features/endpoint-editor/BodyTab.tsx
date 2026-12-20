import { changeBodyType } from '../../core/editor/body-auth-edit';
import type { Body, FormField } from '../../core/model';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import { KeyValueTable } from '../../ui/KeyValueTable';
import type { EndpointTabProps } from './tab-props';

const BODY_TYPES: Body['type'][] = ['none', 'json', 'text', 'urlencoded', 'form'];

function BodyContent({ endpoint, onChange, variableInfo }: EndpointTabProps) {
  const { body } = endpoint;
  const setBody = (next: Body) => onChange({ ...endpoint, body: next });

  switch (body.type) {
    case 'none':
      return <p className="text-sm text-fg-muted">{es.editor.body.noneMessage}</p>;
    case 'json':
    case 'text':
      return (
        <CodeInput
          multiline
          className="min-h-40"
          language={body.type === 'json' ? 'json' : undefined}
          ariaLabel={es.editor.body.content}
          value={body.content}
          variableInfo={variableInfo}
          onChange={(content) => setBody({ ...body, content })}
        />
      );
    case 'urlencoded':
      return (
        <KeyValueTable
          rows={body.fields}
          variableInfo={variableInfo}
          onChange={(fields) => setBody({ ...body, fields })}
        />
      );
    case 'form':
      return (
        <div className="flex flex-col gap-2">
          <KeyValueTable
            rows={body.fields}
            variableInfo={variableInfo}
            onChange={(rows) =>
              setBody({ ...body, fields: rows.map((row): FormField => ({ kind: 'text', ...row })) })
            }
          />
          <p className="text-xs text-fg-muted">{es.editor.body.formTextOnly}</p>
        </div>
      );
  }
}

export function BodyTab(props: EndpointTabProps) {
  const { endpoint, onChange } = props;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm">
        {es.editor.body.type}
        <select
          value={endpoint.body.type}
          className="rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) =>
            onChange({
              ...endpoint,
              body: changeBodyType(endpoint.body, event.target.value as Body['type']),
            })
          }
        >
          {BODY_TYPES.map((type) => (
            <option key={type} value={type}>
              {es.editor.body[type]}
            </option>
          ))}
        </select>
      </label>
      <BodyContent {...props} />
    </div>
  );
}
