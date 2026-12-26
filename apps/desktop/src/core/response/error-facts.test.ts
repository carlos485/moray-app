import { describe, expect, it } from 'vitest';
import { errorFacts, findSetter, hasTypedId, variableIn } from './error-facts';

describe('error facts', () => {
  it('should_name_the_fields_a_validation_error_points_at', () => {
    const body = '{"details":[{"field":"amount"},{"field":"currency"}]}';

    expect(errorFacts(400, [], body)).toEqual({
      kind: 'rejected',
      fields: ['amount', 'currency'],
      container: 'details',
    });
    expect(errorFacts(400, [], 'not json')).toMatchObject({ fields: [] });
  });

  it('should_say_a_token_expired_only_when_the_server_says_so', () => {
    expect(errorFacts(401, [], '{"error":"token expired"}')).toMatchObject({ expired: true });
    expect(errorFacts(401, [], '{}')).toMatchObject({ expired: false });
  });

  it('should_read_how_long_to_wait_and_the_limit', () => {
    const headers = [
      { name: 'Retry-After', value: '30' },
      { name: 'X-RateLimit-Limit', value: '100' },
    ];

    expect(errorFacts(429, headers, null)).toEqual({
      kind: 'rateLimited',
      retryAfterSeconds: 30,
      limit: 100,
    });
  });

  it('should_find_where_the_server_failed_and_how_to_report_it', () => {
    const body =
      'at java.base.Thread.run(Thread.java:1)\n at pe.pay.Discount.apply(Discount.java:88)';

    expect(errorFacts(500, [{ name: 'X-Request-Id', value: '9b2e' }], body)).toEqual({
      kind: 'serverError',
      traceFrame: 'Discount.java:88',
      requestId: { name: 'x-request-id', value: '9b2e' },
    });
  });

  it('should_recognize_a_gateway_answering_for_the_service', () => {
    expect(errorFacts(503, [], '<center>nginx</center>')).toMatchObject({ gateway: 'nginx' });
    expect(errorFacts(200, [], '')).toBeNull();
  });

  it('should_find_the_endpoint_that_saves_a_variable', () => {
    const endpoints = [{ postScript: '' }, { postScript: "moray.env.set('token', x)" }];

    expect(findSetter(endpoints, 'token')).toBe(endpoints[1]);
    expect(variableIn('Bearer {{ token }}')).toBe('token');
  });

  it('should_notice_an_id_typed_into_the_url', () => {
    expect(hasTypedId('https://a.test/v1/payments/pay_01JFX3Q8Z')).toBe(true);
    expect(hasTypedId('https://a.test/v1/payments')).toBe(false);
  });
});
