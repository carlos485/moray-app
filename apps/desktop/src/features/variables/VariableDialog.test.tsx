import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { customVariable } from '../../core/variables/test-fixtures';
import { es } from '../../i18n/es';
import { missingCard } from '../../ui/code-input/variable-highlight';
import { renderAppWithEndpoint, openUserMenuItem } from '../../test/app-fixtures';

describe('editing a protected variable', () => {
  it('should_keep_a_collection_variable_protected_when_it_is_edited_and_saved', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().saveVariable({
      id: 'v1',
      collectionId,
      environmentId: null,
      key: 'key',
      value: 'hidden',
      isSecret: true,
      isProtected: true,
      enabled: true,
    });
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
    fireEvent.click(await screen.findByRole('button', { name: es.variables.moreActions('key') }));
    fireEvent.click(screen.getByRole('menuitem', { name: es.variables.edit }));
    const dialog = await screen.findByRole('dialog', { name: es.variables.editTitle });

    expect(within(dialog).getByLabelText(es.variables.protected)).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: es.common.save }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    expect(stores.data.getState().contents[collectionId].variables[0].isProtected).toBe(true);
  });

  it('should_keep_a_personal_variable_protected_when_it_is_edited_and_saved', async () => {
    const { stores } = await renderAppWithEndpoint();
    await stores.data.getState().saveCustomVariable({
      ...customVariable('key', 'hidden', [{ kind: 'all' }]),
      isSecret: true,
      isProtected: true,
    });
    openUserMenuItem(es.customVariables.open);
    const editButton = await screen.findByRole('button', { name: new RegExp(es.variables.edit) });
    await waitFor(() => expect(editButton).toBeEnabled());
    fireEvent.click(editButton);
    const dialog = await screen.findByRole('dialog', { name: es.customVariables.editTitle });

    fireEvent.click(within(dialog).getByRole('button', { name: es.common.save }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    expect(stores.data.getState().customVariables[0].isProtected).toBe(true);
  });
});

describe('new variable form', () => {
  it('should_create_a_personal_variable_for_the_collection_when_that_level_is_chosen', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    fireEvent.click(screen.getByRole('button', { name: es.sidebar.variables }));
    fireEvent.click(await screen.findByRole('button', { name: es.variables.add }));
    const dialog = await screen.findByRole('dialog', { name: es.variables.newTitle });

    fireEvent.change(within(dialog).getByLabelText(es.variables.key), {
      target: { value: 'tenantId' },
    });
    fireEvent.click(
      within(dialog).getByRole('radio', { name: es.variables.levelCards.personal.title }),
    );
    fireEvent.click(
      within(dialog).getByRole('radio', { name: es.variables.kindCards.secret.title }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: es.variables.create }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    expect(stores.data.getState().customVariables).toMatchObject([
      { key: 'tenantId', isSecret: true, targets: [{ kind: 'collection', collectionId }] },
    ]);
  });
});

describe('creating a variable from the URL', () => {
  it('should_offer_to_create_it_or_to_use_an_existing_one', async () => {
    const onCreate = vi.fn();
    const card = missingCard(
      { name: 'host', environmentName: 'qa', alternatives: ['baseHost'], create: onCreate },
      { replaceWith: vi.fn(), close: vi.fn() },
    );
    document.body.append(card);

    fireEvent.click(screen.getByRole('button', { name: es.editor.variable.create }));
    fireEvent.click(screen.getByRole('button', { name: es.editor.variable.useExisting }));

    expect(onCreate).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'baseHost' })).toBeVisible();
    card.remove();
  });
});
