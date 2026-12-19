import { useState, type FormEvent } from 'react';
import { MIN_PASSWORD_LENGTH, validateNewPassword } from '../../core/session/credentials';
import { es } from '../../i18n/es';
import { useAuth } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { AuthField } from './AuthField';

export function NewPasswordScreen() {
  const updatePassword = useAuth((state) => state.updatePassword);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (validateNewPassword(password)) {
      setError(es.auth.problems.passwordTooShort(MIN_PASSWORD_LENGTH));
      return;
    }
    setBusy(true);
    try {
      const result = await updatePassword(password);
      setError(result.ok ? null : es.auth.errors[result.code]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex h-screen items-center justify-center bg-bg text-fg">
      <form
        onSubmit={(event) => void submit(event)}
        className="flex w-90 max-w-[90vw] flex-col gap-3 text-sm"
        noValidate
      >
        <h1 className="text-xl font-semibold">{es.auth.newPasswordTitle}</h1>
        <AuthField
          label={es.auth.newPassword}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && (
          <p role="alert" className="text-method-delete">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? es.auth.working : es.auth.saveNewPassword}
        </Button>
      </form>
    </main>
  );
}
