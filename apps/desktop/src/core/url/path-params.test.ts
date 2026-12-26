import { describe, expect, it } from 'vitest';
import {
  encodePathValue,
  missingPathParams,
  pathParamRows,
  prunePathParams,
  setPathParam,
} from './path-params';

const URL = '/customers/:customerId/orders/:orderId?x=1';
const STORED = [
  { name: 'orderId', value: 'ord_1' },
  { name: 'gone', value: 'old' },
];

describe('path params', () => {
  it('should_list_one_row_per_segment_in_url_order', () => {
    expect(pathParamRows(URL, STORED)).toEqual([
      { name: 'customerId', value: '' },
      { name: 'orderId', value: 'ord_1' },
    ]);
  });

  it('should_add_or_update_the_value_of_a_name', () => {
    expect(setPathParam(undefined, 'id', { value: '1' })).toEqual([{ name: 'id', value: '1' }]);
    expect(setPathParam(STORED, 'orderId', { description: 'd' })[0]).toEqual({
      name: 'orderId',
      value: 'ord_1',
      description: 'd',
    });
  });

  it('should_forget_values_of_segments_no_longer_in_the_url', () => {
    expect(prunePathParams(URL, STORED)).toEqual([STORED[0]]);
  });

  it('should_report_the_blank_ones', () => {
    expect(missingPathParams(URL, STORED)).toEqual(['customerId']);
    expect(missingPathParams('/health', STORED)).toEqual([]);
  });

  it('should_encode_what_would_break_the_path', () => {
    expect(encodePathValue('a b/c?d#e')).toBe('a%20b%2Fc%3Fd%23e');
    expect(encodePathValue('cus_8F-2.k')).toBe('cus_8F-2.k');
  });
});
