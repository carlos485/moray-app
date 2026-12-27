import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { HttpFailure, HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint, typeIntoCodeInput } from '../../test/app-fixtures';
import { createFakeHttpClient, httpResponse } from '../../test/fake-http-client';

const URL = 'https://api.com/users';

async function renderAndSend(response: HttpResponse | HttpFailure = httpResponse(), url = URL) {
  const http = createFakeHttpClient();
  http.respondWith(response);
  const app = await renderAppWithEndpoint(http);
  typeIntoCodeInput(es.editor.url, url);
  fireEvent.click(screen.getByRole('button', { name: es.response.send }));
  return app;
}

/** The editor has its own Headers tab and cURL button, so response queries stay inside the panel. */
function responsePanel() {
  return within(screen.getByRole('region', { name: es.response.panel }));
}

function openTab(name: string) {
  fireEvent.click(responsePanel().getByRole('tab', { name }));
}

/** The body is split in colored pieces, so its text is read from the whole block. */
const bodyText = () => document.querySelector('pre')?.textContent;

describe('sending a request', () => {
  it('should_show_status_time_and_size_when_the_response_arrives', async () => {
    await renderAndSend(
      httpResponse({ status: 201, statusText: 'Created', timeMs: 120, size: 2048 }),
    );

    const summary = await screen.findByLabelText(es.response.panel, { selector: 'p' });
    expect(summary).toHaveTextContent('201 Created');
    expect(summary).toHaveTextContent('120 ms');
    expect(summary).toHaveTextContent('2.0 KB');
  });

  it('should_show_the_json_body_formatted_by_default', async () => {
    await renderAndSend(httpResponse({ bodyText: '{"a":1}' }));

    await waitFor(() => expect(bodyText()).toContain('"a": 1'));
  });

  it('should_color_json_keys_strings_and_numbers_apart', async () => {
    await renderAndSend(httpResponse({ bodyText: '{"name":"ana","age":3}' }));

    expect((await screen.findByText('"name"')).parentElement).toHaveClass('text-syn-key');
    expect(screen.getByText('"ana"').parentElement).toHaveClass('text-syn-str');
    expect(screen.getByText('3').parentElement).toHaveClass('text-syn-num');
  });

  it('should_send_when_ctrl_enter_is_pressed', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    await renderAppWithEndpoint(http);
    typeIntoCodeInput(es.editor.url, URL);

    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });

    await waitFor(() => expect(http.sent).toHaveLength(1));
  });

  it('should_send_the_draft_the_user_sees_without_saving_it', async () => {
    const { http, stores, collectionId } = await renderAndSend();

    await waitFor(() => expect(http.sent[0].request.url).toBe(URL));
    expect(stores.data.getState().contents[collectionId].endpoints).toEqual([]);
  });

  it('should_offer_cancel_while_the_request_is_in_flight_and_report_the_cancellation', async () => {
    const http = createFakeHttpClient();
    await renderAppWithEndpoint(http);
    typeIntoCodeInput(es.editor.url, URL);
    fireEvent.click(screen.getByRole('button', { name: es.response.send }));
    await waitFor(() => expect(http.pending).toHaveLength(1));

    fireEvent.click(await screen.findByRole('button', { name: es.response.cancel }));

    expect(await screen.findByRole('alert')).toHaveTextContent(es.response.cancelledView.badge);
    expect(screen.getByRole('button', { name: es.response.send })).toBeInTheDocument();
  });
});

describe('a request in flight', () => {
  it('should_cancel_with_escape_and_go_back_to_the_previous_response', async () => {
    const http = createFakeHttpClient();
    await renderAppWithEndpoint(http);
    typeIntoCodeInput(es.editor.url, URL);
    fireEvent.click(screen.getByRole('button', { name: es.response.send }));
    await waitFor(() => expect(http.pending).toHaveLength(1));
    http.pending[0].resolve(httpResponse({ status: 201, statusText: 'Created' }));
    fireEvent.click(await screen.findByRole('button', { name: es.response.send }));
    await waitFor(() => expect(http.pending).toHaveLength(2));
    act(() => http.pending[1].reportPhase({ phase: 'connect', ms: 38 }));
    expect(responsePanel().getByText('38 ms')).toBeInTheDocument();
    expect(document.querySelector('.animate-sweep')).not.toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    const previous = es.response.cancelledView.restore(201, { unit: 'seconds', value: 0 });
    fireEvent.click(await screen.findByRole('button', { name: previous }));

    expect(await screen.findByText('201 Created')).toBeInTheDocument();
  });
});

