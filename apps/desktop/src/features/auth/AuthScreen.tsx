import { useState, type FormEvent } from 'react';
import { MIN_PASSWORD_LENGTH } from '../../core/session/credentials';
import type { OAuthProvider } from '../../data/auth/auth-service';
import { es } from '../../i18n/es';
import { useAuth } from '../../state/auth-context';
import { Button } from '../../ui/Button';
import { AuthField } from './AuthField';
import { AuthLayout } from './AuthLayout';
import { PasswordStrength } from './PasswordStrength';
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

const OAUTH_LABELS: Record<'sign-in' | 'sign-up', { google: string; github: string }> = {
  'sign-in': { google: es.auth.withGoogle, github: es.auth.withGithub },
  'sign-up': { google: es.auth.signUpWithGoogle, github: es.auth.signUpWithGithub },
};

const OAUTH_BUTTON_CLASS = 'h-9 border border-border-strong bg-bar font-medium';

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

function OAuthButtons({
  mode,
  onFeedback,
}: {
  mode: 'sign-in' | 'sign-up';
  onFeedback: (feedback: Feedback) => void;
}) {
  const signInWithOAuth = useAuth((state) => state.signInWithOAuth);

  const start = async (provider: OAuthProvider) => {
    const result = await signInWithOAuth(provider);
    onFeedback(
      result.ok
        ? { kind: 'info', text: es.auth.oauthOpened }
        : { kind: 'error', text: es.auth.errors[result.code] },
    );
  };

  const labels = OAUTH_LABELS[mode];
  return (
    <div className="flex flex-col gap-3.5">
      <Button className={OAUTH_BUTTON_CLASS} onClick={() => void start('google')}>
        {labels.google}
      </Button>
      <Button className={OAUTH_BUTTON_CLASS} onClick={() => void start('github')}>
        {labels.github}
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

function TermsCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-xs leading-[17px] text-fg-muted">
      <input
        type="checkbox"
        className="mt-0.5 cursor-pointer accent-accent"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {es.auth.acceptTerms}
    </label>
  );
}

function FormNote({ mode }: { mode: AuthMode }) {
  if (mode === 'reset') return null;
  const text = mode === 'sign-up' ? es.auth.confirmationNote : es.auth.offlineNote;
  return <p className="mt-2.5 text-center text-xs text-fg-muted">{text}</p>;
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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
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
      setFeedback(await submitAuthForm(actions, mode, { name, email, password, acceptedTerms }));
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
        {mode !== 'reset' && <OAuthButtons mode={mode} onFeedback={setFeedback} />}
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3.5" noValidate>
          {mode === 'sign-up' && (
            <AuthField
              label={es.auth.name}
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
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
            >
              {mode === 'sign-up' && (
                <>
                  <PasswordStrength password={password} />
                  <span className="text-xs text-fg-muted">
                    {es.auth.passwordHint(MIN_PASSWORD_LENGTH)}
                  </span>
                </>
              )}
            </AuthField>
          )}
          {mode === 'sign-up' && (
            <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} />
          )}
          <FeedbackMessage feedback={feedback} />
          <Button type="submit" variant="primary" className="h-9 font-semibold" disabled={busy}>
            {busy ? es.auth.working : SUBMIT_LABELS[mode]}
          </Button>
        </form>
        <ModeLinks mode={mode} onChange={changeMode} />
        <FormNote mode={mode} />
      </div>
    </AuthLayout>
  );
}
