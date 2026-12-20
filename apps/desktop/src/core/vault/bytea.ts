const HEX_PREFIX = '\\x';
const HEX_RADIX = 16;
const BYTE_HEX_LENGTH = 2;

/** Postgres `bytea` as PostgREST sends and accepts it: `\x` followed by hex digits. */
export function base64ToByteaHex(base64: string): string {
  const bytes = atob(base64);
  let hex = HEX_PREFIX;
  for (let index = 0; index < bytes.length; index += 1) {
    hex += bytes.charCodeAt(index).toString(HEX_RADIX).padStart(BYTE_HEX_LENGTH, '0');
  }
  return hex;
}

export function byteaHexToBase64(hex: string): string {
  const digits = hex.startsWith(HEX_PREFIX) ? hex.slice(HEX_PREFIX.length) : hex;
  let bytes = '';
  for (let index = 0; index < digits.length; index += BYTE_HEX_LENGTH) {
    bytes += String.fromCharCode(parseInt(digits.slice(index, index + BYTE_HEX_LENGTH), HEX_RADIX));
  }
  return btoa(bytes);
}
