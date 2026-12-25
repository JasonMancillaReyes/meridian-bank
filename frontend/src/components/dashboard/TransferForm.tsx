import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check, Send } from 'lucide-react';
import { ApiError, createTransfer, formatCurrency } from '../../lib/api';
import type { AccountSummaryResponse, TransferResponse } from '../../types/api';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

interface TransferFormProps {
  activeAccount: AccountSummaryResponse | null;
  onTransferComplete: () => Promise<void>;
  onUnauthorized: () => void;
}

const ACCOUNT_DIGITS_REGEX = /^\d{12}$/;
const NORMALIZED_AMOUNT_REGEX = /^\d+(\.\d{1,4})?$/;

function extractAccountDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 12);
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeAmountInput(raw: string): string {
  return raw.trim().replace(',', '.');
}

export function TransferForm({
  activeAccount,
  onTransferComplete,
  onUnauthorized,
}: TransferFormProps) {
  const [destinationNumber, setDestinationNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<TransferResponse | null>(null);

  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());
  const submittingRef = useRef(false);
  const receiptHeadingRef = useRef<HTMLHeadingElement>(null);

  const destId = useId();
  const destHintId = `${destId}-hint`;
  const destErrorId = `${destId}-error`;
  const amountId = useId();
  const amountHintId = `${amountId}-hint`;
  const amountErrorId = `${amountId}-error`;

  useEffect(() => {
    if (receipt) {
      receiptHeadingRef.current?.focus();
    }
  }, [receipt]);

  const resetIdempotencyKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const digits = extractAccountDigits(destinationNumber);
    const rawAmount = amount.trim();

    if (!digits) {
      errors.destinationAccountNumber = 'Ingresa el número de cuenta destino.';
    } else if (!ACCOUNT_DIGITS_REGEX.test(digits)) {
      errors.destinationAccountNumber = 'Ingresa los 12 dígitos de la cuenta destino.';
    } else if (activeAccount && `MB-${digits}` === activeAccount.accountNumber) {
      errors.destinationAccountNumber = 'No puedes transferir dinero a tu misma cuenta.';
    }

    if (!rawAmount) {
      errors.amount = 'Ingresa el monto a transferir.';
    } else {
      const commaCount = (rawAmount.match(/,/g) ?? []).length;
      const dotCount = (rawAmount.match(/\./g) ?? []).length;
      const normalized = normalizeAmountInput(rawAmount);

      if (commaCount + dotCount > 1 || !NORMALIZED_AMOUNT_REGEX.test(normalized)) {
        errors.amount = 'Ingresa un monto positivo con máximo 4 decimales.';
      } else {
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed) || parsed < 0.01) {
          errors.amount = 'El monto mínimo de transferencia es 0,01.';
        } else if (activeAccount && parsed > activeAccount.balance) {
          errors.amount = `Saldo insuficiente. Disponible: ${formatCurrency(activeAccount.balance, activeAccount.currency)}.`;
        }
      }
    }

    if (description.trim().length > 255) {
      errors.description = 'La descripción no debe superar los 255 caracteres.';
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeAccount || submittingRef.current) return;

    setTransferError(null);

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    const parsedAmount = Number(normalizeAmountInput(amount));

    setFieldErrors({});
    submittingRef.current = true;
    setTransferring(true);

    try {
      const response = await createTransfer(idempotencyKeyRef.current, {
        sourceAccountId: activeAccount.id,
        destinationAccountNumber: `MB-${extractAccountDigits(destinationNumber)}`,
        amount: parsedAmount,
        description: description.trim() || undefined,
      });

      setReceipt(response);
      setDestinationNumber('');
      setAmount('');
      setDescription('');
      resetIdempotencyKey();
      await onTransferComplete();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setTransferError(err.message);
        setFieldErrors(err.fieldErrors);
        // Rotate key when backend rejected request definitively
        if (err.status >= 400 && err.status < 500 && err.status !== 408) {
          resetIdempotencyKey();
        }
      } else {
        setTransferError(
          'No pudimos confirmar el envío. Puedes reintentar sin que se cobre dos veces.',
        );
      }
    } finally {
      submittingRef.current = false;
      setTransferring(false);
    }
  };

  const handleResetForNewTransfer = () => {
    setReceipt(null);
    setTransferError(null);
    setFieldErrors({});
    resetIdempotencyKey();
  };

  const destDescribedBy = [
    fieldErrors.destinationAccountNumber ? destErrorId : null,
    destHintId,
  ]
    .filter(Boolean)
    .join(' ');

  const amountDescribedBy = [
    fieldErrors.amount ? amountErrorId : null,
    activeAccount ? amountHintId : null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section id="transferencias" className="card" aria-labelledby="transfer-heading">
      <div className="card-header">
        <div>
          <h2 id="transfer-heading">Transferir dinero</h2>
          <p className="card-subtitle">Envía a otra cuenta Meridian</p>
        </div>
      </div>

      {receipt ? (
        <div className="receipt" role="status" aria-live="polite">
          <div className="receipt-badge" aria-hidden="true">
            <Check size={24} strokeWidth={2.5} />
          </div>
          <h3 ref={receiptHeadingRef} tabIndex={-1} className="receipt-title">
            Transferencia enviada
          </h3>
          {receipt.idempotentReplay && (
            <p className="receipt-replay-note">Esta transferencia ya se había realizado</p>
          )}
          <div className="receipt-amount tabular">
            {formatCurrency(receipt.amount, receipt.currency)}
          </div>
          <dl className="receipt-rows">
            <div className="receipt-row">
              <dt>Destino</dt>
              <dd className="tabular">{receipt.destinationAccountNumber}</dd>
            </div>
            <div className="receipt-row">
              <dt>Saldo actual</dt>
              <dd className="tabular">
                {formatCurrency(receipt.sourceBalanceAfter, receipt.currency)}
              </dd>
            </div>
            <div className="receipt-row">
              <dt>Referencia</dt>
              <dd className="tabular">{receipt.transactionId.slice(0, 8)}</dd>
            </div>
          </dl>
          <Button variant="secondary" fullWidth onClick={handleResetForNewTransfer}>
            Hacer otra transferencia
          </Button>
        </div>
      ) : (
        <form className="form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          {transferError && <Alert variant="error">{transferError}</Alert>}

          <div className="field">
            <label htmlFor={destId}>Cuenta destino</label>
            <div
              className={`account-input-wrap ${fieldErrors.destinationAccountNumber ? 'input-error' : ''}`}
            >
              <span className="account-prefix" aria-hidden="true">
                MB-
              </span>
              <input
                id={destId}
                name="destinationAccountNumber"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="000000000000"
                value={destinationNumber}
                aria-invalid={fieldErrors.destinationAccountNumber ? true : undefined}
                aria-describedby={destDescribedBy || undefined}
                onChange={(e) => {
                  setDestinationNumber(extractAccountDigits(e.target.value));
                  if (fieldErrors.destinationAccountNumber) {
                    setFieldErrors((prev) => ({ ...prev, destinationAccountNumber: '' }));
                  }
                  resetIdempotencyKey();
                }}
                required
              />
            </div>
            <span id={destHintId} className="field-hint">
              Ingresa solo los 12 dígitos de la cuenta
            </span>
            {fieldErrors.destinationAccountNumber && (
              <span id={destErrorId} className="field-error" role="alert">
                {fieldErrors.destinationAccountNumber}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor={amountId}>Monto</label>
            <div className={`amount-input-wrap ${fieldErrors.amount ? 'input-error' : ''}`}>
              <span className="amount-prefix" aria-hidden="true">
                US$
              </span>
              <input
                id={amountId}
                name="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={amount}
                aria-invalid={fieldErrors.amount ? true : undefined}
                aria-describedby={amountDescribedBy || undefined}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (fieldErrors.amount) {
                    setFieldErrors((prev) => ({ ...prev, amount: '' }));
                  }
                  resetIdempotencyKey();
                }}
                required
              />
            </div>
            {activeAccount && (
              <span id={amountHintId} className="field-hint tabular">
                Disponible: {formatCurrency(activeAccount.balance, activeAccount.currency)}
              </span>
            )}
            {fieldErrors.amount && (
              <span id={amountErrorId} className="field-error" role="alert">
                {fieldErrors.amount}
              </span>
            )}
          </div>

          <TextField
            label="Descripción (opcional)"
            name="description"
            type="text"
            maxLength={255}
            placeholder="Ej. Pago arriendo"
            value={description}
            error={fieldErrors.description}
            onChange={(e) => {
              setDescription(e.target.value);
              resetIdempotencyKey();
            }}
          />

          <Button
            type="submit"
            variant="primary"
            fullWidth
            loading={transferring}
            loadingText="Enviando…"
            disabled={!activeAccount}
          >
            <Send size={15} aria-hidden="true" />
            Enviar transferencia
          </Button>
        </form>
      )}
    </section>
  );
}
