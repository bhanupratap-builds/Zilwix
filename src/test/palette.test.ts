import { describe, expect, it } from "vitest";
import { autoFontStyle, hexToHsl, paletteFor, resolveFontStyle } from "@/lib/palette";

const lightness = (hsl: string) => Number(/ (\d+)%(?: \/ [\d.]+)?\)$/.exec(hsl)?.[1]);
const hue = (hsl: string) => Number(/^hsl\((\d+) /.exec(hsl)?.[1]);

describe("look derived from a wear's colour", () => {
  it("keeps every screen dark with chalk text, whatever the wear's colour", () => {
    for (const color of ["#b7461c", "#0f3996", "#f4efe6", "#ffffff", "#000000"]) {
      const p = paletteFor(color);
      expect(lightness(p.bg)).toBeLessThanOrEqual(15);
      expect(lightness(p.edge)).toBeLessThan(lightness(p.bg));
      expect(p.ink).toBe("hsl(34 22% 90%)");
      expect(p.isLight).toBe(false);
    }
  });

  it("lights the spotlight in the garment's own hue", () => {
    expect(hue(paletteFor("#0f3996").glow)).toBe(Math.round(hexToHsl("#0f3996").h));
    expect(hue(paletteFor("#8b3a1d").bg)).toBe(Math.round(hexToHsl("#8b3a1d").h));
  });

  it("gives a dark wear a brighter spotlight than a pale one, so it stays visible", () => {
    expect(lightness(paletteFor("#1c1f24").glow)).toBeGreaterThan(lightness(paletteFor("#d5cec5").glow));
    expect(lightness(paletteFor("#000000").glow)).toBeGreaterThan(lightness(paletteFor("#000000").bg) + 15);
  });

  it("falls back to charcoal slate for a wear with no colour of its own", () => {
    expect(hue(paletteFor("#ffffff").bg)).toBe(218);
    expect(hue(paletteFor("#000000").bg)).toBe(218);
  });

  it("picks lettering automatically unless the admin chose one", () => {
    expect(autoFontStyle("#b7461c")).toBe("bold");
    expect(autoFontStyle("#b599d9")).toBe("soft");
    expect(resolveFontStyle("auto", "#58603b")).toBe("sport");
    expect(resolveFontStyle("elegant", "#58603b")).toBe("elegant");
  });
});
