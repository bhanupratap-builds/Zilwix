import { describe, expect, it } from "vitest";
import { autoFontStyle, paletteFor, resolveFontStyle } from "@/lib/palette";

describe("look derived from a wear's colour", () => {
  it("uses white text on a dark or vivid garment colour", () => {
    expect(paletteFor("#b7461c").ink).toBe("hsl(0 0% 100%)");
    expect(paletteFor("#0f3996").isLight).toBe(false);
  });

  it("uses dark text on a pale garment colour", () => {
    const p = paletteFor("#f4efe6");
    expect(p.isLight).toBe(true);
    expect(p.ink).not.toBe("hsl(0 0% 100%)");
  });

  it("keeps the background in the garment's own hue", () => {
    expect(paletteFor("#0f3996").bg).toMatch(/^hsl\(22\d /);
  });

  it("lifts a black garment's background so the garment stays visible", () => {
    expect(paletteFor("#000000").bg).toBe("hsl(0 0% 20%)");
  });

  it("picks lettering automatically unless the admin chose one", () => {
    expect(autoFontStyle("#b7461c")).toBe("bold");
    expect(autoFontStyle("#b599d9")).toBe("soft");
    expect(resolveFontStyle("auto", "#58603b")).toBe("sport");
    expect(resolveFontStyle("elegant", "#58603b")).toBe("elegant");
  });
});
