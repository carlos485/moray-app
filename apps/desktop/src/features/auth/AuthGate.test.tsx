import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StartupDecision } from '../../core/session/session';
import type { AuthEvent, AuthResult, AuthService } from '../../data/auth/auth-service';
import { es } from '../../i18n/es';
import { AuthContext } from '../../state/auth-context';
import { createAuthStore } from '../../state/auth-store';
import { UserMenu } from '../layout/UserMenu';
import { AuthGate } from './AuthGate';

const SESSION = { userId: '8f14e45f-ceea-4672-9b1a-0c6f2e0a1d3b', email: 'ana@example.com' };
const OK: AuthResult = { ok: true, value: undefined };

function createFakeService(decision: StartupDecision) {
  let emit: (event: AuthEvent) => void = () => undefined;
  const service = {
    restore: vi.fn().mockResolvedValue(decision),
    signUp: vi.fn().mockResolvedValue({ ok: true, value: 'confirmation-sent' }),
    signIn: vi.fn().mockResolvedValue(OK),
    signInWithOAuth: vi.fn().mockResolvedValue(OK),
    requestPasswordReset: vi.fn().mockResolvedValue(OK),
    updatePassword: vi.fn().mockResolvedValue(OK),
    handleCallback: vi.fn().mockResolvedValue(OK),
    signOut: vi.fn().mockResolvedValue(OK),
    subscribe: vi.fn((listener: (event: AuthEvent) => void) => {
      emit = listener;
      return () => undefined;
    }),
  } satisfies AuthService;
  return { service, emit: (event: AuthEvent) => emit(event) };
}

function createStore(decision: StartupDecision = { mode: 'signed-out' }) {
  const fake = createFakeService(decision);
  const deleteLocalData = vi.fn().mockResolvedValue(undefined);
  const store = createAuthStore({
    service: fake.service,
    deepLinks: () => Promise.resolve(() => undefined),
    deleteLocalData,
  });
  return { ...fake, store, deleteLocalData };
}

function fillCredentials(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(es.auth.email), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(es.auth.password), { target: { value: password } });
}

function fillSignUp(name: string, email: string, password: string, acceptTerms = true) {
  fireEvent.change(screen.getByLabelText(es.auth.name), { target: { value: name } });
  fillCredentials(email, password);
  if (acceptTerms) fireEvent.click(screen.getByLabelText(es.auth.acceptTerms));
}

