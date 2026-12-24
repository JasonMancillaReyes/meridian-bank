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

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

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

export function getMe(token: string): Promise<MeResponse> {
  return requestJson<MeResponse>('/api/v1/auth/me', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function getAccounts(token: string): Promise<AccountSummaryResponse[]> {
  return requestJson<AccountSummaryResponse[]>('/api/v1/accounts', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
}

export function getAccountTransactions(
  token: string,
  accountId: string,
  page = 0,
  size = 10,
): Promise<PagedResponse<TransactionResponse>> {
  return requestJson<PagedResponse<TransactionResponse>>(
    `/api/v1/accounts/${encodeURIComponent(accountId)}/transactions?page=${page}&size=${size}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );
}

export function createTransfer(
  token: string,
  idempotencyKey: string,
  payload: TransferRequest,
): Promise<TransferResponse> {
  return requestJson<TransferResponse>('/api/v1/transfers', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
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

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}
