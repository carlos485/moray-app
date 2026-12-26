import { formatSize } from '../../core/response/format';
import { es } from '../../i18n/es';
import { SaveBodyButton } from './SaveBodyButton';

const ACTION = 'rounded border border-border-strong px-3 py-1 text-sm hover:bg-chip';

export function BinaryBody({
  requestId,
  contentType,
  size,
}: {
  requestId: string;
  contentType: string | null;
  size: number;
}) {
  const copy = es.response.body;
  const input = { requestId, contentType: contentType ?? '', text: null };
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-border p-6">
      <p>{`${contentType ?? copy.unknownType} · ${formatSize(size)}`}</p>
      <p className="text-sm text-fg-muted">{copy.binary}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <SaveBodyButton input={{ ...input, open: true }} label={copy.open} className={ACTION} />
        <SaveBodyButton input={{ ...input, open: false }} label={copy.save} className={ACTION} />
      </div>
    </div>
  );
}
