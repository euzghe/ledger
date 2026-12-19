"use client";

import { useState, type FormEvent } from "react";
import { api, ApiError, type Account } from "@/lib/api";
import { toMinorUnits } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { Alert, Button, Field, Input, Select, type Message } from "@/components/ui";

/** Backend hatasını okunur metne çevirir (alan hataları varsa onları gösterir). */
function useErrorText() {
  const { t } = useI18n();
  return (err: unknown) => {
    if (err instanceof ApiError) {
      return err.errors ? Object.values(err.errors).join(" · ") : err.message;
    }
    return t("networkError");
  };
}

export function OpenAccountForm({ onChanged }: { onChanged: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const [name, setName] = useState("");
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function handleOpen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    setOpening(true);
    try {
      const account = await api.createAccount(name.trim(), "TRY");
      setMessage({ kind: "success", text: t("opened", { name: account.name }) });
      setName("");
      onChanged();
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
    } finally {
      setOpening(false);
    }
  }

  return (
    <div>
      <form onSubmit={handleOpen} className="grid gap-4 sm:grid-cols-2 sm:items-end">
        <Field label={t("accountName")} hint={t("currencyNote")}>
          <Input placeholder={t("accountNamePh")} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="flex justify-end sm:pb-5">
          <Button type="submit" disabled={opening}>
            {opening ? t("opening") : t("openAccount")}
          </Button>
        </div>
      </form>
      <Alert message={message} />
    </div>
  );
}

export function DepositForm({ accounts, onChanged }: { accounts: Account[]; onChanged: () => void }) {
  const { t, money } = useI18n();
  const errorText = useErrorText();
  const userAccounts = accounts.filter((a) => a.kind === "USER");

  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [depositing, setDepositing] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function handleDeposit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);

    const minor = toMinorUnits(amount);
    if (!accountId) return setMessage({ kind: "error", text: t("errSelectAccount") });
    if (minor === null) return setMessage({ kind: "error", text: t("errAmount") });

    setDepositing(true);
    try {
      await api.deposit(accountId, minor, "Deposit");
      setMessage({ kind: "success", text: t("deposited", { amount: money(minor) }) });
      setAmount("");
      onChanged();
    } catch (err) {
      setMessage({ kind: "error", text: errorText(err) });
    } finally {
      setDepositing(false);
    }
  }

  return (
    <div>
      <form onSubmit={handleDeposit} className="grid gap-4 sm:grid-cols-3 sm:items-end">
        <Field label={t("toAccount")}>
          <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">{t("selectAccount")}</option>
            {userAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("amount")}>
          <Input inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" variant="success" disabled={depositing}>
            {depositing ? t("depositing") : t("deposit")}
          </Button>
        </div>
      </form>
      <Alert message={message} />
    </div>
  );
}