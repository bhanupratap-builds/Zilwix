import type { Wear } from "@/lib/wears";

/** Your affiliate link for each wear, by exact wear name. Example: "Ember Hoodie": "https://your-link". */
export const LINKS: Record<string, string> = {};

/** Where Buy now goes: the wear's affiliate link, or an Amazon.in search for it if none is set. */
export function buyUrl(wear: Pick<Wear, "name" | "affiliateUrl">): string {
  if (wear.affiliateUrl) return wear.affiliateUrl;
  return (
    LINKS[wear.name] ?? `https://www.amazon.in/s?k=${encodeURIComponent(`${wear.name} clothing`)}`
  );
}
