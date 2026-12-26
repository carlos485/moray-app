import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { es } from '../../i18n/es';
import { renderAppWithEndpoint } from '../../test/app-fixtures';
import packageInfo from '../../../package.json';

describe('window chrome', () => {
  it('should_show_the_logo_in_the_top_bar', async () => {
    await renderAppWithEndpoint();

    const header = screen.getByRole('banner');

    expect(within(header).getByRole('img', { name: es.app.name })).toBeInTheDocument();
  });

  it('should_open_the_environments_and_variables_panels_from_the_rail', async () => {
    await renderAppWithEndpoint();
    const rail = screen.getByRole('navigation', { name: es.rail.label });

    fireEvent.click(within(rail).getByRole('button', { name: es.sidebar.environments }));
    expect(
      await screen.findByRole('dialog', { name: es.environments.windowTitle('Pagos') }),
    ).toBeVisible();
  });

  it('should_keep_the_share_button_of_the_rail_disabled_until_sharing_exists', async () => {
    await renderAppWithEndpoint();
    const rail = screen.getByRole('navigation', { name: es.rail.label });

    expect(within(rail).getByRole('button', { name: es.rail.share })).toBeDisabled();
  });

  it('should_show_the_encoding_and_version_in_the_status_bar', async () => {
    await renderAppWithEndpoint();

    const footer = screen.getByRole('contentinfo');

    expect(footer).toHaveTextContent('UTF-8');
    expect(footer).toHaveTextContent(`${es.app.name} ${packageInfo.version}`);
  });

  it('should_show_the_active_environment_and_its_base_url_in_the_status_bar', async () => {
    const { stores, collectionId } = await renderAppWithEndpoint();
    const environmentId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    const content = stores.data.getState().contents[collectionId];
    await stores.data.getState().saveEnvironment({
      ...content.environments.find((candidate) => candidate.id === environmentId)!,
      baseUrl: 'https://qa.api.test/v1',
    });
    await stores.workspace.getState().setActiveEnvironment(collectionId, environmentId);

    await waitFor(() =>
      expect(screen.getByRole('contentinfo')).toHaveTextContent('qa · https://qa.api.test/v1'),
    );
  });

  it('should_list_custom_variables_import_and_settings_in_the_user_menu', async () => {
    await renderAppWithEndpoint();

    fireEvent.click(screen.getByRole('button', { name: es.auth.account.menu }));

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      es.customVariables.open,
      es.importer.open,
      es.settings.open,
    ]);
  });
});
