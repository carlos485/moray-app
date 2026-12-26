import { es } from '../../i18n/es';
import { AuthField } from '../auth/AuthField';
import type { IdentityProof } from './use-identity-proof';

export function IdentityProofField({ proof }: { proof: IdentityProof }) {
  const copy = es.vault.identity;
  return (
    <div className="flex flex-col gap-1.5">
      {proof.withHello ? (
        <p className="rounded-md border border-border bg-sidebar px-3 py-2">{copy.hello}</p>
      ) : (
        <AuthField
          type="password"
          autoComplete="current-password"
          label={es.vault.changeKey.current}
          value={proof.current}
          onChange={(event) => proof.setCurrent(event.target.value)}
        />
      )}
      {proof.canUseHello && (
        <button
          type="button"
          className="self-start text-xs text-accent hover:underline"
          onClick={proof.toggleMethod}
        >
          {proof.withHello ? copy.useKey : copy.useHello}
        </button>
      )}
    </div>
  );
}
