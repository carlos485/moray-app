import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';
import postmanCollection from '../../core/importers/__fixtures__/postman-collection.json';
import postmanEnvironment from '../../core/importers/__fixtures__/postman-environment.json';

async function openImportDialog() {
  fireEvent.click(screen.getByRole('button', { name: es.importer.open }));
  return screen.findByRole('dialog', { name: es.importer.title });
}

function choose(dialog: HTMLElement, label: string) {
  fireEvent.change(within(dialog).getByLabelText(es.importer.source), {
    target: { value: label },
  });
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
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submit }));

    await screen.findByText(es.importer.results.endpoint('POST /users'));
    const saved = stores.data.getState().contents[collectionId].endpoints;
    expect(saved.map((endpoint) => endpoint.name)).toContain('POST /users');
  });

  it('should_create_a_collection_from_postman_and_list_the_warnings', async () => {
    const { stores } = await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, JSON.stringify(postmanCollection));
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submit }));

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
    fireEvent.click(within(dialog).getByRole('button', { name: es.importer.submit }));

    await waitFor(() => {
      const environments = stores.data.getState().contents[collectionId].environments;
      expect(environments).toHaveLength(1);
    });
    expect(stores.data.getState().contents[collectionId].environments[0]).toMatchObject({
      name: 'QA',
      baseUrl: 'https://qa.api.pagos.test/v1',
    });
  });

  it('should_explain_what_is_wrong_and_not_allow_importing_when_the_text_is_invalid', async () => {
    await renderAppWithEndpoint();
    const dialog = await openImportDialog();

    paste(dialog, '{not json');

    expect(within(dialog).getByRole('alert')).toHaveTextContent(es.importer.failures.invalidJson);
    expect(within(dialog).getByRole('button', { name: es.importer.submit })).toBeDisabled();
  });
});
