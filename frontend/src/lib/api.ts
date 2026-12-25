import { localizeErrorMessage, localizeFieldErrors } from './errorMessages';
import type {
  AccountSummaryResponse,
  ApiErrorResponse,
  AuthResponse,
  LoginRequest,
  MeResponse,
  PagedResponse,
  RegisterRequest,
  TransactionResponse,
  TransferRequest,
  TransferResponse,
} from '../types/api';

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE_URL = (rawBaseUrl && rawBaseUrl.trim() ? rawBaseUrl.trim() : 'http://localhost:8080').replace(/\/+$/, '');

const AUTH_NO_REFRESH_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
]);

let activeRefreshPromise: Promise<boolean> | null = null;

export class ApiError extends Error {
  public readonly status: number;
  public readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function performSilentRefresh(): Promise<boolean> {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (response.status === 401 && allowRefresh && !AUTH_NO_REFRESH_PATHS.has(path)) {
    const refreshed = await performSilentRefresh();
    if (refreshed) {
      return requestJson<T>(path, options, false);
    }
  }

  if (!response.ok) {
    let rawMessage: string | undefined;
    let rawFieldErrors: Record<string, string> | undefined;
    try {
      const data = (await response.json()) as Partial<ApiErrorResponse>;
      rawMessage = data.message;
      rawFieldErrors = data.fieldErrors;
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiError(
      response.status,
      localizeErrorMessage(rawMessage, response.status),
      localizeFieldErrors(rawFieldErrors),
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function checkHealth(signal?: AbortSignal): Promise<boolean> {
  const response = await fetch(`${API_BASE_URL}/actuator/health`, {
    method: 'GET',
    signal,
    cache: 'no-store',
  });
  if (!response.ok) {
    return false;
  }
  const data = (await response.json()) as { status?: string };
  return data.status === 'UP';
}

export function registerUser(payload: RegisterRequest): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: LoginRequest): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function refreshSession(): Promise<AuthResponse> {
  return requestJson<AuthResponse>(
    '/api/v1/auth/refresh',
    {
      method: 'POST',
    },
    false,
  );
}

export function logoutUser(): Promise<void> {
  return requestJson<void>(
    '/api/v1/auth/logout',
    {
      method: 'POST',
    },
    false,
  );
}

export function getMe(): Promise<MeResponse> {
  return requestJson<MeResponse>('/api/v1/auth/me', {
    method: 'GET',
  });
}

export function getAccounts(): Promise<AccountSummaryResponse[]> {
  return requestJson<AccountSummaryResponse[]>('/api/v1/accounts', {
    method: 'GET',
  });
}

export function getAccountTransactions(
  accountId: string,
  page = 0,
  size = 10,
): Promise<PagedResponse<TransactionResponse>> {
  return requestJson<PagedResponse<TransactionResponse>>(
    `/api/v1/accounts/${encodeURIComponent(accountId)}/transactions?page=${page}&size=${size}`,
    {
      method: 'GET',
    },
  );
}

export function createTransfer(
  idempotencyKey: string,
  payload: TransferRequest,
): Promise<TransferResponse> {
  return requestJson<TransferResponse>('/api/v1/transfers', {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(payload),
  });
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCurrencyParts(
  amount: number,
  currency = 'USD',
): { whole: string; decimals: string; full: string } {
  const formatter = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const parts = formatter.formatToParts(amount);
  const decimalIdx = parts.findIndex((p) => p.type === 'decimal');
  if (decimalIdx === -1) {
    const full = formatter.format(amount);
    return { whole: full, decimals: '', full };
  }
  const whole = parts
    .slice(0, decimalIdx)
    .map((p) => p.value)
    .join('');
  const decimals = parts
    .slice(decimalIdx)
    .map((p) => p.value)
    .join('');
  return { whole, decimals, full: `${whole}${decimals}` };
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

export function maskAccountNumber(accountNumber: string): string {
  const trimmed = accountNumber.trim();
  if (trimmed.length < 4) return trimmed;
  return `•••• ${trimmed.slice(-4)}`;
}
