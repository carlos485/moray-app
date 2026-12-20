import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';

async function sendWithPostScript(code: string) {
  const http = createFakeHttpClient();
  http.respondWith(
    httpResponse({
      headers: [
        { name: 'X-A', value: '1' },
        { name: 'X-B', value: '2' },
      ],
    }),
  );
  const rendered = await renderAppWithEndpoint(http);
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${es.editor.tabs.postScript}`) }));
  fireEvent.change(screen.getByRole('textbox', { name: es.editor.tabs.postScript }), {
    target: { value: code },
  });
  typeIntoCodeInput(es.editor.url, 'https://api.test/x');
  fireEvent.click(screen.getByRole('button', { name: es.response.send }));
  await screen.findByRole('tablist', { name: es.response.tabsLabel });
  return rendered;
}

describe('response summary details', () => {
  it('should_show_how_many_tests_passed_next_to_the_status', async () => {
    await sendWithPostScript(
      `moray.test('a', () => {}); moray.test('b', () => {}); moray.test('c', () => moray.expect(1).toBe(2));`,
    );

    expect(await screen.findByText(es.scripts.report.badge(2, 3))).toHaveClass(
      'text-method-delete',
    );
  });

  it('should_show_a_green_badge_when_every_test_passed', async () => {
    await sendWithPostScript(`moray.test('a', () => {});`);

    expect(await screen.findByText(es.scripts.report.badge(1, 1))).toHaveClass('text-ok');
  });

  it('should_count_the_headers_and_tests_on_their_tabs', async () => {
    await sendWithPostScript(`moray.test('a', () => {});`);

    const tabs = await screen.findByRole('tablist', { name: es.response.tabsLabel });

    await waitFor(() => expect(tabs).toHaveTextContent('Headers 2'));
    expect(tabs).toHaveTextContent('Tests 1/1');
  });

  it('should_say_which_auth_the_endpoint_inherits', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    await stores.data.getState().saveCollectionAuth(collectionId, {
      type: 'bearer',
      token: 'x',
    });

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: new RegExp(es.editor.tabs.auth) })).toHaveTextContent(
        es.editor.inheritedAuth(es.editor.auth.bearer),
      ),
    );
  });

  it('should_not_mention_inheritance_when_the_collection_has_no_auth', async () => {
    await renderAppWithEndpoint();

    expect(
      screen.getByRole('tab', { name: new RegExp(es.editor.tabs.auth) }),
    ).not.toHaveTextContent('(heredada');
  });
});
