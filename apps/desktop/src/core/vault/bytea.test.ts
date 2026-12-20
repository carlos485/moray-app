import { describe, expect, it } from 'vitest';
import { base64ToByteaHex, byteaHexToBase64 } from './bytea';

describe('bytea conversion', () => {
  it('should_convert_base64_to_postgres_hex', () => {
    expect(base64ToByteaHex(btoa(String.fromCharCode(0, 1, 171, 255)))).toBe('\\x0001abff');
  });

  it('should_convert_postgres_hex_back_to_base64', () => {
    expect(byteaHexToBase64('\\x0001abff')).toBe(btoa(String.fromCharCode(0, 1, 171, 255)));
  });

  it('should_round_trip_arbitrary_bytes', () => {
    const base64 = btoa(
      String.fromCharCode(...Array.from({ length: 64 }, (_, index) => index * 4)),
    );

    expect(byteaHexToBase64(base64ToByteaHex(base64))).toBe(base64);
  });

  it('should_accept_hex_without_the_prefix', () => {
    expect(byteaHexToBase64('ff00')).toBe(btoa(String.fromCharCode(255, 0)));
  });
});
