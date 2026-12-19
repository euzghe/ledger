/** Backend kuruş tutar (4000), ekranda TL gösteririz (₺40,00). */
export function formatMoney(minorUnits: number, currency = "TRY"): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(minorUnits / 100);
}

/** ISO tarih → "18 Ara 2026 21:47" */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** "12,50" veya "12.50" → 1250 kuruş. Geçersizse null. */
export function toMinorUnits(input: string): number | null {
  const value = Number(input.replace(",", ".").trim());
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}