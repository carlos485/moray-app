import type { ProtectedVariable } from '../../data/local/repositories/protected-variables';

export const SETTINGS_PAGES = [
  'account',
  'appearance',
  'editor',
  'vault',
  'sync',
  'about',
] as const;

export type SettingsPage = (typeof SETTINGS_PAGES)[number];

export interface SettingsPageProps {
  onGoToVariable: (variable: ProtectedVariable) => void;
}
