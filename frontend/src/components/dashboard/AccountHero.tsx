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
    <section id="resumen" className="card balance-card" aria-label="Resumen de cuenta">
      <div className="balance-top">
        <h2 className="account-label">Saldo disponible</h2>
        <div className="account-balance tabular">
          <span className="sr-only">{balanceParts.full}</span>
          <span aria-hidden="true">
            {balanceParts.whole}
            {balanceParts.decimals && (
              <span className="account-balance-decimals">{balanceParts.decimals}</span>
            )}
          </span>
        </div>
      </div>

      <div className="balance-bottom">
        <div className="account-meta">
          <span className="account-number-text tabular">N° {account.accountNumber}</span>
          <button
            type="button"
            className={`account-number-chip ${copied ? 'is-copied' : ''}`}
            onClick={() => void handleCopyAccount()}
            aria-label={`Copiar número de cuenta ${account.accountNumber}`}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Número de cuenta copiado al portapapeles' : ''}
          </span>
        </div>

        <div className="balance-footer-row">
          <span className="account-status-text">
            Cuenta en {account.currency}, {statusLabel}
          </span>
          <Button
            variant="ghost"
            size="sm"
            loading={isRefreshing}
            loadingText="Actualizando…"
            onClick={onRefresh}
          >
            <RefreshCw size={13} aria-hidden="true" />
            Actualizar
          </Button>
        </div>
      </div>
    </section>
  );
}
