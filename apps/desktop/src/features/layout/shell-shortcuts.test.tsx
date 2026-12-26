import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';

const ctrl = (key: string, extra: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra });

describe('global shortcuts', () => {
  it('should_open_the_settings_with_ctrl_comma', async () => {
    await renderAppWithEndpoint();

    ctrl(',');

    expect(await screen.findByRole('dialog', { name: es.settings.title })).toBeVisible();
  });

  it('should_open_the_environments_of_the_active_collection_with_ctrl_e', async () => {
    await renderAppWithEndpoint();

    ctrl('e');

    expect(
      await screen.findByRole('dialog', { name: es.environments.windowTitle('Pagos') }),
    ).toBeVisible();
  });

  it('should_create_and_open_a_new_endpoint_with_ctrl_n', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();

    ctrl('n');

    await waitFor(() =>
      expect(
        stores.workspace.getState().workspace.collections[collectionId].openEndpointIds,
      ).toHaveLength(2),
    );
  });

  it('should_cycle_through_the_open_endpoints_with_ctrl_tab_and_back_with_shift', async () => {
    const { stores, collectionId, endpointId } = await renderAppWithEndpoint();
    ctrl('n');
    await waitFor(() =>
      expect(
        stores.workspace.getState().workspace.collections[collectionId].openEndpointIds,
      ).toHaveLength(2),
    );
    const selected = () =>
      stores.workspace.getState().workspace.collections[collectionId].selectedEndpointId;
    const second = selected();
    expect(second).not.toBe(endpointId);

    ctrl('Tab');
    await waitFor(() => expect(selected()).toBe(endpointId));
    ctrl('Tab', { shiftKey: true });
    await waitFor(() => expect(selected()).toBe(second));
  });

  it('should_ask_what_to_do_with_the_draft_when_closing_the_endpoint_with_ctrl_w', async () => {
    await renderAppWithEndpoint();

    ctrl('w');

    expect(await screen.findByRole('dialog')).toBeVisible();
  });

  it('should_focus_the_url_with_ctrl_l_and_the_search_with_ctrl_p', async () => {
    await renderAppWithEndpoint();

    ctrl('l');
    await waitFor(() => expect(screen.getByRole('textbox', { name: es.editor.url })).toHaveFocus());

    ctrl('p');
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: es.sidebar.searchLabel })).toHaveFocus(),
    );
  });

  it('should_open_a_new_tab_with_ctrl_o', async () => {
    await renderAppWithEndpoint();

    ctrl('o');

    expect(await screen.findByRole('main', { name: es.newTab.tabName.list })).toBeVisible();
  });

  it('should_go_to_the_collection_tab_named_by_the_digit', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const second = await stores.data.getState().createCollection('Otra');
    await stores.workspace.getState().openCollection(second);
    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeCollectionId).toBe(second),
    );

    ctrl('1');

    await waitFor(() =>
      expect(stores.workspace.getState().workspace.activeCollectionId).toBe(collectionId),
    );
  });

  it('should_save_every_draft_of_the_collection_with_ctrl_shift_s', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();

    ctrl('S', { shiftKey: true });

    await waitFor(() =>
      expect(stores.data.getState().contents[collectionId].endpoints).toHaveLength(1),
    );
    expect(stores.data.getState().contents[collectionId].drafts).toEqual([]);
  });

  it('should_not_act_behind_an_open_dialog', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    ctrl(',');
    await screen.findByRole('dialog', { name: es.settings.title });

    ctrl('n');
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(
      stores.workspace.getState().workspace.collections[collectionId].openEndpointIds,
    ).toHaveLength(1);
  });

  it('should_list_every_shortcut_in_the_settings', async () => {
    await renderAppWithEndpoint();

    ctrl(',');
    const dialog = await screen.findByRole('dialog', { name: es.settings.title });
    fireEvent.click(screen.getByRole('button', { name: es.settings.pages.editor }));

    expect(dialog).toHaveTextContent('Ctrl+Shift+S');
    expect(dialog).toHaveTextContent(es.shortcuts.search);
    expect(dialog).toHaveTextContent('Ctrl+1…9');
  });
});
