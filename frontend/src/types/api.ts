export interface UserResponse {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
}

export interface AccountSummaryResponse {
  id: string;
  accountNumber: string;
  currency: string;
  balance: number;
  status: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserResponse;
  accounts: AccountSummaryResponse[];
}

export interface MeResponse {
  user: UserResponse;
  accounts: AccountSummaryResponse[];
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TransferRequest {
  sourceAccountId: string;
  destinationAccountNumber: string;
  amount: number;
  description?: string;
}

export interface TransferResponse {
  transactionId: string;
  idempotencyKey: string;
  type: string;
  status: string;
  sourceAccountId: string;
  sourceAccountNumber: string;
  destinationAccountNumber: string;
  amount: number;
  currency: string;
  description: string | null;
  sourceBalanceAfter: number;
  createdAt: string;
  idempotentReplay: boolean;
}

export interface TransactionResponse {
  id: string;
  idempotencyKey: string | null;
  type: string;
  direction: 'INCOMING' | 'OUTGOING';
  sourceAccountId: string | null;
  sourceAccountNumber: string | null;
  destinationAccountId: string | null;
  destinationAccountNumber: string | null;
  amount: number;
  currency: string;
  status: string;
  description: string | null;
  createdAt: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors?: Record<string, string>;
}
