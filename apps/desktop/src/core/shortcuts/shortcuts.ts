export type ShortcutId =
  | 'send'
  | 'save'
  | 'saveAll'
  | 'newEndpoint'
  | 'closeEndpoint'
  | 'closeCollection'
  | 'nextEndpoint'
  | 'previousEndpoint'
  | 'goToCollection'
  | 'openPicker'
  | 'focusUrl'
  | 'environments'
  | 'search'
  | 'settings';

export interface ShortcutDefinition {
  id: ShortcutId;
  /** `KeyboardEvent.key`, lower case. */
  key: string;
  shift: boolean;
}

/** SPEC §3.8. Every shortcut is Ctrl (or Cmd) plus the keys here. */
export const SHORTCUTS: ShortcutDefinition[] = [
  { id: 'send', key: 'enter', shift: false },
  { id: 'save', key: 's', shift: false },
  { id: 'saveAll', key: 's', shift: true },
  { id: 'newEndpoint', key: 'n', shift: false },
  { id: 'closeEndpoint', key: 'w', shift: false },
  { id: 'closeCollection', key: 'w', shift: true },
  { id: 'nextEndpoint', key: 'tab', shift: false },
  { id: 'previousEndpoint', key: 'tab', shift: true },
  { id: 'openPicker', key: 'o', shift: false },
  { id: 'openPicker', key: 't', shift: false },
  { id: 'focusUrl', key: 'l', shift: false },
  { id: 'environments', key: 'e', shift: false },
  { id: 'search', key: 'p', shift: false },
  { id: 'settings', key: ',', shift: false },
];

/** `Ctrl+1…9` are one family: the digit says which collection tab. */
export const COLLECTION_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export interface ShortcutMatch {
  id: ShortcutId;
  /** For `goToCollection`: the zero-based tab. */
  index?: number;
}

type KeyEventLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

export function matchShortcut(event: KeyEventLike): ShortcutMatch | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  if (!event.shiftKey && COLLECTION_DIGITS.includes(key)) {
    return { id: 'goToCollection', index: COLLECTION_DIGITS.indexOf(key) };
  }
  const found = SHORTCUTS.find(
    (shortcut) => shortcut.key === key && shortcut.shift === event.shiftKey,
  );
  return found ? { id: found.id } : null;
}

const KEY_LABELS: Record<string, string> = { enter: 'Enter', tab: 'Tab', ',': ',' };

export function shortcutKeys(definition: ShortcutDefinition): string {
  const key = KEY_LABELS[definition.key] ?? definition.key.toUpperCase();
  return ['Ctrl', ...(definition.shift ? ['Shift'] : []), key].join('+');
}

export const COLLECTION_SHORTCUT_KEYS = 'Ctrl+1…9';

/** `Ctrl+E` for a shortcut id, for hints next to the controls that share its action. */
export function shortcutLabel(id: ShortcutId): string {
  const definition = SHORTCUTS.find((shortcut) => shortcut.id === id);
  return definition ? shortcutKeys(definition) : '';
}
