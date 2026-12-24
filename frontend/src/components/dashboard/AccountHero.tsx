import { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { formatCurrency } from '../../lib/api';
import { localizeAccountStatus } from '../../lib/errorMessages';
import type { AccountSummaryResponse } from '../../types/api';
import { Button } from '../ui/Button';

interface AccountHeroProps {
  account: AccountSummaryResponse;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function AccountHero({ account, isRefreshing, onRefresh }: AccountHeroProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(account.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="account-hero" aria-label="Resumen de cuenta">
      <div className="account-hero-info">
        <p className="account-label">Saldo disponible</p>
        <div className="account-balance tabular">
          {formatCurrency(account.balance, account.currency)}
        </div>
        <div className="account-meta">
          <button
            type="button"
            className="account-number-chip"
            onClick={() => void handleCopyAccount()}
            aria-label={`Copiar número de cuenta ${account.accountNumber}`}
          >
            <span>{account.accountNumber}</span>
            {copied ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
          </button>
          <span className="currency-badge">
            {account.currency} · {localizeAccountStatus(account.status)}
          </span>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Número de cuenta copiado al portapapeles' : ''}
          </span>
        </div>
      </div>

      <div className="account-actions">
        <Button
          variant="secondary"
          size="sm"
          loading={isRefreshing}
          loadingText="Actualizando…"
          onClick={onRefresh}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Actualizar
        </Button>
      </div>
    </section>
  );
}
