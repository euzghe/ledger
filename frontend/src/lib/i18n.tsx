"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { formatDate, formatMoney } from "@/lib/format";

export type Lang = "en" | "tr";

const en = {
  appSubtitle: "Double-entry payment engine dashboard",
  language: "Language",
  apiError: "Could not reach the API",
  apiErrorHint: "Is the backend running on port 8080?",
  balanced: "Ledger is balanced",
  unbalanced: "Ledger is out of balance",
  sumOfBalances: "Sum of all balances",
  accountsCount: "{n} accounts",
  mismatches: "{n} mismatches",
  accounts: "Accounts",
  name: "Name",
  type: "Type",
  balance: "Balance",
  held: "Held",
  available: "Available",
  loading: "Loading…",
  actions: "Actions",
  tabTransfer: "Transfer",
  tabDeposit: "Deposit",
  tabOpen: "Open account",
  ledger: "Ledger",
  ledgerHint: "Append-only · every entry sums to zero",
  noEntries: "No entries yet.",
  sum: "Sum",
  kind_USER: "User",
  kind_SYSTEM: "System",
  entry_DEPOSIT: "Deposit",
  entry_TRANSFER: "Transfer",
  entry_CAPTURE: "Capture",
  entry_REVERSAL: "Reversal",

  from: "From",
  to: "To",
  amount: "Amount (TRY)",
  description: "Description",
  optional: "Optional",
  selectAccount: "Select account…",
  availableLabel: "Available: {amount}",
  requestId: "Request ID",
  requestIdHint: "Sent as Idempotency-Key: retrying with the same ID never charges twice.",
  review: "Review transfer",
  confirmTransfer: "Send {amount} from {from} to {to}?",
  confirm: "Confirm",
  cancel: "Cancel",
  sending: "Sending…",
  sent: "Sent {amount}.",
  errSelectBoth: "Please select both accounts.",
  errSameAccount: "Choose two different accounts.",
  errAmount: "Enter a positive amount, e.g. 12.50.",
  errInsufficient: "Not enough available balance in {name} ({amount} available).",
  errNetwork: "Network error. You can safely retry — the transfer will not be applied twice.",
  networkError: "Network error. Please try again.",

  accountName: "Account name",
  accountNamePh: "e.g. Savings",
  currencyNote: "Currency: TRY",
  openAccount: "Open account",
  opening: "Opening…",
  opened: 'Opened "{name}".',
  toAccount: "To account",
  deposit: "Deposit",
  depositing: "Depositing…",
  deposited: "Deposited {amount}.",
  errSelectAccount: "Please select an account.",

  holds: "Authorization holds",
  holdsHint:
    "Reserve funds now, then capture (charge) or void (release) them. Holds that are not captured expire automatically.",
  customer: "Customer",
  merchant: "Merchant",
  expiresIn: "Expires in (minutes)",
  placeHold: "Place hold",
  placing: "Placing…",
  placed: "Placed a hold of {amount}.",
  errDuration: "Enter a valid duration, e.g. 10 or 0.25 (15 seconds).",
  noHolds: "No holds yet.",
  capture: "Capture",
  void: "Void",
  confirmCapture: "Charge {amount}?",
  confirmVoid: "Release {amount}?",
  captured: "Captured {amount}.",
  released: "Released {amount}.",
  left: "{time} left",
  expiring: "expiring…",
  fundsReleased: "funds released",
  entryRef: "entry {id}",
  status_ACTIVE: "Active",
  status_CAPTURED: "Captured",
  status_VOIDED: "Voided",
  status_EXPIRED: "Expired",
};

type Key = keyof typeof en;

