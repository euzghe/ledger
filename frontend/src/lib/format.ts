/** Backend kuruş tutar (4000), ekranda TL gösteririz (₺40,00). */
export function formatMoney(minorUnits: number, currency = "TRY"): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(minorUnits / 100);
}