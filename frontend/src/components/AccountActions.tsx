"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type Account } from "@/lib/api";
import { formatMoney, toMinorUnits } from "@/lib/format";

interface Props {
  accounts: Account[];
  onChanged: () => void;
}

type Message = { kind: "success" | "error"; text: string } | null;

/** Backend hatasını okunur metne çevirir (alan hataları varsa onları gösterir). */
function errorText(err: unknown): string {
  if (err instanceof ApiError) {
    return err.errors ? Object.values(err.errors).join(" · ") : err.message;
  }
  return "Network error. Please try again.";
}

function Alert({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        message.kind === "success" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
      }`}
    >
      {message.text}
    </p>
  );
}

export default function AccountActions({ accounts, onChanged }: Props) {
  const userAccounts = accounts.filter((a) => a.kind === "USER");

  // --- Yeni hesap ---
  const [name, setName] = useState("");
  const [opening, setOpening] = useState(false);
  const [openMessage, setOpenMessage] = useState<Message>(null);

  // --- Para yatırma ---
  const [depositTo, setDepositTo] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositing, setDepositing] = useState(false);
  const [depositMessage, setDepositMessage] = useState<Message>(null);

  async function handleOpen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOpenMessage(null);
    setOpening(true);
    try {
      const account = await api.createAccount(name.trim(), "TRY");
      setOpenMessage({ kind: "success", text: `Opened "${account.name}".` });
      setName("");
      onChanged();
    } catch (err) {
      setOpenMessage({ kind: "error", text: errorText(err) });
    } finally {
      setOpening(false);
    }
  }

  async function handleDeposit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDepositMessage(null);

    const minor = toMinorUnits(depositAmount);
    if (!depositTo) {
      setDepositMessage({ kind: "error", text: "Please select an account." });
      return;
    }
    if (minor === null) {
      setDepositMessage({ kind: "error", text: "Enter a positive amount, e.g. 50." });
      return;
    }

    setDepositing(true);
    try {
      await api.deposit(depositTo, minor, "Deposit");
      setDepositMessage({ kind: "success", text: `Deposited ${formatMoney(minor)}.` });
      setDepositAmount("");
      onChanged();
    } catch (err) {
      setDepositMessage({ kind: "error", text: errorText(err) });
    } finally {
      setDepositing(false);
    }
  }

  return (
    <div className="mb-8 grid gap-6 sm:grid-cols-2">
      {/* ---------- Open account ---------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Open account</h2>
        <form onSubmit={handleOpen} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-slate-700">Account name</span>
            <input
              placeholder="e.g. Ozge Yatirim"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <p className="text-xs text-slate-500">Currency: TRY</p>
          <button
            type="submit"
            disabled={opening}
            className="self-end rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {opening ? "Opening…" : "Open account"}
          </button>
        </form>
        <Alert message={openMessage} />
      </section>

      {/* ---------- Deposit ---------- */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">Deposit</h2>
        <form onSubmit={handleDeposit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-slate-700">To account</span>
            <select
              value={depositTo}
              onChange={(e) => setDepositTo(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="">Select account…</option>
              {userAccounts.map((a) => (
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
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <button
            type="submit"
            disabled={depositing}
            className="self-end rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {depositing ? "Depositing…" : "Deposit"}
          </button>
        </form>
        <Alert message={depositMessage} />
      </section>
    </div>
  );
}