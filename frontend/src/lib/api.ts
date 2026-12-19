export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export type AccountKind = "USER" | "SYSTEM";

export interface Account {
  id: string;
  name: string;
  currency: string;
  kind: AccountKind;
  balance: number;
  heldAmount: number;
  availableBalance: number;
  createdAt: string;
}

export interface AccountReconciliation {
  accountId: string;
  name: string;
  balance: number;
  postingsTotal: number;
  matches: boolean;
}

export interface ReconciliationReport {
  healthy: boolean;
  totalBalance: number;
  accountCount: number;
  mismatchCount: number;
  accounts: AccountReconciliation[];
  checkedAt: string;
}

export type EntryType = "DEPOSIT" | "TRANSFER" | "CAPTURE" | "REVERSAL";

export interface Posting {
  accountId: string;
  amount: number;
}

export interface JournalEntry {
  id: string;
  type: EntryType;
  description: string | null;
  createdAt: string;
  postings: Posting[];
}

export interface TransferRequest {
  fromAccountId: string;
  toAccountId: string;
  amount: number; // kuruş
  description: string | null;
}

export type HoldStatus = "ACTIVE" | "CAPTURED" | "VOIDED" | "EXPIRED";

export interface Hold {
  id: string;
  accountId: string;
  toAccountId: string;
  amount: number;
  status: HoldStatus;
  expiresAt: string;
  captureEntryId: string | null;
  createdAt: string;
}

/** Backend'in ProblemDetail (RFC 9457) hata cevabını taşır. */
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string>;

  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function handle<T>(res: Response, path: string): Promise<T> {
  if (res.ok) {
    return res.json() as Promise<T>;
  }
  let message = `${path} failed with status ${res.status}`;
  let errors: Record<string, string> | undefined;
  try {
    const body = await res.json();
    message = body.detail ?? body.title ?? message;
    errors = body.errors;
  } catch {
    // gövde JSON değilse varsayılan mesajı kullan
  }
  throw new ApiError(res.status, message, errors);
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  return handle<T>(res, path);
}

async function post<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  return handle<T>(res, path);
}

export const api = {
  accounts: () => get<Account[]>("/accounts"),
  reconciliation: () => get<ReconciliationReport>("/reconciliation"),
  entries: () => get<JournalEntry[]>("/entries"),
  holds: () => get<Hold[]>("/holds"),
  createAccount: (name: string, currency: string) =>
    post<Account>("/accounts", { name, currency }),
  deposit: (accountId: string, amount: number, description: string | null) =>
    post<JournalEntry>("/deposits", { accountId, amount, description }),
  transfer: (request: TransferRequest, idempotencyKey: string) =>
    post<JournalEntry>("/transfers", request, { "Idempotency-Key": idempotencyKey }),
  createHold: (accountId: string, toAccountId: string, amount: number, ttlSeconds: number) =>
    post<Hold>("/holds", { accountId, toAccountId, amount, ttlSeconds }),
  captureHold: (id: string) => post<Hold>(`/holds/${id}/capture`, {}),
  voidHold: (id: string) => post<Hold>(`/holds/${id}/void`, {}),
};