export const SETTINGS_PAGES = [
  'account',
  'appearance',
  'editor',
  'vault',
  'sync',
  'about',
] as const;

export type SettingsPage = (typeof SETTINGS_PAGES)[number];
