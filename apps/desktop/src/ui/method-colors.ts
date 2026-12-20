import { HttpMethod } from '../core/model';

const METHOD_CLASSES: Partial<Record<HttpMethod, string>> = {
  [HttpMethod.Get]: 'text-method-get',
  [HttpMethod.Post]: 'text-method-post',
  [HttpMethod.Put]: 'text-method-put',
  [HttpMethod.Delete]: 'text-method-delete',
  [HttpMethod.Patch]: 'text-method-patch',
};

const FALLBACK_CLASS = 'text-fg-muted';

export function methodTextClass(method: HttpMethod): string {
  return METHOD_CLASSES[method] ?? FALLBACK_CLASS;
}
