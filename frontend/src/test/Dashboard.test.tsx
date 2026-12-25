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

  it('groups transactions by day, masks account number, and uses proper pluralization', async () => {
    const nowIso = new Date().toISOString();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([demoAccount]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [
              {
                id: 'tx-1',
                idempotencyKey: 'k-1',
                type: 'TRANSFER',
                direction: 'OUTGOING',
                sourceAccountId: demoAccount.id,
                sourceAccountNumber: demoAccount.accountNumber,
                destinationAccountId: 'acc-2',
                destinationAccountNumber: 'MB-999988884821',
                amount: 120.5,
                currency: 'USD',
                status: 'COMPLETED',
                description: 'Almuerzo equipo',
                createdAt: nowIso,
              },
            ],
            page: 0,
            size: 10,
            totalElements: 1,
            totalPages: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    render(
      <Dashboard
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
      expect(screen.getByText('1 movimiento')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Hoy' })).toBeInTheDocument();
    expect(screen.getByText(/•••• 4821/)).toBeInTheDocument();
    expect(screen.getByText(/MB-999988884821/)).toHaveClass('sr-only');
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

    expect(screen.queryByRole('link', { name: 'Resumen' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Transferencias' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Movimientos' })).not.toBeInTheDocument();

    const destInput = screen.getByLabelText('Cuenta destino');
    const amountInput = screen.getByLabelText('Monto');
    const submitBtn = screen.getByRole('button', { name: 'Enviar transferencia' });

    expect(amountInput).toHaveAttribute('aria-describedby');

    fireEvent.change(destInput, { target: { value: '12345' } });
    fireEvent.change(amountInput, { target: { value: '9999,50' } });
    fireEvent.click(submitBtn);

    expect(
      screen.getByText('Ingresa los 12 dígitos de la cuenta destino.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Saldo insuficiente\. Disponible:/)).toBeInTheDocument();
    expect(destInput).toHaveAttribute('aria-invalid', 'true');
    expect(amountInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(destInput, { target: { value: '111122223333' } });
    fireEvent.click(submitBtn);
    expect(
      screen.getByText('No puedes transferir dinero a tu misma cuenta.'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('prevents double submission, accepts comma decimals, and shows focusable receipt', async () => {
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
        new Response(JSON.stringify([{ ...demoAccount, balance: 449.75 }]), {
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
    fireEvent.change(destInput, {
      target: { value: 'MB-999988887777' },
    });
    expect(destInput).toHaveValue('999988887777');

    fireEvent.change(destInput, {
      target: { value: '999988887777' },
    });
    fireEvent.change(screen.getByLabelText('Monto'), {
      target: { value: '50,25' },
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
            amount: 50.25,
            currency: 'USD',
            description: null,
            sourceBalanceAfter: 449.75,
            createdAt: new Date().toISOString(),
            idempotentReplay: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });

    await waitFor(() => {
      const heading = screen.getByRole('heading', { name: 'Transferencia enviada' });
      expect(heading).toBeInTheDocument();
      expect(heading).toHaveFocus();
    });

    expect(screen.getByText('Esta transferencia ya se había realizado')).toBeInTheDocument();

    const transferCalls = fetchMock.mock.calls.filter((call) =>
      String(call[0]).includes('/api/v1/transfers'),
    );
    expect(transferCalls).toHaveLength(1);
    expect(transferCalls[0][1]).toMatchObject({ credentials: 'include' });
    expect(JSON.parse(String(transferCalls[0][1]?.body))).toMatchObject({
      destinationAccountNumber: 'MB-999988887777',
      amount: 50.25,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hacer otra transferencia' }));
    expect(screen.getByLabelText('Cuenta destino')).toBeInTheDocument();
  });
});
