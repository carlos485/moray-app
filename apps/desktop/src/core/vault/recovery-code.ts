/** The shape of the code Rust issues: six groups of Crockford base32 (SPEC §5.6). */
export const RECOVERY_GROUP_COUNT = 6;
export const RECOVERY_GROUP_LENGTH = 4;

const SEPARATORS = /[\s-]/g;
/** `I`, `L` and `O` are accepted as the digits they look like. */
const COMPLETE_CODE = new RegExp(`^[0-9A-TV-Z]{${RECOVERY_GROUP_COUNT * RECOVERY_GROUP_LENGTH}}$`);

function compact(text: string): string {
  return text.replace(SEPARATORS, '').toUpperCase();
}

/** Spreads a typed or pasted code over the boxes; what does not fit is dropped. */
export function splitRecoveryCode(text: string): string[] {
  const characters = compact(text);
  return Array.from({ length: RECOVERY_GROUP_COUNT }, (_, index) =>
    characters.slice(index * RECOVERY_GROUP_LENGTH, (index + 1) * RECOVERY_GROUP_LENGTH),
  );
}

/** Only the format: whether it opens the vault is known after trying it. */
export function isCompleteRecoveryCode(text: string): boolean {
  return COMPLETE_CODE.test(compact(text));
}
