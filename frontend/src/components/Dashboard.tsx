import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Landmark,
  LogOut,
  Copy,
  Check,
  RefreshCw,
  Send,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { BackendHealthStatus } from '../hooks/useBackendHealth';
import {
  ApiError,
  createTransfer,
  formatCurrency,
  formatDateTime,
  getAccounts,
  getAccountTransactions,
} from '../lib/api';
import type {
  AccountSummaryResponse,
  PagedResponse,
  TransactionResponse,
  TransferResponse,
  UserResponse,
} from '../types/api';
import { BackendStatusPill, BackendWakeupBanner } from './BackendStatusBanner';

interface DashboardProps {
  token: string;
  user: UserResponse;
  initialAccounts: AccountSummaryResponse[];
  healthStatus: BackendHealthStatus;
  elapsedSeconds: number;
  onRetryHealth: () => void;
  onLogout: () => void;
  onUnauthorized: () => void;
}

const PAGE_SIZE = 10;

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function Dashboard({
  token,
  user,
  initialAccounts,
  healthStatus,
  elapsedSeconds,
  onRetryHealth,
  onLogout,
  onUnauthorized,
}: DashboardProps) {
  const [accounts, setAccounts] = useState<AccountSummaryResponse[]>(initialAccounts);
  const [txPage, setTxPage] = useState<PagedResponse<TransactionResponse> | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [copied, setCopied] = useState(false);

  // Transfer form state
  const [destinationNumber, setDestinationNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferFieldErrors, setTransferFieldErrors] = useState<Record<string, string>>({});
  const [transferReceipt, setTransferReceipt] = useState<TransferResponse | null>(null);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  const activeAccount = accounts[0] ?? null;

  const refreshData = useCallback(
    async (pageToLoad = currentPage) => {
      setLoadingData(true);
      try {
        const freshAccounts = await getAccounts(token);
        setAccounts(freshAccounts);
        const primary = freshAccounts[0];
        if (primary) {
          const history = await getAccountTransactions(token, primary.id, pageToLoad, PAGE_SIZE);
          setTxPage(history);
        } else {
          setTxPage(null);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          onUnauthorized();
        }
      } finally {
        setLoadingData(false);
      }
    },
    [currentPage, onUnauthorized, token],
  );

  useEffect(() => {
    void refreshData(currentPage);
  }, [currentPage, refreshData]);

  const handleCopyAccount = async () => {
    if (!activeAccount) return;
    try {
      await navigator.clipboard.writeText(activeAccount.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in insecure contexts
    }
  };

  const resetIdempotencyKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const handleTransferSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeAccount) return;

    setTransferError(null);
    setTransferFieldErrors({});
    setTransferReceipt(null);

    const parsedAmount = Number(amount);
    if (!destinationNumber.trim()) {
      setTransferFieldErrors({ destinationAccountNumber: 'Ingresa la cuenta destino' });
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setTransferFieldErrors({ amount: 'Ingresa un monto válido mayor a 0' });
      return;
    }

    setTransferring(true);
    try {
      const receipt = await createTransfer(token, idempotencyKeyRef.current, {
        sourceAccountId: activeAccount.id,
        destinationAccountNumber: destinationNumber.trim(),
        amount: parsedAmount,
        description: description.trim() || undefined,
      });

      setTransferReceipt(receipt);
      setDestinationNumber('');
      setAmount('');
      setDescription('');
      resetIdempotencyKey();
      setCurrentPage(0);
      await refreshData(0);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setTransferError(err.message);
        setTransferFieldErrors(err.fieldErrors);
        // Server rejected payload definitively; rotate key so user can correct & resend cleanly
        if (err.status >= 400 && err.status < 500 && err.status !== 408) {
          resetIdempotencyKey();
        }
      } else {
        setTransferError(
          'Error de red al enviar la transferencia. Puedes reintentar de forma segura: conservamos la misma clave de idempotencia.',
        );
      }
    } finally {
      setTransferring(false);
    }
  };

  const totalPages = txPage?.totalPages ?? 0;

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark">
              <Landmark size={19} aria-hidden="true" />
            </span>
            Meridian Bank
          </div>

          <div className="topbar-right">
            <BackendStatusPill status={healthStatus} />
            <div className="user-chip">
              <strong>{user.fullName}</strong>
              <span>{user.email}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout}>
              <LogOut size={15} aria-hidden="true" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <BackendWakeupBanner
          status={healthStatus}
          elapsedSeconds={elapsedSeconds}
          onRetry={onRetryHealth}
        />

        {activeAccount && (
          <section className="account-hero" aria-label="Resumen de cuenta">
            <div>
              <p className="account-label">Saldo disponible</p>
              <div className="account-balance tabular">
                {formatCurrency(activeAccount.balance, activeAccount.currency)}
              </div>
              <div className="account-meta">
                <button
                  type="button"
                  className="account-number-chip"
                  onClick={() => void handleCopyAccount()}
                  title="Copiar número de cuenta"
                >
                  <span>{activeAccount.accountNumber}</span>
                  {copied ? (
                    <>
                      <Check size={14} aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                </button>
                <span className="currency-badge">{activeAccount.currency} · {activeAccount.status}</span>
              </div>
            </div>

            <div className="account-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void refreshData(currentPage)}
                disabled={loadingData}
              >
                <RefreshCw size={14} className={loadingData ? 'spin' : ''} aria-hidden="true" />
                Actualizar
              </button>
            </div>
          </section>
        )}

        <div className="dashboard-grid">
          <section className="card" aria-labelledby="transfer-heading">
            <div className="card-header">
              <div>
                <h2 id="transfer-heading">Transferir dinero</h2>
                <p className="card-subtitle">Protegido con Idempotency-Key</p>
              </div>
            </div>

            <form className="form" onSubmit={handleTransferSubmit} noValidate>
              {transferError && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{transferError}</span>
                </div>
              )}

              {transferReceipt && (
                <div className="alert alert-success" role="status">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <div className="alert-body">
                    <strong>
                      Transferencia {transferReceipt.idempotentReplay ? 'recuperada (idempotente)' : 'completada'}
                    </strong>
                    <span>
                      Enviaste {formatCurrency(transferReceipt.amount, transferReceipt.currency)} a{' '}
                      <code>{transferReceipt.destinationAccountNumber}</code>.
                    </span>
                    <span className="tabular">
                      Saldo actual: {formatCurrency(transferReceipt.sourceBalanceAfter, transferReceipt.currency)}
                    </span>
                    <span>
                      Ref: <code>{transferReceipt.transactionId.slice(0, 8)}</code>
                    </span>
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="destinationAccountNumber">Cuenta destino</label>
                <input
                  id="destinationAccountNumber"
                  name="destinationAccountNumber"
                  type="text"
                  placeholder="MB-000000000000"
                  value={destinationNumber}
                  onChange={(e) => {
                    setDestinationNumber(e.target.value);
                    resetIdempotencyKey();
                  }}
                  className={transferFieldErrors.destinationAccountNumber ? 'input-error' : ''}
                  required
                />
                {transferFieldErrors.destinationAccountNumber && (
                  <span className="field-error">{transferFieldErrors.destinationAccountNumber}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="amount">Monto (USD)</label>
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    resetIdempotencyKey();
                  }}
                  className={`tabular ${transferFieldErrors.amount ? 'input-error' : ''}`}
                  required
                />
                {transferFieldErrors.amount && (
                  <span className="field-error">{transferFieldErrors.amount}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="description">Descripción (opcional)</label>
                <input
                  id="description"
                  name="description"
                  type="text"
                  maxLength={255}
                  placeholder="Ej. Pago arriendo"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    resetIdempotencyKey();
                  }}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={transferring || !activeAccount}
              >
                {transferring ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    Enviando…
                  </>
                ) : (
                  <>
                    <Send size={15} aria-hidden="true" />
                    Enviar transferencia
                  </>
                )}
              </button>
            </form>
          </section>

          <section className="card" aria-labelledby="history-heading">
            <div className="card-header">
              <div>
                <h2 id="history-heading">Movimientos recientes</h2>
                <p className="card-subtitle">
                  {txPage ? `${txPage.totalElements} movimiento(s)` : 'Cargando historial…'}
                </p>
              </div>
            </div>

            {loadingData && !txPage ? (
              <div className="empty-state">
                <Loader2 size={20} className="spin" aria-hidden="true" />
              </div>
            ) : !txPage || txPage.content.length === 0 ? (
              <div className="empty-state">
                Aún no tienes movimientos. Realiza tu primera transferencia para verla aquí.
              </div>
            ) : (
              <>
                <div className="tx-list">
                  {txPage.content.map((tx) => {
                    const isOutgoing = tx.direction === 'OUTGOING';
                    const counterparty = isOutgoing
                      ? tx.destinationAccountNumber ?? 'Cuenta externa'
                      : tx.sourceAccountNumber ?? 'Cuenta externa';
                    return (
                      <div key={tx.id} className="tx-item">
                        <div className="tx-left">
                          <span className={`tx-icon ${isOutgoing ? 'out' : 'in'}`}>
                            {isOutgoing ? (
                              <ArrowUpRight size={18} aria-hidden="true" />
                            ) : (
                              <ArrowDownLeft size={18} aria-hidden="true" />
                            )}
                          </span>
                          <div className="tx-details">
                            <span className="tx-title">
                              {tx.description || (isOutgoing ? 'Transferencia enviada' : 'Transferencia recibida')}
                            </span>
                            <span className="tx-meta">
                              {isOutgoing ? 'Para' : 'De'} {counterparty} · {formatDateTime(tx.createdAt)}
                            </span>
                          </div>
                        </div>
                        <span className={`tx-amount tabular ${isOutgoing ? 'out' : 'in'}`}>
                          {isOutgoing ? '-' : '+'}
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <div className="pagination">
                    <span>
                      Página {txPage.page + 1} de {totalPages}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={currentPage === 0 || loadingData}
                        onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                      >
                        <ChevronLeft size={14} aria-hidden="true" />
                        Anterior
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={currentPage + 1 >= totalPages || loadingData}
                        onClick={() => setCurrentPage((p) => p + 1)}
                      >
                        Siguiente
                        <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
