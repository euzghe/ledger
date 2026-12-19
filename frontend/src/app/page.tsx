"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type Account,
  type EntryType,
  type JournalEntry,
  type ReconciliationReport,
} from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import TransferForm from "@/components/TransferForm";
import AccountActions from "@/components/AccountActions";
import HoldsPanel from "@/components/HoldsPanel";

const ENTRY_STYLES: Record<EntryType, string> = {
  DEPOSIT: "bg-emerald-100 text-emerald-700",
  TRANSFER: "bg-sky-100 text-sky-700",
  CAPTURE: "bg-amber-100 text-amber-700",
  REVERSAL: "bg-red-100 text-red-700",
};

export default function Home() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tüm verileri (yeniden) yükle. Transferden sonra da çağrılıyor.
  const load = useCallback(() => {
    Promise.all([api.accounts(), api.reconciliation(), api.entries()])
      .then(([accountList, reconciliation, entryList]) => {
        setAccounts(accountList);
        setReport(reconciliation);
        setEntries(entryList);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const accountName = (id: string) =>
    accounts?.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Ledger</h1>
          <p className="mt-1 text-slate-500">Double-entry payment engine dashboard</p>
        </header>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            <p className="font-semibold">Could not reach the API</p>
            <p className="text-sm">{error} — is the backend running on port 8080?</p>
          </div>
        )}

        {report && (
          <section
            className={`mb-8 rounded-xl border p-6 ${
              report.healthy ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">{report.healthy ? "✅" : "❌"}</span>
              <div>
                <p className="text-lg font-semibold">
                  {report.healthy ? "Ledger is balanced" : "Ledger is out of balance"}
                </p>
                <p className="text-sm text-slate-600">
                  Sum of all balances: <b>{formatMoney(report.totalBalance)}</b> ·{" "}
                  {report.accountCount} accounts · {report.mismatchCount} mismatches
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ---------- Transfer ---------- */}
        {accounts && <TransferForm accounts={accounts} onTransferred={load} />}
        {accounts && <AccountActions accounts={accounts} onChanged={load} />}
        {accounts && <HoldsPanel accounts={accounts} onChanged={load} />}

        {/* ---------- Accounts ---------- */}
        <section className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-semibold">Accounts</h2>
          </div>

          {!accounts && !error && <p className="px-6 py-8 text-slate-500">Loading…</p>}

          {accounts && (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-medium">Name</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 text-right font-medium">Balance</th>
                  <th className="px-6 py-3 text-right font-medium">Held</th>
                  <th className="px-6 py-3 text-right font-medium">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3 font-medium">{a.name}</td>
                    <td className="px-6 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          a.kind === "SYSTEM" ? "bg-violet-100 text-violet-700" : "bg-sky-100 text-sky-700"
                        }`}
                      >
                        {a.kind}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-right tabular-nums">{formatMoney(a.balance, a.currency)}</td>
                    <td className="px-6 py-3 text-right tabular-nums text-amber-600">
                      {a.heldAmount > 0 ? formatMoney(a.heldAmount, a.currency) : "—"}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold tabular-nums">
                      {formatMoney(a.availableBalance, a.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* ---------- Ledger ---------- */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-baseline justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="text-lg font-semibold">Ledger</h2>
            <p className="text-xs text-slate-500">Append-only · every entry sums to zero</p>
          </div>

          {!entries && !error && <p className="px-6 py-8 text-slate-500">Loading…</p>}
          {entries && entries.length === 0 && (
            <p className="px-6 py-8 text-slate-500">No entries yet.</p>
          )}

          <ul className="divide-y divide-slate-100">
            {entries?.map((entry) => {
              const sum = entry.postings.reduce((total, p) => total + p.amount, 0);
              return (
                <li key={entry.id} className="px-6 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ENTRY_STYLES[entry.type]}`}>
                        {entry.type}
                      </span>
                      <span className="font-medium">{entry.description ?? "—"}</span>
                    </div>
                    <span className="text-xs text-slate-500">{formatDate(entry.createdAt)}</span>
                  </div>

                  <div className="mt-3 space-y-1 pl-1 text-sm">
                    {entry.postings.map((p, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-slate-600">{accountName(p.accountId)}</span>
                        <span
                          className={`tabular-nums ${p.amount < 0 ? "text-red-600" : "text-emerald-600"}`}
                        >
                          {p.amount > 0 ? "+" : ""}
                          {formatMoney(p.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-dashed border-slate-200 pt-1 text-xs text-slate-500">
                      <span>Sum</span>
                      <span className="tabular-nums">
                        {formatMoney(sum)} {sum === 0 ? "✓" : "✗"}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}