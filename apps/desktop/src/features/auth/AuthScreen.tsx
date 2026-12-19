import { useState, type FormEvent } from 'react';
import type { OAuthProvider } from '../../data/auth/auth-service';
import { es } from '../../i18n/es';
import { useAuth } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { AuthField } from './AuthField';
import { submitAuthForm, type AuthMode, type Feedback } from './auth-actions';

const TITLES: Record<AuthMode, string> = {
  'sign-in': es.auth.signInTitle,
  'sign-up': es.auth.signUpTitle,
  reset: es.auth.resetTitle,
};

const SUBMIT_LABELS: Record<AuthMode, string> = {
  'sign-in': es.auth.signIn,
  'sign-up': es.auth.signUp,
  reset: es.auth.sendResetLink,
};

const LINK_CLASS = 'text-accent hover:underline';

function FeedbackMessage({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  return (
    <p
      role={feedback.kind === 'error' ? 'alert' : 'status'}
      className={feedback.kind === 'error' ? 'text-method-delete' : 'text-fg-muted'}
    >
      {feedback.text}
    </p>
  );
}

function OAuthButtons({ onFeedback }: { onFeedback: (feedback: Feedback) => void }) {
  const signInWithOAuth = useAuth((state) => state.signInWithOAuth);

  const start = async (provider: OAuthProvider) => {
    const result = await signInWithOAuth(provider);
    onFeedback(
      result.ok
        ? { kind: 'info', text: es.auth.oauthOpened }
        : { kind: 'error', text: es.auth.errors[result.code] },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <Button onClick={() => void start('google')}>{es.auth.withGoogle}</Button>
      <Button onClick={() => void start('github')}>{es.auth.withGithub}</Button>
      <p className="text-center text-fg-muted">{es.auth.or}</p>
    </div>
  );
}

function ModeLink({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={LINK_CLASS} onClick={onClick}>
      {label}
    </button>
  );
}

function ModeLinks({ mode, onChange }: { mode: AuthMode; onChange: (mode: AuthMode) => void }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {mode === 'sign-in' && (
        <>
          <ModeLink label={es.auth.forgotPassword} onClick={() => onChange('reset')} />
          <ModeLink label={es.auth.goToSignUp} onClick={() => onChange('sign-up')} />
        </>
      )}
      {mode === 'sign-up' && (
        <ModeLink label={es.auth.goToSignIn} onClick={() => onChange('sign-in')} />
      )}
      {mode === 'reset' && (
        <ModeLink label={es.auth.backToSignIn} onClick={() => onChange('sign-in')} />
      )}
    </div>
  );
}

function LinkErrorBanner() {
  const linkError = useAuth((state) => state.linkError);
  const dismissLinkError = useAuth((state) => state.dismissLinkError);
  if (!linkError) return null;
  return (
    <p role="alert" className="flex items-start justify-between gap-2 text-method-delete">
      <span>{es.auth.linkError(linkError)}</span>
      <button type="button" aria-label={es.auth.dismiss} onClick={dismissLinkError}>
        ×
      </button>
    </p>
  );
}

export function AuthScreen() {
  const signIn = useAuth((state) => state.signIn);
  const signUp = useAuth((state) => state.signUp);
  const requestPasswordReset = useAuth((state) => state.requestPasswordReset);
  const needsReauthentication = useAuth((state) => state.phase === 'reauthenticate');
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);

  const changeMode = (next: AuthMode) => {
    setMode(next);
    setFeedback(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const actions = { signIn, signUp, requestPasswordReset };
      setFeedback(await submitAuthForm(actions, mode, email, password));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex h-screen items-center justify-center bg-bg text-fg">
      <div className="flex w-90 max-w-[90vw] flex-col gap-4 text-sm">
        <header>
          <h1 className="text-2xl font-semibold">{es.app.name}</h1>
          <h2 className="mt-1 text-base">{TITLES[mode]}</h2>
        </header>
        {needsReauthentication && <p role="status">{es.auth.reauthenticate}</p>}
        <LinkErrorBanner />
        {mode !== 'reset' && <OAuthButtons onFeedback={setFeedback} />}
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3" noValidate>
          <AuthField
            label={es.auth.email}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {mode !== 'reset' && (
            <AuthField
              label={es.auth.password}
              type="password"
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          <FeedbackMessage feedback={feedback} />
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? es.auth.working : SUBMIT_LABELS[mode]}
          </Button>
        </form>
        <ModeLinks mode={mode} onChange={changeMode} />
      </div>
    </main>
  );
}