describe('no response', () => {
  it('should_trust_a_certificate_only_for_that_host_and_environment', async () => {
    const http = createFakeHttpClient();
    http.respondWith({ kind: 'network', cause: 'certificate', message: 'untrusted' });
    const { stores, collectionId } = await renderAppWithEndpoint(http);
    const qa = await stores.data.getState().createEnvironment(collectionId, 'qa');
    await stores.workspace.getState().setActiveEnvironment(collectionId, qa);
    typeIntoCodeInput(es.editor.url, URL);
    fireEvent.click(screen.getByRole('button', { name: es.response.send }));

    fireEvent.click(await screen.findByRole('button', { name: es.response.trust.action('qa') }));
    fireEvent.click(screen.getByRole('button', { name: es.response.trust.confirm }));

    await waitFor(() => expect(http.sent).toHaveLength(2));
    expect(http.sent[0].options.ignoreSslErrors).toBe(false);
    expect(http.sent[1].options).toMatchObject({ ignoreSslErrors: true, keepToFirstHost: true });
    expect(stores.settings.getState().settings.trustedHosts).toEqual([
      { environmentId: qa, environmentName: 'qa', host: 'api.com' },
    ]);
  });
});

describe('help on error responses', () => {
  const advice = () =>
    within(screen.getByRole('complementary', { name: es.response.advice.panel }));

  it('should_list_the_rejected_fields_and_jump_to_the_failed_tab', async () => {
    await renderAndSend(
      httpResponse({ status: 400, bodyText: '{"details":[{"field":"amount"}]}' }),
    );
    await screen.findByRole('complementary', { name: es.response.advice.panel });

    expect(
      advice().getByText(es.response.advice.rejected.fields(['amount'], 'details')),
    ).toBeVisible();
  });

  it('should_resend_once_the_wait_the_server_asked_for_is_over', async () => {
    const { http } = await renderAndSend(
      httpResponse({ status: 429, headers: [{ name: 'Retry-After', value: '1' }] }),
    );

    fireEvent.click(
      await screen.findByRole('button', { name: es.response.advice.rateLimited.resendIn(1) }),
    );

    await waitFor(() => expect(http.sent).toHaveLength(2), { timeout: 3000 });
  });
});

describe('notices', () => {
  it('should_explain_the_timeout_and_what_to_do', async () => {
    await renderAndSend({ kind: 'timeout' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      es.response.noResponse.timeout.unreached,
    );
    expect(
      screen.getByRole('button', { name: es.response.noResponse.timeout.waitLonger }),
    ).toBeInTheDocument();
  });

  it('should_report_a_network_error_with_its_cause', async () => {
    await renderAndSend({ kind: 'network', cause: 'other', message: 'dns failure' });

    expect(await screen.findByRole('alert')).toHaveTextContent('dns failure');
  });

  it('should_not_send_and_explain_when_the_url_is_relative_without_base_url', async () => {
    const { http } = await renderAndSend(httpResponse(), '/users');

    expect(await screen.findByRole('alert')).toHaveTextContent(es.response.notices.relativeUrl);
    expect(http.sent).toEqual([]);
  });

  it('should_not_send_and_list_the_variables_that_are_not_defined', async () => {
    const { http } = await renderAndSend(httpResponse(), 'https://api.com/{{ghost}}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      es.response.notices.unresolved(['ghost']),
    );
    expect(http.sent).toEqual([]);
  });
});

describe('response tabs', () => {
  it('should_list_the_response_headers', async () => {
    await renderAndSend(
      httpResponse({ headers: [{ name: 'X-Request-Id', value: 'abc-123' }], bodyText: 'hi' }),
    );
    await responsePanel().findByRole('tab', { name: es.response.tabs.headers });

    openTab(es.response.tabs.headers);

    expect(screen.getByText('X-Request-Id:')).toBeInTheDocument();
    expect(screen.getByText('abc-123')).toBeInTheDocument();
  });

  it('should_show_the_final_request_with_variables_resolved_in_the_sent_tab', async () => {
    const { stores, collectionId } = await renderAndSend(httpResponse(), 'https://api.com/{{id}}');
    await stores.data.getState().saveVariable({
      id: 'v1',
      collectionId,
      environmentId: null,
      key: 'id',
      value: '42',
      isSecret: false,
      isProtected: false,
      enabled: true,
    });
    fireEvent.click(screen.getByRole('button', { name: es.response.send }));
    await screen.findByRole('tab', { name: es.response.tabs.sent });

    openTab(es.response.tabs.sent);

    expect(await screen.findByText('GET https://api.com/42')).toBeInTheDocument();
    expect(
      responsePanel().getByRole('button', { name: es.response.sent.copyCurl }),
    ).toBeInTheDocument();
  });

  it('should_switch_to_raw_text_when_raw_mode_is_chosen', async () => {
    await renderAndSend(httpResponse({ bodyText: '{"a":1}' }));
    await waitFor(() => expect(bodyText()).toContain('"a": 1'));

    fireEvent.click(screen.getByRole('button', { name: es.response.body.raw }));

    expect(bodyText()).toBe('{"a":1}');
  });

  it('should_count_matches_when_searching_the_body', async () => {
    await renderAndSend(httpResponse({ headers: [], bodyText: 'ana y ana' }));
    await screen.findByText('ana y ana');

    fireEvent.click(screen.getByRole('button', { name: es.response.body.find }));
    fireEvent.change(screen.getByLabelText(es.response.body.search), { target: { value: 'ana' } });

    expect(screen.getByRole('status', { name: '' })).toHaveTextContent(es.response.body.matches(2));
  });

  it('should_report_type_and_size_when_the_body_is_binary', async () => {
    await renderAndSend(
      httpResponse({
        headers: [{ name: 'Content-Type', value: 'image/png' }],
        bodyText: null,
        size: 2048,
      }),
    );

    expect(await screen.findByText('image/png · 2.0 KB')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: es.response.body.save })).toBeInTheDocument();
  });

  it('should_show_only_the_start_of_a_large_body_until_asked_for_all', async () => {
    const bodyText = Array.from({ length: 2500 }, (_, line) => `line ${line}`).join('\n');
    await renderAndSend(httpResponse({ headers: [], bodyText }));

    fireEvent.click(await screen.findByRole('button', { name: es.response.body.showAll }));

    expect(document.querySelector('pre')?.textContent).toContain('line 2499');
  });

  it('should_show_how_long_each_phase_took', async () => {
    await renderAndSend(
      httpResponse({ phases: [{ phase: 'dns', ms: 12 }], serverAddress: '10.0.0.1:443' }),
    );
    await screen.findByRole('tab', { name: es.response.tabs.timings });

    openTab(es.response.tabs.timings);

    expect(responsePanel().getByText(es.response.timings.phases.dns)).toBeInTheDocument();
    expect(responsePanel().getByText(es.response.timings.server('10.0.0.1:443'))).toBeVisible();
  });
});

