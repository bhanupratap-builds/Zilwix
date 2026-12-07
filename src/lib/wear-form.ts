import { z } from "zod";

// What the admin may save for a wear. Shared by the form and its test.
export const detailPointSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  label: z.string().trim().min(1, "Give every close-up point a title.").max(40),
  note: z.string().trim().max(200),
});

/** True for an https link to a public website: no local, private or numeric addresses. */
export function isPublicHttpsLink(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host.includes(":") || host.startsWith("[")) return false;
  if (/^[\d.]+$/.test(host)) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(host);
}

export const pictureLinkSchema = z
  .string()
  .trim()
  .max(2000, "That link is too long.")
  .refine(isPublicHttpsLink, "Paste a full picture link that starts with https://");

export const wearInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the wear a name.")
    .max(40, "Keep the name under 40 letters."),
  brand: z.string().trim().max(40, "Keep the brand under 40 letters."),
  /** Empty when the wear has no affiliate link yet. */
  affiliateUrl: z
    .string()
    .trim()
    .max(2000, "That link is too long.")
    .refine(
      (v) => v === "" || isPublicHttpsLink(v),
      "Paste the full affiliate link, starting with https://",
    ),
  /** Any database id: the demo categories have ids that strict UUID version checks refuse. */
  categoryId: z.guid("Choose a category from the list.").nullable(),
  price: z
    .number({ error: "Enter a price." })
    .min(0, "The price cannot be below zero.")
    .max(9_999_999, "That price is too high."),
  description: z.string().trim().max(600, "Keep the description under 600 letters."),
  color: z.string().regex(/^#[0-9a-f]{6}$/, "Pick a colour."),
  details: z.array(detailPointSchema).max(6, "Use at most 6 close-up points."),
});

export type WearInput = z.infer<typeof wearInputSchema>;

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Give the category a name.")
  .max(30, "Keep the name under 30 letters.");

/** First problem in plain words, or null when the input can be saved. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form.";
}
