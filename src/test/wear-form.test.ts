import { describe, expect, it } from "vitest";
import { categoryNameSchema, wearInputSchema } from "@/lib/wear-form";

const valid = {
  name: "Ember Hoodie",
  categoryId: null,
  price: 2499,
  description: "",
  color: "#b7461c",
  details: [],
};

describe("what the admin may save for a wear", () => {
  it("accepts a named wear with a price and a colour", () => {
    expect(wearInputSchema.safeParse(valid).success).toBe(true);
  });

  it("refuses a wear without a name", () => {
    expect(wearInputSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
  });

  it("refuses a price below zero", () => {
    expect(wearInputSchema.safeParse({ ...valid, price: -1 }).success).toBe(false);
  });

  it("refuses a close-up point placed outside the picture", () => {
    const details = [{ x: 120, y: 10, label: "Hood", note: "" }];
    expect(wearInputSchema.safeParse({ ...valid, details }).success).toBe(false);
  });

  it("refuses a category without a name", () => {
    expect(categoryNameSchema.safeParse("  ").success).toBe(false);
  });
});
