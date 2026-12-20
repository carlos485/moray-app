import { HttpMethod } from '../core/model';
import { methodTextClass } from './method-colors';

export function MethodBadge({ method }: { method: HttpMethod }) {
  return (
    <span className={`w-11 shrink-0 font-mono text-[11px] font-medium ${methodTextClass(method)}`}>
      {method}
    </span>
  );
}
