"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type Account } from "@/lib/api";
import { formatMoney } from "@/lib/format";

interface Props {
  accounts: Account[];
  onTransferred: () => void;
}

/** "12,50" veya "12.50" → 1250 kuruş. Geçersizse null. */
function toMinorUnits(input: string): number | null {
  const value = Number(input.replace(",", ".").trim());
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

export default function TransferForm({ accounts, onTransferred }: Props) {
  const userAccounts = accounts.filter((a) => a.kind === "USER");

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  // Bu form denemesinin anahtarı. Başarılı olana kadar AYNI kalır → tekrar gönderim güvenli.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const from = userAccounts.find((a) => a.id === fromId);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const minor = toMinorUnits(amount);
    if (!fromId || !toId) {
      setMessage({ kind: "error", text: "Please select both accounts." });
      return;
    }
    if (fromId === toId) {
      setMessage({ kind: "error", text: "Choose two different accounts." });
      return;
    }
    if (minor === null) {
      setMessage({ kind: "error", text: "Enter a positive amount, e.g. 12,50." });
      return;
    }

    setSubmitting(true);
    try {
      await api.transfer(
        { fromAccountId: fromId, toAccountId: toId, amount: minor, description: description.trim() || null },
        idempotencyKey,
      );
      setMessage({ kind: "success", text: `Sent ${formatMoney(minor)} successfully.` });
      setAmount("");
      setDescription("");
      setIdempotencyKey(crypto.randomUUID()); // yeni işlem → yeni anahtar
      onTransferred();
        } catch (err) {
          let text = "Network error. You can safely retry — the same Idempotency-Key will be reused.";
          if (err instanceof ApiError) {
            text =
              err.status === 422 && err.message.startsWith("Insufficient funds") && from
                ? `Not enough available balance in ${from.name} (${formatMoney(from.availableBalance, from.currency)} available).`
                : err.message;
          }
          setMessage({ kind: "error", text });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold">New transfer</h2>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">From</span>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Select account…</option>
            {userAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          {from && (
            <span className="text-xs text-slate-500">
              Available: {formatMoney(from.availableBalance, from.currency)}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">To</span>
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Select account…</option>
            {userAccounts
              .filter((a) => a.id !== fromId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Amount (TRY)</span>
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Description</span>
          <input
            placeholder="Optional"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <div className="flex items-center justify-between gap-4 sm:col-span-2">
          <span className="truncate font-mono text-xs text-slate-400">
            Idempotency-Key: {idempotencyKey.slice(0, 8)}…
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {submitting ? "Sending…" : "Send transfer"}
          </button>
        </div>
      </form>

      {message && (
        <p
          className={`mt-4 rounded-lg px-4 py-2 text-sm ${
            message.kind === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}