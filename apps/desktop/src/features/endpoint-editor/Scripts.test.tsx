import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';

async function writeScript(tab: string, code: string) {
  fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${tab}`) }));
  fireEvent.change(screen.getByRole('textbox', { name: tab }), { target: { value: code } });
}

async function sendRequest() {
  typeIntoCodeInput(es.editor.url, 'https://api.test/users');
  fireEvent.click(screen.getByRole('button', { name: es.response.send }));
}

describe('scripts in the editor and the response panel', () => {
  it('should_show_each_test_result_in_the_tests_tab_after_sending', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse({ status: 201, bodyText: '{"id":1}' }));
    await renderAppWithEndpoint(http);
    await writeScript(
      es.editor.tabs.postScript,
      `moray.test('crea', () => moray.expect(moray.response.status).toBe(201));
       moray.test('falla', () => moray.expect(1).toBe(2));`,
    );

    await sendRequest();
    fireEvent.click(await screen.findByRole('tab', { name: es.response.tabs.tests }));

    expect(await screen.findByText(es.scripts.report.summary(1, 2))).toBeInTheDocument();
    expect(screen.getByText('crea')).toBeInTheDocument();
    expect(screen.getByText('Se esperaba que 1 fuera 2')).toBeInTheDocument();
  });

  it('should_show_what_the_scripts_logged_in_the_console_tab', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    await renderAppWithEndpoint(http);
    await writeScript(es.editor.tabs.postScript, `moray.log('estado', moray.response.status)`);

    await sendRequest();
    fireEvent.click(await screen.findByRole('tab', { name: es.response.tabs.console }));

    expect(await screen.findByText('estado 200')).toBeInTheDocument();
  });

  it('should_explain_that_the_pre_script_failed_and_not_send_anything', async () => {
    const http = createFakeHttpClient();
    await renderAppWithEndpoint(http);
    await writeScript(es.editor.tabs.preScript, `throw new Error('falta el token')`);

    await sendRequest();

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/falta el token/)).toBeInTheDocument();
    expect(http.sent).toEqual([]);
  });

  it('should_tell_the_user_there_are_no_tests_when_none_were_declared', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    await renderAppWithEndpoint(http);

    await sendRequest();
    fireEvent.click(await screen.findByRole('tab', { name: es.response.tabs.tests }));

    expect(await screen.findByText(es.scripts.report.noTests)).toBeInTheDocument();
  });
});
