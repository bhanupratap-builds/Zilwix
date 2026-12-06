// The store's public name and currency, in one place so a rename touches one file.
export const BRAND = "WEARHAUS";
export const CURRENCY = "₹";

export function formatPrice(value: number): string {
  return `${CURRENCY}${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`;
}

/** Shown to shoppers near Buy now and to the owner in the store manager. */
export const AFFILIATE_NOTE = `${BRAND} may earn a commission when you buy through links on this site, at no extra cost to you. Prices are approximate and may differ on the seller's site.`;
