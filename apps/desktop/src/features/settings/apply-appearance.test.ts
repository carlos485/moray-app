import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../core/settings/settings';
import { applyAppearance } from './apply-appearance';

describe('applyAppearance', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('html');
  });

  it('should_follow_the_system_theme_in_system_mode', () => {
    applyAppearance(root, DEFAULT_SETTINGS, true);
    expect(root.dataset.theme).toBe('dark');

    applyAppearance(root, DEFAULT_SETTINGS, false);
    expect(root.dataset.theme).toBe('light');
  });

  it('should_ignore_the_system_when_the_theme_is_chosen', () => {
    applyAppearance(root, { ...DEFAULT_SETTINGS, theme: 'light' }, true);

    expect(root.dataset.theme).toBe('light');
  });

  it('should_set_the_font_size_on_the_root', () => {
    applyAppearance(root, { ...DEFAULT_SETTINGS, fontSize: 14 }, false);

    expect(root.style.fontSize).toBe('14px');
  });

  it('should_set_an_accent_and_its_text_color_and_remove_them_when_cleared', () => {
    applyAppearance(root, { ...DEFAULT_SETTINGS, accent: '#7a3fc2' }, false);
    expect(root.style.getPropertyValue('--accent')).not.toBe('');
    expect(root.style.getPropertyValue('--on-accent')).not.toBe('');

    applyAppearance(root, { ...DEFAULT_SETTINGS, accent: null }, false);
    expect(root.style.getPropertyValue('--accent')).toBe('');
    expect(root.style.getPropertyValue('--on-accent')).toBe('');
  });

  it('should_derive_the_accent_for_the_resolved_theme', () => {
    applyAppearance(root, { ...DEFAULT_SETTINGS, accent: '#1a3a8a' }, true);
    const onDark = root.style.getPropertyValue('--accent');

    applyAppearance(root, { ...DEFAULT_SETTINGS, accent: '#1a3a8a' }, false);
    const onLight = root.style.getPropertyValue('--accent');

    expect(onLight).toBe('#1a3a8a');
    expect(onDark).not.toBe(onLight);
  });
});
