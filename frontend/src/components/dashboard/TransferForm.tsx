import { useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { ApiError, createTransfer, formatCurrency } from '../../lib/api';
import type { AccountSummaryResponse, TransferResponse } from '../../types/api';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

interface TransferFormProps {
  token: string;
  activeAccount: AccountSummaryResponse | null;
  onTransferComplete: () => Promise<void>;
  onUnauthorized: () => void;
}

const ACCOUNT_NUMBER_REGEX = /^MB-\d{12}$/;
const AMOUNT_REGEX = /^\d+(\.\d{1,4})?$/;

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function TransferForm({
  token,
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

  const resetIdempotencyKey = () => {
    idempotencyKeyRef.current = generateIdempotencyKey();
  };

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const trimmedDest = destinationNumber.trim().toUpperCase();
    const trimmedAmount = amount.trim();

    if (!trimmedDest) {
      errors.destinationAccountNumber = 'Ingresa el número de cuenta destino.';
    } else if (!ACCOUNT_NUMBER_REGEX.test(trimmedDest)) {
      errors.destinationAccountNumber = 'Formato inválido. Usa el formato MB- seguido de 12 dígitos.';
    } else if (activeAccount && trimmedDest === activeAccount.accountNumber) {
      errors.destinationAccountNumber = 'No puedes transferir dinero a tu misma cuenta.';
    }

    if (!trimmedAmount) {
      errors.amount = 'Ingresa el monto a transferir.';
    } else if (!AMOUNT_REGEX.test(trimmedAmount)) {
      errors.amount = 'Ingresa un monto positivo con máximo 4 decimales.';
    } else {
      const parsed = Number(trimmedAmount);
      if (!Number.isFinite(parsed) || parsed < 0.01) {
        errors.amount = 'El monto mínimo de transferencia es 0,01.';
      } else if (activeAccount && parsed > activeAccount.balance) {
        errors.amount = `Saldo insuficiente. Disponible: ${formatCurrency(activeAccount.balance, activeAccount.currency)}.`;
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
    setReceipt(null);

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setTransferring(true);

    try {
      const response = await createTransfer(token, idempotencyKeyRef.current, {
        sourceAccountId: activeAccount.id,
        destinationAccountNumber: destinationNumber.trim().toUpperCase(),
        amount: Number(amount.trim()),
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
          'Error de red al enviar la transferencia. Puedes reintentar de forma segura: conservamos la misma clave de idempotencia.',
        );
      }
    } finally {
      submittingRef.current = false;
      setTransferring(false);
    }
  };

  return (
    <section className="card" aria-labelledby="transfer-heading">
      <div className="card-header">
        <div>
          <h2 id="transfer-heading">Transferir dinero</h2>
          <p className="card-subtitle">Protegido con Idempotency-Key</p>
        </div>
      </div>

      <form className="form" onSubmit={(e) => void handleSubmit(e)} noValidate>
        {transferError && <Alert variant="error">{transferError}</Alert>}

        {receipt && (
          <Alert variant="success">
            <strong>
              Transferencia {receipt.idempotentReplay ? 'recuperada (idempotente)' : 'completada'}
            </strong>
            <span>
              Enviaste {formatCurrency(receipt.amount, receipt.currency)} a{' '}
              <code>{receipt.destinationAccountNumber}</code>.
            </span>
            <span className="tabular">
              Saldo actual: {formatCurrency(receipt.sourceBalanceAfter, receipt.currency)}
            </span>
            <span>
              Ref: <code>{receipt.transactionId.slice(0, 8)}</code>
            </span>
          </Alert>
        )}

        <TextField
          label="Cuenta destino"
          name="destinationAccountNumber"
          type="text"
          inputMode="text"
          autoComplete="off"
          placeholder="MB-000000000000"
          hint="Formato: MB- seguido de 12 dígitos"
          value={destinationNumber}
          error={fieldErrors.destinationAccountNumber}
          onChange={(e) => {
            setDestinationNumber(e.target.value);
            if (fieldErrors.destinationAccountNumber) {
              setFieldErrors((prev) => ({ ...prev, destinationAccountNumber: '' }));
            }
            resetIdempotencyKey();
          }}
          required
        />

        <TextField
          label="Monto (USD)"
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          className="tabular"
          value={amount}
          error={fieldErrors.amount}
          onChange={(e) => {
            setAmount(e.target.value);
            if (fieldErrors.amount) {
              setFieldErrors((prev) => ({ ...prev, amount: '' }));
            }
            resetIdempotencyKey();
          }}
          required
        />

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
    </section>
  );
}
