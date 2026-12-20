import { describe, expect, it } from 'vitest';
import { SHORTCUTS, matchShortcut, shortcutKeys } from './shortcuts';

const press = (key: string, modifiers: Partial<KeyboardEvent> = {}) =>
  matchShortcut({
    key,
    ctrlKey: true,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...modifiers,
  });

describe('matchShortcut', () => {
  it.each([
    ['Enter', {}, 'send'],
    ['s', {}, 'save'],
    ['S', { shiftKey: true }, 'saveAll'],
    ['n', {}, 'newEndpoint'],
    ['w', {}, 'closeEndpoint'],
    ['W', { shiftKey: true }, 'closeCollection'],
    ['Tab', {}, 'nextEndpoint'],
    ['Tab', { shiftKey: true }, 'previousEndpoint'],
    ['o', {}, 'openPicker'],
    ['l', {}, 'focusUrl'],
    ['e', {}, 'environments'],
    ['p', {}, 'search'],
    [',', {}, 'settings'],
  ])('should_map_ctrl_%s_to_its_action', (key, modifiers, id) => {
    expect(press(key, modifiers)).toEqual({ id });
  });

  it('should_go_to_the_collection_tab_named_by_the_digit', () => {
    expect(press('1')).toEqual({ id: 'goToCollection', index: 0 });
    expect(press('9')).toEqual({ id: 'goToCollection', index: 8 });
    expect(press('0')).toBeNull();
  });

  it('should_accept_cmd_in_place_of_ctrl', () => {
    expect(press('s', { ctrlKey: false, metaKey: true })).toEqual({ id: 'save' });
  });

  it('should_ignore_keys_without_ctrl_or_with_alt', () => {
    expect(press('s', { ctrlKey: false })).toBeNull();
    expect(press('s', { altKey: true })).toBeNull();
  });

  it('should_ignore_unknown_combinations', () => {
    expect(press('q')).toBeNull();
    expect(press('1', { shiftKey: true })).toBeNull();
  });

  it('should_have_a_unique_key_combination_per_action', () => {
    const combinations = SHORTCUTS.map((shortcut) => `${shortcut.key}:${shortcut.shift}`);

    expect(new Set(combinations).size).toBe(SHORTCUTS.length);
  });
});

describe('shortcutKeys', () => {
  it('should_write_the_keys_as_users_read_them', () => {
    const find = (id: string) => SHORTCUTS.find((shortcut) => shortcut.id === id)!;

    expect(shortcutKeys(find('send'))).toBe('Ctrl+Enter');
    expect(shortcutKeys(find('saveAll'))).toBe('Ctrl+Shift+S');
    expect(shortcutKeys(find('settings'))).toBe('Ctrl+,');
    expect(shortcutKeys(find('nextEndpoint'))).toBe('Ctrl+Tab');
  });
});
