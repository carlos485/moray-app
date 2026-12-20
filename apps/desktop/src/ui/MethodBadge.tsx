import { HttpMethod } from '../core/model';

const METHOD_CLASSES: Partial<Record<HttpMethod, string>> = {
  [HttpMethod.Get]: 'text-method-get',
  [HttpMethod.Post]: 'text-method-post',
  [HttpMethod.Put]: 'text-method-put',
  [HttpMethod.Delete]: 'text-method-delete',
  [HttpMethod.Patch]: 'text-method-patch',
};

const FALLBACK_CLASS = 'text-fg-muted';

export function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span
      className={`w-11 shrink-0 font-mono text-[11px] font-medium ${METHOD_CLASSES[method] ?? FALLBACK_CLASS}`}
    >
      {method}
    </span>
  );
}
