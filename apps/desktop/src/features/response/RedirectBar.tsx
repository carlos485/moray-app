import type { HttpRedirect } from '../../data/http/http-client';
import { es } from '../../i18n/es';

export function RedirectBar({ redirects }: { redirects: HttpRedirect[] }) {
  if (redirects.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 rounded-md bg-chip px-3 py-1.5 text-xs">
      {redirects.map((redirect, index) => (
        <li key={index} className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-semibold text-method-put">
            {es.response.redirect.status(redirect.status)}
          </span>
          <span className="break-all font-mono text-fg-muted">{redirect.from}</span>
          <span aria-hidden="true">→</span>
          <span className="break-all font-mono">{redirect.to}</span>
        </li>
      ))}
    </ul>
  );
}
