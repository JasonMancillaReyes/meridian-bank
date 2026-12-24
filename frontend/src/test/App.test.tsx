import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../App';

describe('Meridian Bank App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pings /actuator/health on mount and shows operational status when UP', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 'UP' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Sistema operativo')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/actuator/health'),
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('shows cold-start waking banner when /actuator/health fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Despertando el servidor/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/plan gratuito de Render/i)).toBeInTheDocument();
  });

  it('switches between login and register tabs', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'UP' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);

    expect(screen.getByText('Bienvenido de vuelta')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Crear cuenta' }));

    expect(screen.getByText('Crea tu cuenta')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre completo')).toBeInTheDocument();
    expect(screen.getByText(/\$1,000\.00/)).toBeInTheDocument();
  });
});
