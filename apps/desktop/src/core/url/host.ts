/** `host:port` of a URL, or the text itself when it cannot be read as one. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
