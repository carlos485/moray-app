import { describe, expect, it } from 'vitest';
import { bodyLanguage, previewDocument, shownPart, timingBars } from './view';

describe('response view', () => {
  it('should_name_the_language_of_the_body', () => {
    expect(bodyLanguage('application/problem+json')).toBe('JSON');
    expect(bodyLanguage('text/html')).toBe('HTML');
    expect(bodyLanguage('application/pdf')).toBe('PDF');
    expect(bodyLanguage(null)).toBe('text');
  });

  it('should_show_only_the_start_of_a_large_body', () => {
    const lines = Array.from({ length: 2001 }, (_, index) => String(index)).join('\n');

    expect(shownPart(lines).truncated).toBe(true);
    expect(shownPart(lines).text.split('\n')).toHaveLength(2000);
    expect(shownPart('x'.repeat(200_001)).text).toHaveLength(200_000);
    expect(shownPart('short')).toEqual({ text: 'short', truncated: false });
  });

  it('should_forbid_the_preview_to_load_anything', () => {
    expect(previewDocument('<img src="https://t.test">')).toContain("default-src 'none'");
  });

  it('should_place_each_phase_after_the_previous_one', () => {
    expect(
      timingBars([
        { phase: 'dns', ms: 25 },
        { phase: 'wait', ms: 75 },
      ]),
    ).toEqual([
      { phase: 'dns', ms: 25, offset: 0, width: 25 },
      { phase: 'wait', ms: 75, offset: 25, width: 75 },
    ]);
    expect(timingBars([{ phase: 'wait', ms: 0 }])[0].width).toBe(0);
  });
});
