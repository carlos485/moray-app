import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, openUserMenuItem } from '../../test/app-fixtures';
import postmanCollection from '../../core/importers/__fixtures__/postman-collection.json';
import postmanEnvironment from '../../core/importers/__fixtures__/postman-environment.json';

async function openImportDialog() {
  openUserMenuItem(es.importer.open);
  return screen.findByRole('dialog', { name: es.importer.title });
}

function choose(dialog: HTMLElement, source: keyof typeof es.importer.tabs) {
  fireEvent.click(within(dialog).getByRole('tab', { name: es.importer.tabs[source] }));
}

function paste(dialog: HTMLElement, text: string) {
  fireEvent.change(within(dialog).getByLabelText(es.importer.pasteLabel), {
    target: { value: text },
  });
}

describe('import dialog', () => {
  it('should_add_a_curl_command_as_an_endpoint_of_the_selected_collection', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    choose(dialog, 'curl');
    paste(
      dialog,
      `curl -X POST https://api.test/users -H 'Content-Type: application/json' -d '{"a":1}'`,
    );
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submitEndpoint }));

    await screen.findByText(es.importer.results.endpoint('POST /users'));
    const saved = stores.data.getState().contents[collectionId].endpoints;
    expect(saved.map((endpoint) => endpoint.name)).toContain('POST /users');
  });

  it('should_create_a_collection_from_postman_and_list_the_warnings', async () => {
    const { stores } = await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, JSON.stringify(postmanCollection));
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submitCollection(5) }));

    await screen.findByText(es.importer.results.collection('Pagos API', 5));
    expect(screen.getByText(es.importer.warnings.scriptsNotConverted('Login'))).toBeInTheDocument();
    const names = stores.data.getState().collections.map((collection) => collection.name);
    expect(names).toContain('Pagos API');
  });

  it('should_offer_the_base_url_of_a_postman_environment_and_apply_it_when_accepted', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    choose(dialog, 'postmanEnvironment');
    paste(dialog, JSON.stringify(postmanEnvironment));
    expect(
      within(dialog).getByLabelText(es.importer.useBaseUrl('https://qa.api.pagos.test/v1')),
    ).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submitEnvironment }));

    await waitFor(() => {
      const environments = stores.data.getState().contents[collectionId].environments;
      expect(environments).toHaveLength(1);
    });
    expect(stores.data.getState().contents[collectionId].environments[0]).toMatchObject({
      name: 'QA',
      baseUrl: 'https://qa.api.pagos.test/v1',
    });
  });

  it('should_preview_the_folders_and_warn_before_importing_a_collection', async () => {
    await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, JSON.stringify(postmanCollection));

    expect(within(dialog).getByText(es.importer.willCreate)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(es.importer.collectionName)).toHaveValue('Pagos API');
    expect(
      within(dialog).getByText(es.importer.warnings.scriptsNotConverted('Login')),
    ).toBeInTheDocument();
  });

  it('should_name_the_new_collection_as_typed_in_the_preview', async () => {
    const { stores } = await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, JSON.stringify(postmanCollection));
    fireEvent.change(within(dialog).getByLabelText(es.importer.collectionName), {
      target: { value: 'Cobros' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submitCollection(5) }));

    await screen.findByText(es.importer.results.collection('Cobros', 5));
    const names = stores.data.getState().collections.map((collection) => collection.name);
    expect(names).toContain('Cobros');
  });

  it('should_explain_what_is_wrong_and_not_allow_importing_when_the_text_is_invalid', async () => {
    await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, '{not json');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(es.importer.failures.invalidJson);
    expect(within(dialog).getByRole('button', { name: es.importer.submit })).toBeDisabled();
  });
});
