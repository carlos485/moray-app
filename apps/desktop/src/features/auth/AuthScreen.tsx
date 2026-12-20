import { useState, type FormEvent } from 'react';
import type { OAuthProvider } from '../../data/auth/auth-service';
import { es } from '../../i18n/es';
import { useAuth } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { AuthField } from './AuthField';
import { AuthLayout } from './AuthLayout';
import { submitAuthForm, type AuthMode, type Feedback } from './auth-actions';

const TITLES: Record<AuthMode, string> = {
  'sign-in': es.auth.signInTitle,
  'sign-up': es.auth.signUpTitle,
  reset: es.auth.resetTitle,
};

const SUBTITLES: Record<AuthMode, string> = {
  'sign-in': es.auth.signInSubtitle,
  'sign-up': es.auth.signUpSubtitle,
  reset: es.auth.resetSubtitle,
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
    <div className="flex flex-col gap-3.5">
      <Button className="h-9 bg-pop font-medium" onClick={() => void start('google')}>
        {es.auth.withGoogle}
      </Button>
      <Button className="h-9 bg-pop font-medium" onClick={() => void start('github')}>
        {es.auth.withGithub}
      </Button>
      <p className="flex items-center gap-2.5 text-xs text-fg-muted">
        <span className="h-px flex-1 bg-border" />
        {es.auth.or}
        <span className="h-px flex-1 bg-border" />
      </p>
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
    <p className="mt-1 text-center text-fg-muted">
      {mode === 'sign-in' && (
        <>
          {es.auth.noAccount}{' '}
          <ModeLink label={es.auth.goToSignUp} onClick={() => onChange('sign-up')} />
        </>
      )}
      {mode === 'sign-up' && (
        <>
          {es.auth.haveAccount}{' '}
          <ModeLink label={es.auth.goToSignIn} onClick={() => onChange('sign-in')} />
        </>
      )}
      {mode === 'reset' && (
        <ModeLink label={es.auth.backToSignIn} onClick={() => onChange('sign-in')} />
      )}
    </p>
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
    <AuthLayout>
      <div className="flex w-full max-w-85 flex-col gap-3.5 text-sm">
        <header>
          <h2 className="text-[22px] font-semibold">{TITLES[mode]}</h2>
          <p className="text-fg-muted">{SUBTITLES[mode]}</p>
        </header>
        {needsReauthentication && <p role="status">{es.auth.reauthenticate}</p>}
        <LinkErrorBanner />
        {mode !== 'reset' && <OAuthButtons onFeedback={setFeedback} />}
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3.5" noValidate>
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
              labelAddon={
                mode === 'sign-in' ? (
                  <ModeLink label={es.auth.forgotPassword} onClick={() => changeMode('reset')} />
                ) : undefined
              }
              type="password"
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          <FeedbackMessage feedback={feedback} />
          <Button type="submit" variant="primary" className="h-9 font-semibold" disabled={busy}>
            {busy ? es.auth.working : SUBMIT_LABELS[mode]}
          </Button>
        </form>
        <ModeLinks mode={mode} onChange={changeMode} />
        <p className="mt-2.5 text-center text-xs text-fg-muted">{es.auth.offlineNote}</p>
      </div>
    </AuthLayout>
  );
}
