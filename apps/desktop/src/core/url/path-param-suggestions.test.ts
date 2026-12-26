import { describe, expect, it } from 'vitest';
import { pathParamTrigger, suggestPathParams } from './path-param-suggestions';

const ENDPOINTS = [
  { id: 'current', name: 'Current', url: '/x/:custom' },
  { id: 'a', name: 'Orders', url: '/customers/:customerId/orders' },
  { id: 'b', name: 'Get', url: '/customers/:customerId' },
  { id: 'c', name: 'Pay', url: '/pay/:customerCode' },
];

describe('path param suggestions', () => {
  it('should_trigger_only_while_writing_a_name_at_the_start_of_a_segment', () => {
    expect(pathParamTrigger('/a/:cu/b', 6)).toEqual({ from: 3, typed: 'cu' });
    expect(pathParamTrigger('/a:cu', 5)).toBeNull();
    expect(pathParamTrigger('/a?x=/:cu', 9)).toBeNull();
    expect(pathParamTrigger('/a/:cust', 6)).toBeNull();
  });

  it('should_offer_what_other_endpoints_use_the_most_used_first', () => {
    const url = '/customers/:cust';

    expect(suggestPathParams(ENDPOINTS, 'current', url, { from: 11, typed: 'cust' })).toEqual([
      { name: 'customerId', endpointCount: 2, endpointName: 'Orders' },
      { name: 'customerCode', endpointCount: 1, endpointName: 'Pay' },
    ]);
  });

  it('should_not_offer_a_name_the_url_already_has', () => {
    const url = '/:customerId/:';

    const offered = suggestPathParams(ENDPOINTS, 'current', url, { from: 13, typed: '' });

    expect(offered.map((suggestion) => suggestion.name)).not.toContain('customerId');
  });
});
