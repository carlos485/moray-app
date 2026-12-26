import { DEFAULT_ENVIRONMENT_COLOR } from '../../core/collections/collection-color';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { createEnvironment } from '../../data/local/repositories/environments';
import { es } from '../../i18n/es';
import { createStores, type Stores } from '../../state/stores';
import { createMigratedDatabase } from '../../test/memory-database';

const BASE_URL = 'https://qa.api.empresa.com/v1';

interface Setup {
  stores: Stores;
  collectionId: string;
  endpointId: string;
}

async function renderEditor(options: { baseUrl?: string } = {}): Promise<Setup> {
  const database = await createMigratedDatabase();
  const stores = await createStores(database);
  const collectionId = await stores.data.getState().createCollection('Pagos');
  if (options.baseUrl) {
    await createEnvironment(database, {
      id: 'qa',
      collectionId,
      name: 'qa',
      baseUrl: options.baseUrl,
      color: DEFAULT_ENVIRONMENT_COLOR,
      auth: null,
      sortOrder: 0,
    });
    await stores.workspace.getState().setActiveEnvironment(collectionId, 'qa');
  }
  await stores.workspace.getState().openCollection(collectionId);
  const endpointId = await stores.data
    .getState()
    .createEndpointDraft(collectionId, null, es.sidebar.untitled);
  await stores.workspace.getState().openEndpoint(collectionId, endpointId);
  render(<App loadStores={() => Promise.resolve(stores)} />);
  await screen.findByRole('textbox', { name: es.editor.url });
  return { stores, collectionId, endpointId };
}

function typeInto(label: string, text: string) {
  const content = screen.getByRole('textbox', { name: label });
  const view = EditorView.findFromDOM(content);
  if (!view) throw new Error(`No CodeMirror view found for "${label}"`);
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
}

function currentDraft({ stores, collectionId }: Setup) {
  return stores.data.getState().contents[collectionId].drafts[0].endpoint;
}

describe('EndpointEditor', () => {
  it('should_show_base_url_as_fixed_prefix_when_active_environment_has_one', async () => {
    await renderEditor({ baseUrl: BASE_URL });

    expect(screen.getByTitle(es.editor.baseUrl(BASE_URL))).toHaveTextContent(BASE_URL);
  });

  it('should_not_show_base_url_chip_when_there_is_no_active_environment', async () => {
    await renderEditor();

    expect(screen.queryByTitle(es.editor.baseUrl(BASE_URL))).not.toBeInTheDocument();
  });

  it('should_mark_base_url_as_unused_when_url_is_absolute', async () => {
    await renderEditor({ baseUrl: BASE_URL });

    typeInto(es.editor.url, 'https://httpbin.org/get');

    expect(await screen.findByText(es.editor.baseUrlUnused)).toBeInTheDocument();
  });

  it('should_add_param_row_when_query_is_typed_in_url', async () => {
    const setup = await renderEditor();

    typeInto(es.editor.url, '/users?page=2');

    await waitFor(() => expect(currentDraft(setup).params).toHaveLength(1));
    expect(screen.getByRole('textbox', { name: `${es.editor.keyValue.key} 1` })).toHaveTextContent(
      'page',
    );
  });

  it('should_rewrite_url_when_param_is_added_from_params_tab', async () => {
    const setup = await renderEditor();
    fireEvent.click(screen.getByRole('button', { name: es.editor.keyValue.add }));

    typeInto(`${es.editor.keyValue.key} 1`, 'q');
    typeInto(`${es.editor.keyValue.value} 1`, 'abc');

    await waitFor(() => expect(currentDraft(setup).url).toBe('?q=abc'));
  });

  it('should_save_draft_when_ctrl_s_is_pressed', async () => {
    const setup = await renderEditor();
    typeInto(es.editor.url, '/users');

    fireEvent.keyDown(window, { key: 's', ctrlKey: true });

    await waitFor(() =>
      expect(setup.stores.data.getState().contents[setup.collectionId].endpoints[0].url).toBe(
        '/users',
      ),
    );
    expect(setup.stores.data.getState().contents[setup.collectionId].drafts).toEqual([]);
  });

  it('should_show_content_indicator_when_headers_exist', async () => {
    await renderEditor();
    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.headers }));
    fireEvent.click(screen.getByRole('button', { name: es.editor.keyValue.add }));

    typeInto(`${es.editor.keyValue.key} 1`, 'X-Id');

    const tab = screen.getByRole('tab', { name: new RegExp(es.editor.tabs.headers) });
    expect(await within(tab).findByLabelText(es.editor.hasContent)).toHaveTextContent('1');
  });

  it('should_offer_the_body_format_at_the_end_of_the_tab_row_only_on_the_body_tab', async () => {
    await renderEditor();
    expect(screen.queryByLabelText(es.editor.body.type)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.body }));
    fireEvent.change(screen.getByLabelText(es.editor.body.type), { target: { value: 'json' } });

    expect(screen.getByLabelText(es.editor.body.type)).toHaveValue('json');
    expect(screen.getByRole('textbox', { name: es.editor.body.content })).toBeInTheDocument();
  });

  it('should_number_the_lines_of_a_json_body', async () => {
    await renderEditor();
    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.body }));
    fireEvent.change(screen.getByLabelText(es.editor.body.type), { target: { value: 'json' } });

    const editor = screen.getByRole('textbox', { name: es.editor.body.content });

    expect(editor.closest('.cm-editor')?.querySelector('.cm-lineNumbers')).not.toBeNull();
  });

  it('should_enable_the_script_tabs_and_keep_what_is_typed_in_them', async () => {
    const { stores, endpointId, collectionId } = await renderEditor();

    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.preScript }));
    fireEvent.change(screen.getByRole('textbox', { name: es.editor.tabs.preScript }), {
      target: { value: "moray.log('hola')" },
    });

    const draft = stores.data
      .getState()
      .contents[collectionId].drafts.find((candidate) => candidate.endpointId === endpointId);
    expect(draft?.endpoint.preScript).toBe("moray.log('hola')");
    expect(screen.getByRole('tab', { name: new RegExp(es.editor.tabs.preScript) })).toBeEnabled();
  });

  it('should_show_where_auth_comes_from_when_endpoint_inherits_it', async () => {
    await renderEditor();

    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.auth }));

    expect(
      screen.getByText(new RegExp(es.editor.auth.inheritedFrom(es.editor.auth.sourceCollection))),
    ).toBeInTheDocument();
  });

  it('should_show_token_field_when_auth_type_is_bearer', async () => {
    await renderEditor();
    fireEvent.click(screen.getByRole('tab', { name: es.editor.tabs.auth }));

    fireEvent.change(screen.getByLabelText(es.editor.auth.type), { target: { value: 'bearer' } });

    expect(screen.getByRole('textbox', { name: es.editor.auth.token })).toBeInTheDocument();
  });

  it('should_explain_why_when_curl_cannot_be_built_from_a_relative_url', async () => {
    await renderEditor();
    typeInto(es.editor.url, '/users');

    fireEvent.click(screen.getByRole('button', { name: es.editor.copyCurl }));

    expect(await screen.findByText(es.editor.curlRelativeUrl)).toBeInTheDocument();
  });
});
