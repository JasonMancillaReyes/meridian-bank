import { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { formatCurrencyParts } from '../../lib/api';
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
  const balanceParts = formatCurrencyParts(account.balance, account.currency);
  const statusLabel = localizeAccountStatus(account.status).toLowerCase();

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
          <span className="sr-only">{balanceParts.full}</span>
          <span aria-hidden="true">
            {balanceParts.whole}
            {balanceParts.decimals && (
              <span className="account-balance-decimals">{balanceParts.decimals}</span>
            )}
          </span>
        </div>
        <div className="account-meta">
          <button
            type="button"
            className={`account-number-chip ${copied ? 'is-copied' : ''}`}
            onClick={() => void handleCopyAccount()}
            aria-label={`Copiar número de cuenta ${account.accountNumber}`}
          >
            <span>{copied ? 'Copiado' : account.accountNumber}</span>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </button>
          <span className="account-status-text">
            Cuenta en {account.currency}, {statusLabel}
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
