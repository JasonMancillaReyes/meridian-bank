import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { formatCurrency, formatDateTime } from '../../lib/api';
import type { PagedResponse, TransactionResponse } from '../../types/api';
import { Button } from '../ui/Button';
import { TransactionListSkeleton } from '../ui/Skeleton';
import { StateCard } from '../ui/StateCard';

interface TransactionHistoryProps {
  txPage: PagedResponse<TransactionResponse> | null;
  currentPage: number;
  isLoading: boolean;
  loadError: string | null;
  onPageChange: (page: number) => void;
  onRetry: () => void;
}

export function TransactionHistory({
  txPage,
  currentPage,
  isLoading,
  loadError,
  onPageChange,
  onRetry,
}: TransactionHistoryProps) {
  const showSkeleton = useDelayedLoading(isLoading && !txPage, 150);
  const totalPages = txPage?.totalPages ?? 0;

  return (
    <section className="card" aria-labelledby="history-heading">
      <div className="card-header">
        <div>
          <h2 id="history-heading">Movimientos recientes</h2>
          <p className="card-subtitle">
            {loadError
              ? 'Error al consultar historial'
              : txPage
                ? `${txPage.totalElements} movimiento(s)`
                : 'Consultando movimientos…'}
          </p>
        </div>
      </div>

      {loadError ? (
        <StateCard
          variant="error"
          title="No pudimos cargar tus movimientos"
          description={loadError}
          onRetry={onRetry}
        />
      ) : showSkeleton ? (
        <TransactionListSkeleton rows={4} />
      ) : isLoading && !txPage ? (
        <span className="sr-only" role="status" aria-live="polite">
          Cargando movimientos recientes…
        </span>
      ) : !txPage || txPage.content.length === 0 ? (
        <StateCard
          variant="empty"
          title="Sin movimientos todavía"
          description="Realiza tu primera transferencia para ver el detalle aquí."
        />
      ) : (
        <>
          <div className="tx-list" aria-busy={isLoading || undefined}>
            {txPage.content.map((tx) => {
              const isOutgoing = tx.direction === 'OUTGOING';
              const counterparty = isOutgoing
                ? tx.destinationAccountNumber ?? 'Cuenta externa'
                : tx.sourceAccountNumber ?? 'Cuenta externa';
              return (
                <article key={tx.id} className="tx-item">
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
                        {tx.description ||
                          (isOutgoing ? 'Transferencia enviada' : 'Transferencia recibida')}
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
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <nav className="pagination" aria-label="Paginación de movimientos">
              <span>
                Página {txPage.page + 1} de {totalPages}
              </span>
              <div className="pagination-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage === 0 || isLoading}
                  onClick={() => onPageChange(Math.max(0, currentPage - 1))}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  Anterior
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage + 1 >= totalPages || isLoading}
                  onClick={() => onPageChange(currentPage + 1)}
                >
                  Siguiente
                  <ChevronRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
