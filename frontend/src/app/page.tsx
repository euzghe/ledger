"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { api, type Account, type EntryType, type JournalEntry, type ReconciliationReport } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import TransferForm from "@/components/TransferForm";
import { DepositForm, OpenAccountForm } from "@/components/AccountActions";
import HoldsPanel from "@/components/HoldsPanel";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600";

const ENTRY_STYLES: Record<EntryType, string> = {
  DEPOSIT: "bg-emerald-100 text-emerald-900",
  TRANSFER: "bg-sky-100 text-sky-900",
  CAPTURE: "bg-amber-100 text-amber-900",
  REVERSAL: "bg-red-100 text-red-900",
};

/* ---------- Dil düğmesi (EN | TR) ---------- */
function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("language")} className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
      {(["en", "tr"] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={`rounded-md px-3 py-1 font-medium ${focusRing} ${
            lang === l ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/* ---------- İşlemler: erişilebilir sekmeler (ok tuşlarıyla gezilebilir) ---------- */
type Tab = "transfer" | "deposit" | "open";
const TABS: Tab[] = ["transfer", "deposit", "open"];

function ActionsPanel({ accounts, onChanged }: { accounts: Account[]; onChanged: () => void }) {
  const { t } = useI18n();
  const [active, setActive] = useState<Tab>("transfer");
  const labels: Record<Tab, string> = {
    transfer: t("tabTransfer"),
    deposit: t("tabDeposit"),
    open: t("tabOpen"),
  };

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const step = e.key === "ArrowRight" ? 1 : TABS.length - 1;
    const next = TABS[(TABS.indexOf(active) + step) % TABS.length];
    setActive(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  return (
    <section aria-label={t("actions")} className="mb-8 rounded-xl border border-slate-200 bg-white shadow-sm">
      <div role="tablist" aria-label={t("actions")} onKeyDown={handleKeyDown} className="flex border-b border-slate-200 px-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            id={`tab-${tab}`}
            role="tab"
            type="button"
            aria-selected={active === tab}
            aria-controls={`panel-${tab}`}
            tabIndex={active === tab ? 0 : -1}
            onClick={() => setActive(tab)}
            className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium ${focusRing} ${
              active === tab ? "border-slate-900 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            {labels[tab]}
          </button>
        ))}
      </div>

      {/* Paneller gizlenir ama silinmez: sekme değişince yazılanlar kaybolmaz */}
      <div id="panel-transfer" role="tabpanel" aria-labelledby="tab-transfer" hidden={active !== "transfer"} className="p-6">
        <TransferForm accounts={accounts} onTransferred={onChanged} />
      </div>
      <div id="panel-deposit" role="tabpanel" aria-labelledby="tab-deposit" hidden={active !== "deposit"} className="p-6">
        <DepositForm accounts={accounts} onChanged={onChanged} />
      </div>
      <div id="panel-open" role="tabpanel" aria-labelledby="tab-open" hidden={active !== "open"} className="p-6">
        <OpenAccountForm onChanged={onChanged} />
      </div>
    </section>
  );
}

/* ---------- Ana sayfa ---------- */
export default function Home() {
  const { t, money, date } = useI18n();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [report, setReport] = useState<ReconciliationReport | null>(null);
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tüm verileri (yeniden) yükle. Her işlemden sonra da çağrılıyor.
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

  const accountName = (id: string) => accounts?.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Ledger</h1>
            <p className="mt-1 text-slate-600">{t("appSubtitle")}</p>
          </div>
          <LanguageSwitcher />
        </header>

        {error && (
          <div role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-semibold">{t("apiError")}</p>
            <p className="text-sm">
              {error} — {t("apiErrorHint")}
            </p>
          </div>
        )}

        {/* ---------- Mutabakat ---------- */}
        {report && (
          <section
            aria-live="polite"
            className={`mb-8 rounded-xl border p-6 ${
              report.healthy ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">
                {report.healthy ? "✅" : "❌"}
              </span>
              <div>
                <p className="text-lg font-semibold">{report.healthy ? t("balanced") : t("unbalanced")}</p>
                <p className="text-sm text-slate-700">
                  {t("sumOfBalances")}: <b>{money(report.totalBalance)}</b> ·{" "}
                  {t("accountsCount", { n: report.accountCount })} · {t("mismatches", { n: report.mismatchCount })}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ---------- Hesaplar ---------- */}
        <section aria-labelledby="accounts-title" className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 id="accounts-title" className="text-lg font-semibold">
              {t("accounts")}
            </h2>
          </div>

          {!accounts && !error && <p className="px-6 py-8 text-slate-600">{t("loading")}</p>}

          {accounts && (
            // Dar ekranda tablo yatay kayar
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-slate-50 text-left text-slate-600">
                  <tr>
                    <th scope="col" className="px-6 py-3 font-medium">{t("name")}</th>
                    <th scope="col" className="px-6 py-3 font-medium">{t("type")}</th>
                    <th scope="col" className="px-6 py-3 text-right font-medium">{t("balance")}</th>
                    <th scope="col" className="px-6 py-3 text-right font-medium">{t("held")}</th>
                    <th scope="col" className="px-6 py-3 text-right font-medium">{t("available")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <th scope="row" className="px-6 py-3 text-left font-medium">{a.name}</th>
                      <td className="px-6 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            a.kind === "SYSTEM" ? "bg-violet-100 text-violet-900" : "bg-sky-100 text-sky-900"
                          }`}
                        >
                          {t(`kind_${a.kind}` as const)}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right tabular-nums">{money(a.balance, a.currency)}</td>
                      <td className="px-6 py-3 text-right tabular-nums text-amber-800">
                        {a.heldAmount > 0 ? money(a.heldAmount, a.currency) : "—"}
                      </td>
                      <td className="px-6 py-3 text-right font-semibold tabular-nums">
                        {money(a.availableBalance, a.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ---------- İşlemler ve provizyonlar ---------- */}
        {accounts && <ActionsPanel accounts={accounts} onChanged={load} />}
        {accounts && <HoldsPanel accounts={accounts} onChanged={load} />}

        {/* ---------- Defter ---------- */}
        <section aria-labelledby="ledger-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-6 py-4">
            <h2 id="ledger-title" className="text-lg font-semibold">
              {t("ledger")}
            </h2>
            <p className="text-xs text-slate-600">{t("ledgerHint")}</p>
          </div>

          {!entries && !error && <p className="px-6 py-8 text-slate-600">{t("loading")}</p>}
          {entries && entries.length === 0 && <p className="px-6 py-8 text-slate-600">{t("noEntries")}</p>}

          <ul className="divide-y divide-slate-100">
            {entries?.map((entry) => {
              const sum = entry.postings.reduce((total, p) => total + p.amount, 0);
              return (
                <li key={entry.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ENTRY_STYLES[entry.type]}`}>
                        {t(`entry_${entry.type}` as const)}
                      </span>
                      <span className="font-medium">{entry.description ?? "—"}</span>
                    </div>
                    <time dateTime={entry.createdAt} className="text-xs text-slate-600">
                      {date(entry.createdAt)}
                    </time>
                  </div>

                  <div className="mt-3 space-y-1 pl-1 text-sm">
                    {entry.postings.map((p, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-slate-700">{accountName(p.accountId)}</span>
                        <span className={`tabular-nums ${p.amount < 0 ? "text-red-700" : "text-emerald-700"}`}>
                          {p.amount > 0 ? "+" : ""}
                          {money(p.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-dashed border-slate-200 pt-1 text-xs text-slate-600">
                      <span>{t("sum")}</span>
                      <span className="tabular-nums">
                        {money(sum)} {sum === 0 ? "✓" : "✗"}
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