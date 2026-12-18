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

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`GET ${path} failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  accounts: () => get<Account[]>("/accounts"),
  reconciliation: () => get<ReconciliationReport>("/reconciliation"),
};