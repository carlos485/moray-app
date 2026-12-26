import { useState } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { useSettings } from '../settings/use-settings';

interface TrustHostButtonProps {
  host: string;
  environment: { id: string; name: string };
  onTrusted: () => void;
}

/** Accepting an untrusted certificate is asked twice and only covers this host and environment. */
export function TrustHostButton({ host, environment, onTrusted }: TrustHostButtonProps) {
  const { settings } = useStores();
  const trusted = useSettings((state) => state.settings.trustedHosts);
  const [isAsking, setAsking] = useState(false);
  const copy = es.response.trust;

  const trust = async () => {
    const entry = { environmentId: environment.id, environmentName: environment.name, host };
    await settings.getState().update({ trustedHosts: [...trusted, entry] });
    setAsking(false);
    onTrusted();
  };

  return (
    <>
      <Button onClick={() => setAsking(true)}>{copy.action(environment.name)}</Button>
      {isAsking && (
        <Dialog title={copy.title} onClose={() => setAsking(false)}>
          <p className="text-sm">{copy.warning(host, environment.name)}</p>
          <div className="flex justify-end gap-2 pt-3">
            <Button onClick={() => setAsking(false)}>{es.common.cancel}</Button>
            <Button variant="danger" onClick={() => void trust()}>
              {copy.confirm}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
