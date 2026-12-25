import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';
import { formatCurrency, formatTime, maskAccountNumber } from '../../lib/api';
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

interface TransactionGroup {
  key: string;
  label: string;
  items: TransactionResponse[];
}

function toLocalDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatGroupLabel(date: Date, today: Date, yesterday: Date): string {
  const key = toLocalDayKey(date);
  if (key === toLocalDayKey(today)) return 'Hoy';
  if (key === toLocalDayKey(yesterday)) return 'Ayer';
  const raw = new Intl.DateTimeFormat('es-CL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
  return raw.replace(/\.$/, '').replace(/\sde\s/g, ' ').replace(/\./g, '');
}

function groupTransactionsByDay(transactions: TransactionResponse[]): TransactionGroup[] {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const groups: TransactionGroup[] = [];
  const indexByKey = new Map<string, number>();

  for (const tx of transactions) {
    const date = new Date(tx.createdAt);
    const key = toLocalDayKey(date);
    const existingIndex = indexByKey.get(key);
    if (existingIndex !== undefined) {
      groups[existingIndex].items.push(tx);
    } else {
      indexByKey.set(key, groups.length);
      groups.push({
        key,
        label: formatGroupLabel(date, today, yesterday),
        items: [tx],
      });
    }
  }

  return groups;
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
  const groups = txPage ? groupTransactionsByDay(txPage.content) : [];

  const subtitle = loadError
    ? 'Error al consultar historial'
    : txPage
      ? txPage.totalElements === 1
        ? '1 movimiento'
        : `${txPage.totalElements} movimientos`
      : 'Consultando movimientos…';

  return (
    <section className="card" aria-labelledby="history-heading">
      <div className="card-header">
        <div>
          <h2 id="history-heading">Movimientos recientes</h2>
          <p className="card-subtitle">{subtitle}</p>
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
          <div className="tx-groups" aria-busy={isLoading || undefined}>
            {groups.map((group) => (
              <div key={group.key} className="tx-group">
                <h3 className="tx-group-heading">{group.label}</h3>
                <div className="tx-list">
                  {group.items.map((tx) => {
                    const isOutgoing = tx.direction === 'OUTGOING';
                    const counterparty = isOutgoing
                      ? tx.destinationAccountNumber ?? 'Cuenta externa'
                      : tx.sourceAccountNumber ?? 'Cuenta externa';
                    const masked = maskAccountNumber(counterparty);
                    const time = formatTime(tx.createdAt);
                    const preposition = isOutgoing ? 'Para' : 'De';
                    return (
                      <article key={tx.id} className="tx-item">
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
                          <span className="tx-meta" title={counterparty}>
                            <span aria-hidden="true">
                              {preposition} {masked}, {time}
                            </span>
                            <span className="sr-only">
                              {preposition} cuenta {counterparty}, {time}
                            </span>
                          </span>
                        </div>
                        <span className={`tx-amount tabular ${isOutgoing ? 'out' : 'in'}`}>
                          {isOutgoing ? '-' : '+'}
                          {formatCurrency(tx.amount, tx.currency)}
                        </span>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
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
