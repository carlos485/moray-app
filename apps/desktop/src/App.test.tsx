import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';
import { es } from './i18n/es';

describe('App', () => {
  it('should_render_app_name_when_mounted', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: es.app.name })).toBeInTheDocument();
  });
});
