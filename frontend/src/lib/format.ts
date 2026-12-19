/** Backend kuruş tutar (4000) → "₺40.00" (en-US) ya da "₺40,00" (tr-TR) */
export function formatMoney(minorUnits: number, currency = "TRY", locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(minorUnits / 100);
}

/** ISO tarih → "Dec 18, 2026, 9:47 PM" ya da "18 Ara 2026 21:47" */
export function formatDate(iso: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** "12,50" veya "12.50" → 1250 kuruş. Geçersizse null. */
export function toMinorUnits(input: string): number | null {
  const value = Number(input.replace(",", ".").trim());
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}