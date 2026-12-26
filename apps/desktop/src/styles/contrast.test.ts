import { describe, expect, it } from 'vitest';
import { MIN_CONTRAST } from '../core/settings/accent';
import { contrastRatio, parseHex, type Rgb } from '../core/settings/color';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';

// The Tailwind plugin rewrites `?raw` CSS, so the source file is read as it is on disk.
const stylesheet = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf-8');

type Tokens = Record<string, string>;

function declarations(block: string): Tokens {
  const tokens: Tokens = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
    tokens[name] = value;
  }
  return tokens;
}

function themeTokens(): { light: Tokens; dark: Tokens } {
  const light = /:root\s*\{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
  const dark = /:root\[data-theme='dark'\]\s*\{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
  return { light: declarations(light), dark: { ...declarations(light), ...declarations(dark) } };
}

const { light, dark } = themeTokens();
const THEMES = { light, dark } as const;

const SURFACES = ['bg', 'bar', 'sidebar', 'field', 'pop'];
const SELECTED_SURFACES = ['sel', 'selsoft'];
const READING_TEXT = ['fg', 'fg-muted'];
const COLORED_TEXT = ['accent', 'ok', 'warn'];
const METHODS = ['method-get', 'method-post', 'method-put', 'method-delete', 'method-patch'];
const CODE_TEXT = ['syn-key', 'syn-str', 'syn-num', 'gutter', 'pv'];
const CODE_SURFACES = ['bg', 'field'];

function ratio(tokens: Tokens, text: string, surface: string): number {
  return contrastRatio(parseHex(tokens[text]) as Rgb, parseHex(tokens[surface]) as Rgb);
}

describe.each(Object.entries(THEMES))(
  'text contrast in the %s theme (SPEC: 4.5:1 minimum)',
  (_name, tokens) => {
    it('should_define_every_token_the_design_uses', () => {
      for (const token of [
        ...SURFACES,
        ...SELECTED_SURFACES,
        ...READING_TEXT,
        ...COLORED_TEXT,
        ...METHODS,
      ]) {
        expect(tokens[token], token).toBeDefined();
      }
    });

    it.each(READING_TEXT)('should_read_%s_on_every_surface_and_selected_row', (text) => {
      for (const surface of [...SURFACES, ...SELECTED_SURFACES]) {
        expect(ratio(tokens, text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    it.each(COLORED_TEXT)('should_read_%s_text_on_every_surface', (text) => {
      for (const surface of SURFACES) {
        expect(ratio(tokens, text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    it.each(METHODS)('should_read_%s_on_the_surfaces_a_method_name_sits_on', (text) => {
      for (const surface of ['bg', 'sidebar', 'sel', 'selsoft']) {
        expect(ratio(tokens, text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    it.each(CODE_TEXT)('should_read_%s_on_the_code_surfaces', (text) => {
      for (const surface of CODE_SURFACES) {
        expect(ratio(tokens, text, surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(
          MIN_CONTRAST,
        );
      }
    });

    it('should_read_text_on_the_accent_button', () => {
      expect(ratio(tokens, 'on-accent', 'accent')).toBeGreaterThanOrEqual(MIN_CONTRAST);
    });
  },
);
