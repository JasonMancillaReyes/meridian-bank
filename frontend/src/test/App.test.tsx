import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockUnauthenticatedHealth(healthOk = true) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input);
    if (url.includes('/actuator/health')) {
      return healthOk
        ? Promise.resolve(jsonResponse({ status: 'UP' }))
        : Promise.reject(new TypeError('Failed to fetch'));
    }
    if (url.includes('/api/v1/auth/me')) {
      return Promise.resolve(jsonResponse({ status: 401, message: 'Unauthorized' }, 401));
    }
    if (url.includes('/api/v1/auth/refresh')) {
      return Promise.resolve(jsonResponse({ status: 401, message: 'No refresh cookie' }, 401));
    }
    return Promise.resolve(jsonResponse({ status: 404 }, 404));
  });
}

describe('Meridian Bank App', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pings /actuator/health on mount and announces operational status to screen readers silently', async () => {
    const fetchMock = mockUnauthenticatedHealth(true);

    render(<App />);

    await waitFor(() => {
      const status = screen.getByText('Sistema operativo');
      expect(status).toBeInTheDocument();
      expect(status).toHaveClass('sr-only');
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/actuator/health'),
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('shows simplified cold-start waking banner when /actuator/health fails', async () => {
    mockUnauthenticatedHealth(false);

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText('Estamos conectando. Puede tardar hasta un minuto.'),
      ).toBeInTheDocument();
    });
  });

  it('switches between login and register tabs via click and keyboard arrows', async () => {
    mockUnauthenticatedHealth(true);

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
    expect(screen.getByText(/US\$1\.000,00/)).toBeInTheDocument();

    fireEvent.keyDown(registerTab, { key: 'ArrowLeft' });
    expect(loginTab).toHaveAttribute('aria-selected', 'true');
  });

  it('validates login fields client-side with accessible ARIA errors in Spanish', async () => {
    const fetchMock = mockUnauthenticatedHealth(true);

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
    const loginCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes('/api/v1/auth/login'),
    );
    expect(loginCalls).toHaveLength(0);
  });

  it('localizes backend 401 login error to Spanish', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/actuator/health')) {
        return Promise.resolve(jsonResponse({ status: 'UP' }));
      }
      if (url.includes('/api/v1/auth/me') || url.includes('/api/v1/auth/refresh')) {
        return Promise.resolve(jsonResponse({ status: 401, message: 'Unauthorized' }, 401));
      }
      if (url.includes('/api/v1/auth/login')) {
        return Promise.resolve(
          jsonResponse({ status: 401, message: 'Invalid email or password' }, 401),
        );
      }
      return Promise.resolve(jsonResponse({ status: 404 }, 404));
    });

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

  it('silently refreshes session on 401 and restores Dashboard via HttpOnly cookie', async () => {
    let meCalls = 0;
    const demoUser = {
      id: 'u-1',
      email: 'alice@example.com',
      fullName: 'Alice Demo',
      role: 'USER',
      status: 'ACTIVE',
    };
    const demoAccount = {
      id: 'acc-1',
      accountNumber: 'MB-111122223333',
      currency: 'USD',
      balance: 850,
      status: 'ACTIVE',
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/actuator/health')) {
        return Promise.resolve(jsonResponse({ status: 'UP' }));
      }
      if (url.includes('/api/v1/auth/me')) {
        meCalls += 1;
        if (meCalls === 1) {
          return Promise.resolve(jsonResponse({ status: 401, message: 'Expired' }, 401));
        }
        return Promise.resolve(jsonResponse({ user: demoUser, accounts: [demoAccount] }));
      }
      if (url.includes('/api/v1/auth/refresh')) {
        return Promise.resolve(
          jsonResponse({
            accessToken: 'rotated',
            tokenType: 'Bearer',
            expiresIn: 900,
            user: demoUser,
            accounts: [demoAccount],
          }),
        );
      }
      if (url.includes('/api/v1/accounts/') && url.includes('/transactions')) {
        return Promise.resolve(
          jsonResponse({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }),
        );
      }
      if (url.includes('/api/v1/accounts')) {
        return Promise.resolve(jsonResponse([demoAccount]));
      }
      return Promise.resolve(jsonResponse({ status: 404 }, 404));
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTitle('Alice Demo')).toBeInTheDocument();
      expect(screen.getByText('Saldo disponible')).toBeInTheDocument();
    });

    expect(localStorage.getItem('meridian_access_token')).toBeNull();
    expect(sessionStorage.getItem('meridian_access_token')).toBeNull();
    expect(
      fetchMock.mock.calls.some((call) => String(call[0]).includes('/api/v1/auth/refresh')),
    ).toBe(true);
  });

  it('shows AuthScreenSkeleton during slow session restore when no session hint is set', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/actuator/health')) {
        return Promise.resolve(jsonResponse({ status: 'UP' }));
      }
      return new Promise<Response>(() => {});
    });

    const { container } = render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Cargando Meridian Bank…')).toBeInTheDocument();
      },
      { timeout: 1000 },
    );

    expect(container.querySelector('.auth-page')).not.toBeNull();
    expect(container.querySelector('.dashboard-shell')).toBeNull();
  });

  it('shows DashboardSkeleton during slow session restore when session hint is active', async () => {
    localStorage.setItem('meridian_session_hint', '1');
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/actuator/health')) {
        return Promise.resolve(jsonResponse({ status: 'UP' }));
      }
      return new Promise<Response>(() => {});
    });

    const { container } = render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Cargando tu panel de Meridian Bank…')).toBeInTheDocument();
      },
      { timeout: 1000 },
    );

    expect(container.querySelector('.dashboard-shell')).not.toBeNull();
    expect(container.querySelector('.auth-page')).toBeNull();
  });
});
