import packageInfo from '../../../package.json';
import { es } from '../../i18n/es';
import { SettingsSection } from './SettingsSection';

export function AboutSettings() {
  return (
    <SettingsSection title={es.settings.pages.about}>
      <p>
        {es.app.name} {packageInfo.version}
      </p>
    </SettingsSection>
  );
}
