/** «carlos.perez@…» → «Carlos»: the first word of the part before the @. */
export function nameFromEmail(email: string | undefined): string | null {
  const local = email?.split('@')[0].split(/[._-]/)[0];
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : null;
}
