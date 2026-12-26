import { describe, expect, it } from 'vitest';
import { ACCENT_PRESETS, MIN_CONTRAST, deriveAccent, type ResolvedTheme } from './accent';
import { contrastRatio, parseHex, toHex, type Rgb } from './color';
import {
  DEFAULT_SETTINGS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  TIMEOUT_MAX_SECONDS,
  normalizeSettings,
  resolveTheme,
  toSendOptions,
} from './settings';

describe('color helpers', () => {
  it('should_parse_short_and_long_hex_colors', () => {
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(parseHex('#3B6FD6')).toEqual([59, 111, 214]);
    expect(parseHex('blue')).toBeNull();
    expect(parseHex('#12345')).toBeNull();
  });

  it('should_round_trip_through_hex', () => {
    expect(toHex(parseHex('#3b6fd6') as Rgb)).toBe('#3b6fd6');
  });

  it('should_measure_the_extreme_contrasts', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0);
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBe(1);
  });
});

describe('deriveAccent', () => {
  const surfaces: Record<ResolvedTheme, string[]> = {
    light: ['#ffffff', '#f2f3f5', '#f7f8fa'],
    dark: ['#1e1f22', '#2b2d30', '#26282b'],
  };
  const samples = ['#ffff00', '#00ffff', '#ff69b4', '#3b6fd6', '#000000', '#ffffff', '#808080'];

  it.each(['light', 'dark'] as const)(
    'should_read_on_every_surface_of_the_%s_theme_whatever_color_was_chosen',
    (theme) => {
      for (const color of samples) {
        const derived = deriveAccent(color, theme);
        const accent = parseHex(derived?.accent ?? '') as Rgb;
        for (const surface of surfaces[theme]) {
          expect(contrastRatio(accent, parseHex(surface) as Rgb)).toBeGreaterThanOrEqual(
            MIN_CONTRAST,
          );
        }
      }
    },
  );

  it('should_pick_text_that_reads_on_the_accent_itself', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const color of samples) {
        const derived = deriveAccent(color, theme);
        const ratio = contrastRatio(
          parseHex(derived?.accent ?? '') as Rgb,
          parseHex(derived?.onAccent ?? '') as Rgb,
        );
        expect(ratio).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
    }
  });

  it('should_keep_a_color_that_already_reads_well', () => {
    expect(deriveAccent('#1a3a8a', 'light')?.accent).toBe('#1a3a8a');
  });

  it('should_adjust_a_color_that_is_too_pale_for_the_light_theme', () => {
    expect(deriveAccent('#ffff00', 'light')?.accent).not.toBe('#ffff00');
  });

  it('should_reject_a_value_that_is_not_a_color', () => {
    expect(deriveAccent('nope', 'light')).toBeNull();
  });

  it('should_offer_presets_that_are_valid_colors', () => {
    ACCENT_PRESETS.forEach((preset) => expect(parseHex(preset.color)).not.toBeNull());
  });
});

describe('normalizeSettings', () => {
  it('should_return_the_defaults_for_missing_or_garbage_input', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('x')).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ theme: 'neon', layout: 3, autosave: 'yes' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('should_keep_valid_values', () => {
    const settings = {
      theme: 'dark',
      accent: '#7a3fc2',
      fontSize: 14,
      layout: 'side-by-side',
      timeoutSeconds: 10,
      followRedirects: false,
      ignoreSslErrors: true,
      autosave: true,
      trustedHosts: [{ environmentId: 'e1', environmentName: 'qa', host: 'a.test' }],
    };

    expect(normalizeSettings(settings)).toEqual(settings);
    expect(normalizeSettings({ trustedHosts: [{ host: 1 }, null] }).trustedHosts).toEqual([]);
  });

  it('should_clamp_numbers_to_their_range', () => {
    const settings = normalizeSettings({ fontSize: 99, timeoutSeconds: -5 });

    expect(settings.fontSize).toBe(FONT_SIZE_MAX);
    expect(settings.timeoutSeconds).toBe(0);
    expect(normalizeSettings({ fontSize: 1 }).fontSize).toBe(FONT_SIZE_MIN);
    expect(normalizeSettings({ timeoutSeconds: 99999 }).timeoutSeconds).toBe(TIMEOUT_MAX_SECONDS);
  });

  it('should_drop_an_accent_that_is_not_a_color', () => {
    expect(normalizeSettings({ accent: 'red' }).accent).toBeNull();
  });
});

describe('theme and send options', () => {
  it('should_follow_the_system_only_in_system_mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('should_turn_settings_into_send_options_in_milliseconds', () => {
    expect(
      toSendOptions({ ...DEFAULT_SETTINGS, timeoutSeconds: 12, ignoreSslErrors: true }),
    ).toEqual({
      timeoutMs: 12000,
      followRedirects: true,
      ignoreSslErrors: true,
    });
  });
});
