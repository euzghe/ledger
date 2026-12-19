"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type Account } from "@/lib/api";
import { toMinorUnits } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Alert, Button, Field, Input, Select, type Message } from "@/components/ui";

interface Props {
  accounts: Account[];
  onTransferred: () => void;
}

/** Onay bekleyen transfer: kullanıcı "Onayla" diyene kadar gönderilmez. */
interface Pending {
  fromId: string;
  toId: string;
  amount: number;
  description: string | null;
}

export default function TransferForm({ accounts, onTransferred }: Props) {
  const { t, money } = useI18n();
  const userAccounts = accounts.filter((a) => a.kind === "USER");
  const nameOf = (id: string) => accounts.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  // Aynı içerikle tekrar denemede AYNI anahtar kullanılır → çift ödeme olmaz.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [pending, setPending] = useState<Pending | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const from = userAccounts.find((a) => a.id === fromId);

  /** Kullanıcı formu değiştirirse bu artık YENİ bir istek → yeni anahtar. */
  function edit(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setIdempotencyKey(crypto.randomUUID());
    };
  }

  function handleReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const minor = toMinorUnits(amount);
    if (!fromId || !toId) return setMessage({ kind: "error", text: t("errSelectBoth") });
    if (fromId === toId) return setMessage({ kind: "error", text: t("errSameAccount") });
    if (minor === null) return setMessage({ kind: "error", text: t("errAmount") });

    setPending({ fromId, toId, amount: minor, description: description.trim() || null });
  }

  async function handleConfirm() {
    if (!pending) return;
    setSubmitting(true);
    try {
      await api.transfer(
        {
          fromAccountId: pending.fromId,
          toAccountId: pending.toId,
          amount: pending.amount,
          description: pending.description,
        },
        idempotencyKey,
      );
      setMessage({ kind: "success", text: t("sent", { amount: money(pending.amount) }) });
      setAmount("");
      setDescription("");
      setPending(null);
      setIdempotencyKey(crypto.randomUUID()); // yeni işlem → yeni anahtar
      onTransferred();
    } catch (err) {
      if (err instanceof ApiError) {
        // İş kuralı hatası: onay kutusunu kapat, kullanıcı düzeltsin
        setPending(null);
        const insufficient = err.status === 422 && err.message.startsWith("Insufficient funds") && from;
        setMessage({
          kind: "error",
          text: insufficient
            ? t("errInsufficient", { name: from.name, amount: money(from.availableBalance, from.currency) })
            : err.message,
        });
      } else {
        // Ağ hatası: onay kutusu açık kalır, "Onayla" aynı anahtarla güvenle tekrar denenebilir
        setMessage({ kind: "error", text: t("errNetwork") });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <form onSubmit={handleReview}>
        <fieldset disabled={pending !== null} className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("from")}
            hint={from && t("availableLabel", { amount: money(from.availableBalance, from.currency) })}
          >
            <Select value={fromId} onChange={(e) => edit(setFromId)(e.target.value)}>
              <option value="">{t("selectAccount")}</option>
              {userAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t("to")}>
            <Select value={toId} onChange={(e) => edit(setToId)(e.target.value)}>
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
            <Input
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => edit(setAmount)(e.target.value)}
            />
          </Field>

          <Field label={t("description")}>
            <Input
              placeholder={t("optional")}
              value={description}
              onChange={(e) => edit(setDescription)(e.target.value)}
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
            <span className="text-xs text-slate-600" title={t("requestIdHint")}>
              {t("requestId")}: <span className="font-mono">{idempotencyKey.slice(0, 8)}…</span>
            </span>
            <Button type="submit">{t("review")}</Button>
          </div>
        </fieldset>
      </form>

      {pending && (
        <div className="mt-4 rounded-lg border border-slate-300 bg-slate-50 p-4" role="group" aria-label={t("review")}>
          <p className="text-sm font-medium text-slate-900">
            {t("confirmTransfer", {
              amount: money(pending.amount),
              from: nameOf(pending.fromId),
              to: nameOf(pending.toId),
            })}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPending(null)} disabled={submitting}>
              {t("cancel")}
            </Button>
            <Button onClick={handleConfirm} disabled={submitting} autoFocus>
              {submitting ? t("sending") : t("confirm")}
            </Button>
          </div>
        </div>
      )}

      <Alert message={message} />
    </div>
  );
}