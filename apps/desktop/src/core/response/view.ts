/** How a response is presented: its language, how much of it is shown and where its time went. */

const SLOW_RESPONSE_MS = 1000;
const MAX_SHOWN_LINES = 2000;
/** A minified body is a single enormous line, so length is limited too. */
const MAX_SHOWN_CHARACTERS = 200_000;

export type BodyLanguage = 'JSON' | 'HTML' | 'XML' | 'PDF' | 'text';

export function bodyLanguage(contentType: string | null): BodyLanguage {
  if (contentType === null) return 'text';
  if (contentType.endsWith('json')) return 'JSON';
  if (contentType === 'text/html') return 'HTML';
  if (contentType.endsWith('xml')) return 'XML';
  return contentType === 'application/pdf' ? 'PDF' : 'text';
}

export function isSlow(millis: number): boolean {
  return millis > SLOW_RESPONSE_MS;
}

export function shownPart(text: string): { text: string; truncated: boolean } {
  const lines = text.split('\n', MAX_SHOWN_LINES + 1);
  const head = lines.length > MAX_SHOWN_LINES ? lines.slice(0, MAX_SHOWN_LINES).join('\n') : text;
  const shown = head.slice(0, MAX_SHOWN_CHARACTERS);
  return { text: shown, truncated: shown.length < text.length };
}

const PREVIEW_POLICY = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">`;

/** Rendering a response must not run its scripts nor call anywhere. */
export function previewDocument(html: string): string {
  return PREVIEW_POLICY + html;
}

export interface TimingBar<Phase> {
  phase: Phase;
  ms: number;
  /** Where the bar starts and how long it is, as percentages of the total. */
  offset: number;
  width: number;
}

export function timingBars<Phase>(
  phases: readonly { phase: Phase; ms: number }[],
): TimingBar<Phase>[] {
  const total = phases.reduce((sum, timing) => sum + timing.ms, 0);
  let elapsed = 0;
  return phases.map(({ phase, ms }) => {
    const offset = total === 0 ? 0 : (elapsed / total) * 100;
    elapsed += ms;
    return { phase, ms, offset, width: total === 0 ? 0 : (ms / total) * 100 };
  });
}
