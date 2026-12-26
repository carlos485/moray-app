import { useState } from 'react';
import { es } from '../../i18n/es';
import { useAuth, useOptionalAuthStore } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { SignOutDialog } from '../auth/SignOutDialog';
import { SettingsSection } from './SettingsSection';

function SignedInAccount() {
  const email = useAuth((state) => state.session?.email ?? '');
  const offline = useAuth((state) => state.phase === 'offline');
  const [signingOut, setSigningOut] = useState(false);

  return (
    <>
      <p>{es.settings.account.signedInAs(email)}</p>
      {offline && <p className="text-warn">{es.auth.account.offlineHint}</p>}
      <div>
        <Button onClick={() => setSigningOut(true)}>{es.auth.account.signOut}</Button>
      </div>
      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </>
  );
}

export function AccountSettings() {
  const hasAccounts = useOptionalAuthStore() !== null;
  return (
    <SettingsSection title={es.settings.pages.account}>
      {hasAccounts ? <SignedInAccount /> : <p>{es.settings.account.none}</p>}
    </SettingsSection>
  );
}
