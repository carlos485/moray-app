const CREDENTIAL_WORDS = ['token', 'secret', 'password', 'pass', 'key', 'auth', 'credential'];

/** Names that look like credentials are secret by default (SPEC §5.5). */
export function looksLikeSecretName(name: string): boolean {
  const lowered = name.toLowerCase();
  return CREDENTIAL_WORDS.some((word) => lowered.includes(word));
}
