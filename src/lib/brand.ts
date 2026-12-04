// The store's public name and currency, in one place so a rename touches one file.
export const BRAND = "WEARHAUS";
export const CURRENCY = "₹";

export function formatPrice(value: number): string {
  return `${CURRENCY}${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`;
}
