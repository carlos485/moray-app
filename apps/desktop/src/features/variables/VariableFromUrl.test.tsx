import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { context } from '../../core/variables/test-fixtures';
import { es } from '../../i18n/es';
import { StoresContext } from '../../state/stores-context';
import { renderAppWithEndpoint } from '../../test/app-fixtures';
import { VariableDialog } from './VariableDialog';

describe('creating a variable an endpoint already uses', () => {
  it('should_create_it_in_the_environment_and_empty_in_the_others', async () => {
    const { stores, collectionId, endpointId } = await renderAppWithEndpoint();
    const localId = await stores.data.getState().createEnvironment(collectionId, 'local');
    const qaId = await stores.data.getState().createEnvironment(collectionId, 'qa');
    const content = await stores.data.getState().loadContent(collectionId);
    const draft = content.drafts.find((item) => item.endpointId === endpointId);
    const [collection] = stores.data.getState().collections;
    const onClose = vi.fn();
    render(
      <StoresContext.Provider value={stores}>
        <VariableDialog
          collection={collection}
          content={content}
          environmentId={qaId}
          origin={{
            name: 'host',
            endpoint: { ...draft!.endpoint, name: 'Crear pago', url: '{{host}}/payments' },
            variables: context({ collectionId }),
          }}
          onClose={onClose}
        />
      </StoresContext.Provider>,
    );
    const dialog = screen.getByRole('dialog', { name: es.variables.createTitle });

    fireEvent.change(within(dialog).getByLabelText(es.variables.value), {
      target: { value: 'https://qa.pagos' },
    });
    expect(within(dialog).getByText('https://qa.pagos/payments')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: es.variables.createAndApply }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const saved = stores.data.getState().contents[collectionId].variables;
    const valueByEnvironment = Object.fromEntries(
      saved.map((variable) => [variable.environmentId, variable.value]),
    );
    expect(valueByEnvironment).toEqual({ [localId]: '', [qaId]: 'https://qa.pagos' });
  });
});
