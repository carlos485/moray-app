import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';

const sendButton = () => screen.getByRole('button', { name: es.response.send });

describe('path params', () => {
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
