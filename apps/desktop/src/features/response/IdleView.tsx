import { es } from '../../i18n/es';

export interface SendContext {
  environmentName: string | null;
  /** The auth the request inherits, as shown to the user. */
  authLabel: string | null;
  timeoutSeconds: number;
}

export function IdleView({ environmentName, authLabel, timeoutSeconds }: SendContext) {
  const copy = es.response.idleView;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
      <p className="font-semibold">{copy.title}</p>
      <p className="text-sm text-fg-muted">{copy.hint}</p>
      <p className="flex flex-wrap justify-center gap-4 text-xs text-fg-muted">
        <span>{copy.environment(environmentName ?? es.environments.none)}</span>
        {authLabel && <span>{copy.auth(authLabel)}</span>}
        <span>{copy.timeout(timeoutSeconds)}</span>
      </p>
    </div>
  );
}
