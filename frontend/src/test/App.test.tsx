import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('Meridian Bank App', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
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

  it('switches between login and register tabs via click and keyboard arrows', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'UP' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Sistema operativo')).toBeInTheDocument();
    });

    const loginTab = screen.getByRole('tab', { name: 'Iniciar sesión' });
    const registerTab = screen.getByRole('tab', { name: 'Crear cuenta' });

    expect(loginTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(loginTab, { key: 'ArrowRight' });

    expect(registerTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Nombre completo')).toBeInTheDocument();
    expect(screen.getByText(/\$1,000\.00/)).toBeInTheDocument();

    fireEvent.keyDown(registerTab, { key: 'ArrowLeft' });
    expect(loginTab).toHaveAttribute('aria-selected', 'true');
  });

  it('validates login fields client-side with accessible ARIA errors in Spanish', async () => {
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

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    });

    const emailInput = screen.getByLabelText('Correo electrónico');
    const passwordInput = screen.getByLabelText('Contraseña');

    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveAttribute('aria-describedby');
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('El correo electrónico es obligatorio.')).toBeInTheDocument();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeInTheDocument();
    // Should not call login endpoint when client validation fails
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('localizes backend 401 login error to Spanish', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'UP' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status: 401, message: 'Invalid email or password' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Sistema operativo')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'wrongpassword' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));

    await waitFor(() => {
      expect(
        screen.getByText('El correo electrónico o la contraseña no son correctos.'),
      ).toBeInTheDocument();
    });
  });
});