describe('response per endpoint', () => {
  it('should_keep_the_response_when_switching_to_another_endpoint_and_back', async () => {
    const { stores, collectionId, endpointId } = await renderAndSend();
    await screen.findByRole('tab', { name: es.response.tabs.body });
    const otherId = await stores.data
      .getState()
      .createEndpointDraft(collectionId, null, es.sidebar.untitled);
    await stores.workspace.getState().openEndpoint(collectionId, otherId);
    expect(await screen.findByText(es.response.idleView.title)).toBeInTheDocument();

    await stores.workspace.getState().selectEndpoint(collectionId, endpointId);

    expect(await screen.findByRole('tab', { name: es.response.tabs.body })).toBeInTheDocument();
  });
});

describe('panel divider', () => {
  it('should_resize_the_panel_with_the_arrow_keys', async () => {
    await renderAppWithEndpoint();
    const divider = screen.getByRole('separator', { name: es.response.resize });
    const before = Number(divider.getAttribute('aria-valuenow'));

    fireEvent.keyDown(divider, { key: 'ArrowUp' });

    expect(Number(divider.getAttribute('aria-valuenow'))).toBeLessThan(before);
  });

  it('should_keep_the_divider_within_its_limits', async () => {
    await renderAppWithEndpoint();
    const divider = screen.getByRole('separator', { name: es.response.resize });

    for (let press = 0; press < 20; press += 1) fireEvent.keyDown(divider, { key: 'ArrowUp' });

    expect(Number(divider.getAttribute('aria-valuenow'))).toBe(
      Number(divider.getAttribute('aria-valuemin')),
    );
  });
});

describe('phase 1 validation: environments with different base URL', () => {
  it('should_show_the_url_of_the_active_environment_in_the_sent_tab', async () => {
    const http = createFakeHttpClient();
    http.respondWith(httpResponse());
    const { stores, collectionId } = await renderAppWithEndpoint(http);
    const qa = await stores.data.getState().createEnvironment(collectionId, 'qa');
    const prod = await stores.data.getState().createEnvironment(collectionId, 'prod');
    const environments = stores.data.getState().contents[collectionId].environments;
    await stores.data.getState().saveEnvironment({
      ...environments.find((item) => item.id === qa)!,
      baseUrl: 'https://qa.api.com/v1',
    });
    await stores.data.getState().saveEnvironment({
      ...environments.find((item) => item.id === prod)!,
      baseUrl: 'https://api.com/v1',
    });
    typeIntoCodeInput(es.editor.url, '/users');

    for (const [environmentId, expectedUrl] of [
      [qa, 'https://qa.api.com/v1/users'],
      [prod, 'https://api.com/v1/users'],
    ]) {
      await stores.workspace.getState().setActiveEnvironment(collectionId, environmentId);
      fireEvent.click(screen.getByRole('button', { name: es.response.send }));
      await screen.findByRole('tab', { name: es.response.tabs.sent });
      openTab(es.response.tabs.sent);

      expect(await screen.findByText(`GET ${expectedUrl}`)).toBeInTheDocument();
    }
    expect(within(document.body).queryByRole('alert')).not.toBeInTheDocument();
  });
});
