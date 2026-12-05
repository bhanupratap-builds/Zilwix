import { z } from "zod";

// What the admin may save for a wear. Shared by the form and its test.
export const detailPointSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  label: z.string().trim().min(1, "Give every close-up point a title.").max(40),
  note: z.string().trim().max(200),
});

export const wearInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the wear a name.")
    .max(40, "Keep the name under 40 letters."),
  categoryId: z.string().uuid().nullable(),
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
