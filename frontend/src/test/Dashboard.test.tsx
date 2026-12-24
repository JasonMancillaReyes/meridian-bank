import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dashboard } from '../components/Dashboard';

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
  balance: 500,
  status: 'ACTIVE',
};

describe('Dashboard states and transfer validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('shows error state with retry button on 500 and recovers on retry', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 500, message: 'Internal Error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([demoAccount]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [],
            page: 0,
            size: 10,
            totalElements: 0,
            totalPages: 0,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    render(
      <Dashboard
        token="jwt-token"
        user={demoUser}
        initialAccounts={[demoAccount]}
        healthStatus="up"
        elapsedSeconds={0}
        onRetryHealth={() => {}}
        onLogout={() => {}}
        onUnauthorized={() => {}}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('No pudimos cargar tus movimientos')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(screen.getByText('Sin movimientos todavía')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('validates account format, self-transfer, and insufficient balance before calling API', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([demoAccount]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [],
            page: 0,
            size: 10,
            totalElements: 0,
            totalPages: 0,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    render(
      <Dashboard
        token="jwt-token"
        user={demoUser}
        initialAccounts={[demoAccount]}
        healthStatus="up"
        elapsedSeconds={0}
        onRetryHealth={() => {}}
        onLogout={() => {}}
        onUnauthorized={() => {}}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Sin movimientos todavía')).toBeInTheDocument();
    });

    const destInput = screen.getByLabelText('Cuenta destino');
    const amountInput = screen.getByLabelText('Monto (USD)');
    const submitBtn = screen.getByRole('button', { name: 'Enviar transferencia' });

    fireEvent.change(destInput, { target: { value: '12345' } });
    fireEvent.change(amountInput, { target: { value: '9999' } });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText('Formato inválido. Usa el formato MB- seguido de 12 dígitos.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Saldo insuficiente\. Disponible:/)).toBeInTheDocument();
    expect(destInput).toHaveAttribute('aria-invalid', 'true');
    expect(amountInput).toHaveAttribute('aria-invalid', 'true');
    // Only the initial 2 GET requests should have occurred
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('prevents double submission of transfer requests', async () => {
    let resolveTransfer!: (res: Response) => void;
    const pendingTransfer = new Promise<Response>((resolve) => {
      resolveTransfer = resolve;
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([demoAccount]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockImplementationOnce(() => pendingTransfer)
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ ...demoAccount, balance: 450 }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    render(
      <Dashboard
        token="jwt-token"
        user={demoUser}
        initialAccounts={[demoAccount]}
        healthStatus="up"
        elapsedSeconds={0}
        onRetryHealth={() => {}}
        onLogout={() => {}}
        onUnauthorized={() => {}}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Sin movimientos todavía')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Cuenta destino'), {
      target: { value: 'MB-999988887777' },
    });
    fireEvent.change(screen.getByLabelText('Monto (USD)'), {
      target: { value: '50' },
    });

    const submitBtn = screen.getByRole('button', { name: 'Enviar transferencia' });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();

    await act(async () => {
      resolveTransfer(
        new Response(
          JSON.stringify({
            transactionId: 'tx-12345678-abcd',
            idempotencyKey: 'key-1',
            type: 'TRANSFER',
            status: 'COMPLETED',
            sourceAccountId: demoAccount.id,
            sourceAccountNumber: demoAccount.accountNumber,
            destinationAccountNumber: 'MB-999988887777',
            amount: 50,
            currency: 'USD',
            description: null,
            sourceBalanceAfter: 450,
            createdAt: new Date().toISOString(),
            idempotentReplay: false,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Transferencia completada')).toBeInTheDocument();
    });

    const transferCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes('/api/v1/transfers'),
    );
    expect(transferCalls).toHaveLength(1);
  });
});
