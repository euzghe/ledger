"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, type Account, type Hold, type HoldStatus } from "@/lib/api";
import { formatMoney, toMinorUnits } from "@/lib/format";

interface Props {
  accounts: Account[];
  onChanged: () => void;
}

type Message = { kind: "success" | "error"; text: string } | null;

const STATUS_STYLES: Record<HoldStatus, string> = {
  ACTIVE: "bg-amber-100 text-amber-700",
  CAPTURED: "bg-emerald-100 text-emerald-700",
  VOIDED: "bg-slate-200 text-slate-600",
  EXPIRED: "bg-red-100 text-red-700",
};

/** Kalan süreyi "4:32 left" biçiminde gösterir. */
function remaining(expiresAt: string, now: number): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "expiring…";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds} left`;
}

function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    return err.errors ? Object.values(err.errors).join(" · ") : err.message;
  }
  return "Network error. Please try again.";
}

export default function HoldsPanel({ accounts, onChanged }: Props) {
  const userAccounts = accounts.filter((a) => a.kind === "USER");
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  const [holds, setHolds] = useState<Hold[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [minutes, setMinutes] = useState("10");
  const [placing, setPlacing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const loadHolds = useCallback(() => {
    api.holds().then(setHolds).catch(() => {});
  }, []);

  const refreshAll = useCallback(() => {
    loadHolds();
    onChanged();
  }, [loadHolds, onChanged]);

  // İlk yükleme
  useEffect(() => {
    loadHolds();
  }, [loadHolds]);

  // Geri sayım için saniyede bir saati güncelle
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Aktif provizyon varsa 5 sn'de bir sunucudan yenile (süresi dolanları görmek için)
  const hasActive = holds.some((h) => h.status === "ACTIVE");
  useEffect(() => {
    if (!hasActive) return;
    const poll = setInterval(refreshAll, 5000);
    return () => clearInterval(poll);
  }, [hasActive, refreshAll]);

  async function handlePlace(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const minor = toMinorUnits(amount);
    const ttlSeconds = Math.round(Number(minutes.replace(",", ".")) * 60);
    if (!fromId || !toId || fromId === toId) {
      setMessage({ kind: "error", text: "Select two different accounts." });
      return;
    }
    if (minor === null) {
      setMessage({ kind: "error", text: "Enter a positive amount." });
      return;
    }
    if (!Number.isFinite(ttlSeconds) || ttlSeconds < 1) {
      setMessage({ kind: "error", text: "Enter a valid duration, e.g. 10 or 0,25 (15 seconds)." });
      return;
    }

    setPlacing(true);
    try {
      await api.createHold(fromId, toId, minor, ttlSeconds);
      setMessage({ kind: "success", text: `Placed a hold of ${formatMoney(minor)}.` });
      setAmount("");
      refreshAll();
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
    } finally {
      setPlacing(false);
    }
  }

  async function handleAction(hold: Hold, action: "capture" | "void") {
    setMessage(null);
    setBusyId(hold.id);
    try {
      if (action === "capture") {
        await api.captureHold(hold.id);
        setMessage({ kind: "success", text: `Captured ${formatMoney(hold.amount)}.` });
      } else {
        await api.voidHold(hold.id);
        setMessage({ kind: "success", text: `Released ${formatMoney(hold.amount)}.` });
      }
      refreshAll();
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
      refreshAll();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">Authorization holds</h2>
        <p className="text-xs text-slate-500">Reserve → capture / void · auto-expires</p>
      </div>

      <form onSubmit={handlePlace} className="grid gap-3 sm:grid-cols-5 sm:items-end">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Customer</span>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Select…</option>
            {userAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Merchant</span>
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Select…</option>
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
          <span className="font-medium text-slate-700">Expires in (min)</span>
          <input
            inputMode="decimal"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <button
          type="submit"
          disabled={placing}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-white hover:bg-amber-400 disabled:opacity-50"
        >
          {placing ? "Placing…" : "Place hold"}
        </button>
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

      <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
        {holds.length === 0 && <li className="py-4 text-sm text-slate-500">No holds yet.</li>}
        {holds.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[h.status]}`}>
                {h.status}
              </span>
              <span className="font-semibold tabular-nums">{formatMoney(h.amount)}</span>
              <span className="text-slate-500">
                {nameOf(h.accountId)} → {nameOf(h.toAccountId)}
              </span>
            </div>

            {h.status === "ACTIVE" ? (
              <div className="flex items-center gap-2">
                <span className="w-24 text-right font-mono text-xs text-amber-600">
                  {remaining(h.expiresAt, now)}
                </span>
                <button
                  onClick={() => handleAction(h, "capture")}
                  disabled={busyId === h.id}
                  className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  Capture
                </button>
                <button
                  onClick={() => handleAction(h, "void")}
                  disabled={busyId === h.id}
                  className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Void
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                {h.status === "CAPTURED" && h.captureEntryId
                  ? `entry ${h.captureEntryId.slice(0, 8)}…`
                  : "funds released"}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}