describe('AuthGate', () => {
  it('should_show_the_sign_in_form_when_there_is_no_session', async () => {
    const { store } = createStore();

    render(<AuthGate store={store} />);

    expect(await screen.findByRole('heading', { name: es.auth.signInTitle })).toBeInTheDocument();
  });

  it('should_explain_that_the_session_expired_and_keep_data_when_reauthentication_is_needed', async () => {
    const { store } = createStore({ mode: 'reauthenticate', session: SESSION });

    render(<AuthGate store={store} />);

    expect(await screen.findByText(es.auth.reauthenticate)).toBeInTheDocument();
  });

  it('should_ask_for_a_new_password_after_a_recovery_link', async () => {
    const { store, emit } = createStore();
    render(<AuthGate store={store} />);
    await screen.findByRole('heading', { name: es.auth.signInTitle });

    emit({ type: 'password-recovery' });

    expect(
      await screen.findByRole('heading', { name: es.auth.newPasswordTitle }),
    ).toBeInTheDocument();
  });

  it('should_reject_an_invalid_email_without_calling_the_server', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);
    await screen.findByRole('heading', { name: es.auth.signInTitle });

    fillCredentials('not-an-email', 'whatever1');
    fireEvent.click(screen.getByRole('button', { name: es.auth.signIn }));

    expect(await screen.findByRole('alert')).toHaveTextContent(es.auth.problems.emailInvalid);
    expect(service.signIn).not.toHaveBeenCalled();
  });

  it('should_show_an_actionable_message_when_credentials_are_wrong', async () => {
    const { store, service } = createStore();
    service.signIn.mockResolvedValue({ ok: false, code: 'invalid-credentials', message: 'x' });
    render(<AuthGate store={store} />);
    await screen.findByRole('heading', { name: es.auth.signInTitle });

    fillCredentials('ana@example.com', 'wrong-pass');
    fireEvent.click(screen.getByRole('button', { name: es.auth.signIn }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      es.auth.errors['invalid-credentials'],
    );
  });

  it('should_tell_the_user_to_check_their_email_after_signing_up', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);
    fireEvent.click(await screen.findByRole('button', { name: es.auth.goToSignUp }));

    fillSignUp('Ana', 'ana@example.com', 'long-enough-1');
    fireEvent.click(screen.getByRole('button', { name: es.auth.signUp }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      es.auth.confirmationSent('ana@example.com'),
    );
    expect(service.signUp).toHaveBeenCalledWith('ana@example.com', 'long-enough-1', 'Ana');
  });

  it('should_require_the_minimum_length_when_signing_up', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);
    fireEvent.click(await screen.findByRole('button', { name: es.auth.goToSignUp }));

    fillSignUp('Ana', 'ana@example.com', 'short');
    fireEvent.click(screen.getByRole('button', { name: es.auth.signUp }));

    expect(await screen.findByRole('alert')).toHaveTextContent('al menos 8 caracteres');
    expect(service.signUp).not.toHaveBeenCalled();
  });

  it('should_require_the_name_when_signing_up', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);
    fireEvent.click(await screen.findByRole('button', { name: es.auth.goToSignUp }));

    fillSignUp('  ', 'ana@example.com', 'long-enough-1');
    fireEvent.click(screen.getByRole('button', { name: es.auth.signUp }));

    expect(await screen.findByRole('alert')).toHaveTextContent(es.auth.problems.nameRequired);
    expect(service.signUp).not.toHaveBeenCalled();
  });

  it('should_require_accepting_the_terms_when_signing_up', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);
    fireEvent.click(await screen.findByRole('button', { name: es.auth.goToSignUp }));

    fillSignUp('Ana', 'ana@example.com', 'long-enough-1', false);
    fireEvent.click(screen.getByRole('button', { name: es.auth.signUp }));

    expect(await screen.findByRole('alert')).toHaveTextContent(es.auth.problems.termsRequired);
    expect(service.signUp).not.toHaveBeenCalled();
  });

  it('should_show_the_strength_meter_only_when_signing_up', async () => {
    const { store } = createStore();
    render(<AuthGate store={store} />);
    expect(screen.queryByRole('img', { name: /Fortaleza/ })).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: es.auth.goToSignUp }));
    fireEvent.change(screen.getByLabelText(es.auth.password), {
      target: { value: 'letters1!' },
    });

    expect(screen.getByRole('img', { name: es.auth.strength[3] })).toBeInTheDocument();
  });

  it('should_start_the_oauth_flow_with_the_chosen_provider', async () => {
    const { store, service } = createStore();
    render(<AuthGate store={store} />);

    fireEvent.click(await screen.findByRole('button', { name: es.auth.withGithub }));

    await waitFor(() => expect(service.signInWithOAuth).toHaveBeenCalledWith('github'));
    expect(await screen.findByRole('status')).toHaveTextContent(es.auth.oauthOpened);
  });

  it('should_show_the_error_of_a_deep_link_that_failed', async () => {
    const { store } = createStore();
    render(<AuthGate store={store} />);
    await screen.findByRole('heading', { name: es.auth.signInTitle });

    store.setState({ linkError: 'Email link is invalid or has expired' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      es.auth.linkError('Email link is invalid or has expired'),
    );
  });
});

describe('UserMenu', () => {
  async function renderMenu(decision: StartupDecision) {
    const fixture = createStore(decision);
    await fixture.store.getState().initialize();
    render(
      <AuthContext.Provider value={fixture.store}>
        <UserMenu items={[]} />
      </AuthContext.Provider>,
    );
    return fixture;
  }

  it('should_offer_no_sign_out_without_an_account', () => {
    render(<UserMenu items={[]} />);

    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));

    expect(screen.queryByRole('menuitem', { name: es.auth.account.signOut })).toBeNull();
  });

  it('should_show_the_initial_with_the_email_and_the_offline_indicator', async () => {
    await renderMenu({ mode: 'offline', session: SESSION });

    const avatar = screen.getByRole('button', { name: es.auth.account.menu });
    expect(avatar).toHaveTextContent(SESSION.email.charAt(0).toUpperCase());
    expect(avatar).toHaveAttribute('title', SESSION.email);
    expect(screen.getByText(es.auth.account.offline)).toBeInTheDocument();
  });

  it('should_list_the_given_items_before_signing_out', async () => {
    await renderMenu({ mode: 'online', session: SESSION });

    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      es.auth.account.signOut,
    ]);
  });

  it('should_keep_local_data_when_signing_out_by_default', async () => {
    const { service, deleteLocalData } = await renderMenu({ mode: 'online', session: SESSION });

    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));
    fireEvent.click(screen.getByRole('menuitem', { name: es.auth.account.signOut }));
    fireEvent.click(screen.getByRole('button', { name: es.auth.account.signOut }));

    await waitFor(() => expect(service.signOut).toHaveBeenCalled());
    expect(deleteLocalData).not.toHaveBeenCalled();
  });

  it('should_delete_local_data_when_the_user_opts_in', async () => {
    const { deleteLocalData } = await renderMenu({ mode: 'online', session: SESSION });

    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));
    fireEvent.click(screen.getByRole('menuitem', { name: es.auth.account.signOut }));
    fireEvent.click(screen.getByLabelText(es.auth.account.deleteLocalData));
    fireEvent.click(screen.getByRole('button', { name: es.auth.account.signOut }));

    await waitFor(() => expect(deleteLocalData).toHaveBeenCalledWith(SESSION.userId));
  });
});
