import { fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTOSAVE_DELAY_MS } from '../../core/settings/settings';
import { es } from '../../i18n/es';
import {
  renderAppWithEndpoint,
  typeIntoCodeInput,
  openUserMenuItem,
} from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';
import { useAutosave } from '../endpoint-editor/use-autosave';

async function openSettings() {
  openUserMenuItem(es.settings.open);
  return screen.findByRole('dialog', { name: es.settings.title });
}

function goTo(dialog: HTMLElement, page: keyof typeof es.settings.pages) {
  fireEvent.click(within(dialog).getByRole('button', { name: es.settings.pages[page] }));
}

describe('settings dialog', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('style');
  });

  it('should_apply_the_chosen_theme_to_the_whole_window_at_once', async () => {
    await renderAppWithEndpoint();
    const dialog = await openSettings();

    fireEvent.change(within(dialog).getByLabelText(es.settings.theme.label), {
      target: { value: 'dark' },
    });

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
  });

  it('should_apply_a_preset_accent_and_go_back_to_the_default', async () => {
    await renderAppWithEndpoint();
    const dialog = await openSettings();

    fireEvent.click(
      within(dialog).getByRole('button', { name: es.settings.accent.presets.violet }),
    );
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue('--accent')).not.toBe(''),
    );

    fireEvent.click(within(dialog).getByRole('button', { name: es.settings.accent.default }));
    await waitFor(() =>
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe(''),
    );
  });

  it('should_change_the_font_size_of_the_document', async () => {
    await renderAppWithEndpoint();
    const dialog = await openSettings();

    fireEvent.change(within(dialog).getByLabelText(new RegExp(es.settings.fontSize.label)), {
      target: { value: '18' },
    });

    await waitFor(() => expect(document.documentElement.style.fontSize).toBe('18px'));
  });

  it('should_place_the_response_beside_the_editor_when_the_layout_is_side_by_side', async () => {
    await renderAppWithEndpoint();
    expect(screen.getByRole('separator', { name: es.response.resize })).toHaveAttribute(
      'aria-orientation',
      'horizontal',
    );
    const dialog = await openSettings();

    fireEvent.change(within(dialog).getByLabelText(es.settings.layout.label), {
      target: { value: 'side-by-side' },
    });

    await waitFor(() =>
      expect(screen.getByRole('separator', { name: es.response.resize })).toHaveAttribute(
        'aria-orientation',
        'vertical',
      ),
    );
  });

  it('should_send_with_the_timeout_and_ssl_options_from_the_settings', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    await renderAppWithEndpoint(http);
    const dialog = await openSettings();
    goTo(dialog, 'editor');
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: /Timeout de la petición/ }), {
      target: { value: '7' },
    });
    fireEvent.click(within(dialog).getByLabelText(es.settings.ignoreSsl));
    fireEvent.click(within(dialog).getByLabelText(es.settings.followRedirects));
    fireEvent.click(within(dialog).getByRole('button', { name: es.common.close }));

    typeIntoCodeInput(es.editor.url, 'https://api.test/users');
    fireEvent.click(screen.getByRole('button', { name: es.response.send }));

    await waitFor(() => expect(http.sent).toHaveLength(1));
    expect(http.sent[0].options).toEqual({
      timeoutMs: 7000,
      followRedirects: false,
      ignoreSslErrors: true,
    });
  });

  it('should_warn_when_certificate_errors_are_ignored', async () => {
    await renderAppWithEndpoint();
    const dialog = await openSettings();
    goTo(dialog, 'editor');

    fireEvent.click(within(dialog).getByLabelText(es.settings.ignoreSsl));

    expect(within(dialog).getByRole('note')).toHaveTextContent(es.settings.ignoreSslWarning);
  });

  it('should_restore_the_defaults_with_reset', async () => {
    await renderAppWithEndpoint();
    const dialog = await openSettings();
    fireEvent.change(within(dialog).getByLabelText(es.settings.theme.label), {
      target: { value: 'dark' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: es.settings.reset }));

    await waitFor(() =>
      expect(within(dialog).getByLabelText(es.settings.theme.label)).toHaveValue('system'),
    );
  });
});

describe('useAutosave', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should_save_once_the_draft_sat_untouched_for_the_delay', () => {
    const save = vi.fn();
    renderHook(() => useAutosave(true, true, 'v1', save));

    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('should_restart_the_wait_on_every_edit', () => {
    const save = vi.fn();
    const { rerender } = renderHook(({ version }) => useAutosave(true, true, version, save), {
      initialProps: { version: 'v1' },
    });

    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 500);
    rerender({ version: 'v2' });
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 500);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('should_never_save_when_disabled_or_without_a_draft', () => {
    const save = vi.fn();
    renderHook(() => useAutosave(false, true, 'v1', save));
    renderHook(() => useAutosave(true, false, 'v1', save));

    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS * 3);

    expect(save).not.toHaveBeenCalled();
  });
});
