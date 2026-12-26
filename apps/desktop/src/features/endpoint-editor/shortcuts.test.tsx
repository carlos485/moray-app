import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';

const URL = 'https://api.com/users';
const SETTLE_MS = 50;

/** Sending and saving finish asynchronously: a negative check must give them time to happen. */
const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

async function openEnvironmentsDialog() {
  fireEvent.click(screen.getByRole('button', { name: es.sidebar.environments }));
  await screen.findByRole('dialog', { name: es.environments.windowTitle('Pagos') });
}

describe('editor shortcuts with a dialog open', () => {
  it('should_not_send_the_endpoint_behind_an_open_dialog', async () => {
    const { http } = await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, URL);
    await openEnvironmentsDialog();

    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    await settle();

    expect(http.sent).toEqual([]);
  });

  it('should_not_save_the_endpoint_behind_an_open_dialog', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, URL);
    await openEnvironmentsDialog();

    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await settle();

    expect(stores.data.getState().contents[collectionId].endpoints).toEqual([]);
  });

  it('should_send_again_once_the_dialog_is_closed', async () => {
    const { http } = await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, URL);
    await openEnvironmentsDialog();
    fireEvent.click(screen.getByRole('button', { name: es.common.cancel }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(http.sent).toHaveLength(1));
  });
});
