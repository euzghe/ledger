/** Backend kuruş tutar (4000), ekranda TL gösteririz (₺40,00). */
export function formatMoney(minorUnits: number, currency = "TRY"): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(minorUnits / 100);
}

/** ISO tarih → "18 Ara 2026 21:47" */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}