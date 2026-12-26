import type { Body, FormField } from '../../core/model';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import { KeyValueTable } from '../../ui/KeyValueTable';
import type { EndpointTabProps } from './tab-props';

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
          gutter
          bare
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
  return <BodyContent {...props} />;
}
