import { describe, expect, it } from "vitest";
import { buyUrl } from "@/lib/links";
import { categoryNameSchema, pictureLinkSchema, wearInputSchema } from "@/lib/wear-form";

const valid = {
  name: "Ember Hoodie",
  brand: "",
  affiliateUrl: "",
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

  it("accepts every category id the store holds, the demo categories included", () => {
    for (const categoryId of [
      "00000000-0000-0000-0000-0000000000a1",
      "3f2b8c1e-9d4a-4e7b-a1c2-5d6e7f8091ab",
    ]) {
      expect(wearInputSchema.safeParse({ ...valid, categoryId }).success).toBe(true);
    }
    expect(wearInputSchema.safeParse({ ...valid, categoryId: "none" }).success).toBe(false);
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

  it("accepts a brand and an https affiliate link", () => {
    const input = { ...valid, brand: "Nike", affiliateUrl: "https://amzn.to/abc123" };
    expect(wearInputSchema.safeParse(input).success).toBe(true);
  });

  it("refuses an affiliate link that is not an https web address", () => {
    for (const affiliateUrl of ["amzn.to/abc", "http://amzn.to/abc", "javascript:alert(1)"]) {
      expect(wearInputSchema.safeParse({ ...valid, affiliateUrl }).success).toBe(false);
    }
  });

  it("refuses picture links to local or numeric addresses", () => {
    for (const link of [
      "https://localhost/a.png",
      "https://127.0.0.1/a.png",
      "https://[::1]/a.png",
    ]) {
      expect(pictureLinkSchema.safeParse(link).success).toBe(false);
    }
    expect(pictureLinkSchema.safeParse("https://m.media-amazon.com/images/a.jpg").success).toBe(
      true,
    );
  });

  it("sends Buy now to the wear's affiliate link, or an Amazon search without one", () => {
    expect(buyUrl({ name: "Ember Hoodie", affiliateUrl: "https://amzn.to/abc123" })).toBe(
      "https://amzn.to/abc123",
    );
    expect(buyUrl({ name: "Ember Hoodie", affiliateUrl: "" })).toContain("amazon.in/s?k=Ember");
  });

  it("refuses a category without a name", () => {
    expect(categoryNameSchema.safeParse("  ").success).toBe(false);
  });
});