/** Türkçe sözlük: TypeScript, İngilizce'deki her anahtarın burada da olmasını zorunlu kılar. */
const tr: Record<Key, string> = {
  appSubtitle: "Çift kayıtlı ödeme motoru paneli",
  language: "Dil",
  apiError: "API'ye ulaşılamadı",
  apiErrorHint: "Backend 8080 portunda çalışıyor mu?",
  balanced: "Defter dengede",
  unbalanced: "Defter dengesiz",
  sumOfBalances: "Tüm bakiyelerin toplamı",
  accountsCount: "{n} hesap",
  mismatches: "{n} uyuşmazlık",
  accounts: "Hesaplar",
  name: "Ad",
  type: "Tür",
  balance: "Bakiye",
  held: "Bloke",
  available: "Kullanılabilir",
  loading: "Yükleniyor…",
  actions: "İşlemler",
  tabTransfer: "Transfer",
  tabDeposit: "Para yatır",
  tabOpen: "Hesap aç",
  ledger: "Defter",
  ledgerHint: "Değiştirilemez · her kaydın toplamı sıfır",
  noEntries: "Henüz kayıt yok.",
  sum: "Toplam",
  kind_USER: "Kullanıcı",
  kind_SYSTEM: "Sistem",
  entry_DEPOSIT: "Yatırma",
  entry_TRANSFER: "Transfer",
  entry_CAPTURE: "Tahsilat",
  entry_REVERSAL: "İade",

  from: "Gönderen",
  to: "Alıcı",
  amount: "Tutar (TL)",
  description: "Açıklama",
  optional: "İsteğe bağlı",
  selectAccount: "Hesap seçin…",
  availableLabel: "Kullanılabilir: {amount}",
  requestId: "İstek kimliği",
  requestIdHint: "Idempotency-Key olarak gönderilir: aynı kimlikle tekrar denemek asla iki kez ödeme almaz.",
  review: "Transferi incele",
  confirmTransfer: "{from} hesabından {to} hesabına {amount} gönderilsin mi?",
  confirm: "Onayla",
  cancel: "Vazgeç",
  sending: "Gönderiliyor…",
  sent: "{amount} gönderildi.",
  errSelectBoth: "Lütfen iki hesabı da seçin.",
  errSameAccount: "İki farklı hesap seçin.",
  errAmount: "Pozitif bir tutar girin, örn. 12,50.",
  errInsufficient: "{name} hesabında yeterli kullanılabilir bakiye yok ({amount} kullanılabilir).",
  errNetwork: "Bağlantı hatası. Güvenle tekrar deneyebilirsiniz, transfer iki kez uygulanmaz.",
  networkError: "Bağlantı hatası. Lütfen tekrar deneyin.",

  accountName: "Hesap adı",
  accountNamePh: "örn. Birikim",
  currencyNote: "Para birimi: TL",
  openAccount: "Hesap aç",
  opening: "Açılıyor…",
  opened: '"{name}" açıldı.',
  toAccount: "Hesap",
  deposit: "Para yatır",
  depositing: "Yatırılıyor…",
  deposited: "{amount} yatırıldı.",
  errSelectAccount: "Lütfen bir hesap seçin.",

  holds: "Provizyonlar",
  holdsHint:
    "Parayı şimdi bloke edin, sonra tahsil edin (capture) ya da serbest bırakın (void). Tahsil edilmeyen provizyonların süresi dolunca bloke kendiliğinden kalkar.",
  customer: "Müşteri",
  merchant: "Satıcı",
  expiresIn: "Süre (dakika)",
  placeHold: "Provizyon al",
  placing: "Alınıyor…",
  placed: "{amount} provizyon alındı.",
  errDuration: "Geçerli bir süre girin, örn. 10 ya da 0,25 (15 saniye).",
  noHolds: "Henüz provizyon yok.",
  capture: "Tahsil et",
  void: "İptal et",
  confirmCapture: "{amount} tahsil edilsin mi?",
  confirmVoid: "{amount} serbest bırakılsın mı?",
  captured: "{amount} tahsil edildi.",
  released: "{amount} serbest bırakıldı.",
  left: "{time} kaldı",
  expiring: "süresi doluyor…",
  fundsReleased: "bloke kaldırıldı",
  entryRef: "kayıt {id}",
  status_ACTIVE: "Aktif",
  status_CAPTURED: "Tahsil edildi",
  status_VOIDED: "İptal edildi",
  status_EXPIRED: "Süresi doldu",
};

const DICTIONARIES: Record<Lang, Record<Key, string>> = { en, tr };

const LanguageContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void } | null>(null);

/* Dil tercihi tarayıcıda (localStorage) tutulur; React'e useSyncExternalStore ile bağlanır. */
const listeners = new Set<() => void>();
let currentLang: Lang | null = null;

function readSavedLang(): Lang {
  try {
    return localStorage.getItem("lang") === "tr" ? "tr" : "en";
  } catch {
    return "en"; // localStorage kapalıysa varsayılan dil
  }
}

function getSnapshot(): Lang {
  if (currentLang === null) currentLang = readSavedLang();
  return currentLang;
}

/** Sunucuda localStorage yok: sayfa önce İngilizce çizilir, tarayıcıda kayıtlı dile geçer. */
function getServerSnapshot(): Lang {
  return "en";
}

function subscribe(onChange: () => void) {
  // Başka sekmede dil değişirse bu sekme de güncellenir
  const onStorage = () => {
    currentLang = readSavedLang();
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setLang(next: Lang) {
  currentLang = next;
  try {
    localStorage.setItem("lang", next);
  } catch {
    // kaydedilemese bile bu oturumda dil değişir
  }
  listeners.forEach((notify) => notify());
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // Ekran okuyucular için <html lang="..."> güncel tutulur (WCAG 3.1.1)
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useI18n must be used inside LanguageProvider");
  const { lang, setLang } = ctx;
  const locale = lang === "tr" ? "tr-TR" : "en-US";

  /** Çeviri: t("sent", { amount: "₺5.00" }) → "Sent ₺5.00." */
  const t = (key: Key, vars?: Record<string, string | number>) => {
    let text = DICTIONARIES[lang][key];
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        text = text.replaceAll(`{${name}}`, String(value));
      }
    }
    return text;
  };

  const money = (minorUnits: number, currency = "TRY") => formatMoney(minorUnits, currency, locale);
  const date = (iso: string) => formatDate(iso, locale);

  return { lang, setLang, t, money, date };
}