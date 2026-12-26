import { EditorView } from '@codemirror/view';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';

const sendButton = () => screen.getByRole('button', { name: es.response.send });

function typeAtCursor(label: string, text: string) {
  const view = EditorView.findFromDOM(screen.getByRole('textbox', { name: label }));
  if (!view) throw new Error('No URL editor');
  act(() =>
    view.dispatch({
      changes: { from: view.state.doc.length, insert: text },
      selection: { anchor: view.state.doc.length + text.length },
      userEvent: 'input.type',
    }),
  );
  return view;
}

describe('path params', () => {
  it('should_complete_a_name_used_by_another_endpoint_with_tab', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, 'https://api.test/users/:userId');
    const source = stores.data.getState().contents[collectionId].drafts[0];
    await act(() => stores.data.getState().saveDrafts(collectionId, [source.endpointId]));
    await act(async () => {
      const id = await stores.data.getState().createEndpointDraft(collectionId, null, 'Nuevo');
      await stores.data.getState().saveDrafts(collectionId, [id]);
      await stores.workspace.getState().openEndpoint(collectionId, id);
    });

    const view = typeAtCursor(es.editor.url, '/orders/:us');
    expect(await screen.findByRole('listbox', { name: es.editor.pathMenu.title })).toBeVisible();
    fireEvent.keyDown(view.contentDOM, { key: 'Tab' });

    expect(view.state.doc.toString()).toBe('/orders/:userId');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('should_block_sending_until_every_segment_of_the_url_has_a_value', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    await renderAppWithEndpoint(http);

    typeIntoCodeInput(es.editor.url, 'https://api.test/users/:userId');

    expect(await screen.findByText(es.editor.params.missingValue)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();

    typeIntoCodeInput(es.editor.params.valueOf('userId'), '42');
    fireEvent.click(sendButton());

    await waitFor(() => expect(http.sent).toHaveLength(1));
    expect(http.sent[0].request.url).toBe('https://api.test/users/42');
  });

  it('should_drop_the_row_when_the_segment_leaves_the_url', async () => {
    await renderAppWithEndpoint();
    typeIntoCodeInput(es.editor.url, 'https://api.test/users/:userId');

    typeIntoCodeInput(es.editor.url, 'https://api.test/users');

    expect(await screen.findByText(es.editor.params.noPathParams)).toBeInTheDocument();
    expect(sendButton()).toBeEnabled();
  });
});
