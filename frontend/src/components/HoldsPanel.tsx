"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, ApiError, type Account, type Hold, type HoldStatus } from "@/lib/api";
import { toMinorUnits } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Alert, Button, Field, Input, Select, type Message } from "@/components/ui";

interface Props {
  accounts: Account[];
  onChanged: () => void;
}

// Koyu yazı + açık zemin: hepsi WCAG AA kontrastını geçer
const STATUS_STYLES: Record<HoldStatus, string> = {
  ACTIVE: "bg-amber-100 text-amber-900",
  CAPTURED: "bg-emerald-100 text-emerald-900",
  VOIDED: "bg-slate-200 text-slate-800",
  EXPIRED: "bg-red-100 text-red-900",
};

type Action = "capture" | "void";

export default function HoldsPanel({ accounts, onChanged }: Props) {
  const { t, money } = useI18n();
  const userAccounts = accounts.filter((a) => a.kind === "USER");
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  const [holds, setHolds] = useState<Hold[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [minutes, setMinutes] = useState("10");
  const [placing, setPlacing] = useState(false);
  const [confirming, setConfirming] = useState<{ id: string; action: Action } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const errorText = (err: unknown) =>
    err instanceof ApiError
      ? err.errors
        ? Object.values(err.errors).join(" · ")
        : err.message
      : t("networkError");

  /** Kalan süre: "4:32 left" / "4:32 kaldı" */
  function remaining(expiresAt: string): string {
    const ms = new Date(expiresAt).getTime() - now;
    if (ms <= 0) return t("expiring");
    const total = Math.floor(ms / 1000);
    const time = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
    return t("left", { time });
  }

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
    if (!fromId || !toId) return setMessage({ kind: "error", text: t("errSelectBoth") });
    if (fromId === toId) return setMessage({ kind: "error", text: t("errSameAccount") });
    if (minor === null) return setMessage({ kind: "error", text: t("errAmount") });
    if (!Number.isFinite(ttlSeconds) || ttlSeconds < 1) {
      return setMessage({ kind: "error", text: t("errDuration") });
    }

    setPlacing(true);
    try {
      await api.createHold(fromId, toId, minor, ttlSeconds);
      setMessage({ kind: "success", text: t("placed", { amount: money(minor) }) });
      setAmount("");
      refreshAll();
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
    } finally {
      setPlacing(false);
    }
  }

  async function handleAction(hold: Hold, action: Action) {
    setMessage(null);
    setConfirming(null);
    setBusyId(hold.id);
    try {
      if (action === "capture") {
        await api.captureHold(hold.id);
        setMessage({ kind: "success", text: t("captured", { amount: money(hold.amount) }) });
      } else {
        await api.voidHold(hold.id);
        setMessage({ kind: "success", text: t("released", { amount: money(hold.amount) }) });
      }
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
    } finally {
      setBusyId(null);
      refreshAll();
    }
  }

  return (
    <section aria-labelledby="holds-title" className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 id="holds-title" className="text-lg font-semibold">
        {t("holds")}
      </h2>
      <p className="mb-4 mt-1 text-sm text-slate-600">{t("holdsHint")}</p>

      <form onSubmit={handlePlace} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Field label={t("customer")}>
          <Select value={fromId} onChange={(e) => setFromId(e.target.value)}>
            <option value="">{t("selectAccount")}</option>
            {userAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={t("merchant")}>
          <Select value={toId} onChange={(e) => setToId(e.target.value)}>
            <option value="">{t("selectAccount")}</option>
            {userAccounts
              .filter((a) => a.id !== fromId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </Select>
        </Field>

        <Field label={t("amount")}>
          <Input inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>

        <Field label={t("expiresIn")}>
          <Input inputMode="decimal" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>

        <Button type="submit" variant="warning" disabled={placing}>
          {placing ? t("placing") : t("placeHold")}
        </Button>
      </form>

      <Alert message={message} />

      <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
        {holds.length === 0 && <li className="py-4 text-sm text-slate-600">{t("noHolds")}</li>}
        {holds.map((h) => {
          const isConfirming = confirming?.id === h.id;
          return (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[h.status]}`}>
                  {t(`status_${h.status}` as const)}
                </span>
                <span className="font-semibold tabular-nums">{money(h.amount)}</span>
                <span className="text-slate-600">
                  {nameOf(h.accountId)} → {nameOf(h.toAccountId)}
                </span>
              </div>

              {h.status !== "ACTIVE" ? (
                <span className="text-xs text-slate-600">
                  {h.status === "CAPTURED" && h.captureEntryId
                    ? t("entryRef", { id: `${h.captureEntryId.slice(0, 8)}…` })
                    : t("fundsReleased")}
                </span>
              ) : isConfirming ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-900">
                    {confirming.action === "capture"
                      ? t("confirmCapture", { amount: money(h.amount) })
                      : t("confirmVoid", { amount: money(h.amount) })}
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setConfirming(null)}>
                    {t("cancel")}
                  </Button>
                  <Button size="sm" onClick={() => handleAction(h, confirming.action)} autoFocus>
                    {t("confirm")}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="w-24 text-right font-mono text-xs text-amber-800">{remaining(h.expiresAt)}</span>
                  <Button
                    size="sm"
                    variant="success"
                    disabled={busyId === h.id}
                    onClick={() => setConfirming({ id: h.id, action: "capture" })}
                  >
                    {t("capture")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busyId === h.id}
                    onClick={() => setConfirming({ id: h.id, action: "void" })}
                  >
                    {t("void")}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}