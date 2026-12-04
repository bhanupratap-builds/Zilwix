// Turns one garment colour into the whole look of its screen: background, text and lettering.

export type FontStyle = "bold" | "elegant" | "sport" | "soft";
export const FONT_STYLES: FontStyle[] = ["bold", "elegant", "sport", "soft"];

// DM Serif Display is used for every wear's lettering.
// To go back to a different font per wear, put the old lines below back into FONT_FAMILIES:
//   bold: '"Archivo Black", "Arial Black", sans-serif',
//   elegant: '"Playfair Display", Georgia, serif',
//   sport: '"Anton", Impact, sans-serif',
//   soft: '"Fredoka", "Trebuchet MS", sans-serif',
const DM_SERIF = '"DM Serif Display", Georgia, serif';

export const FONT_FAMILIES: Record<FontStyle, string> = {
  bold: DM_SERIF,
  elegant: DM_SERIF,
  sport: DM_SERIF,
  soft: DM_SERIF,
};

export interface Palette {
  bg: string;
  glow: string;
  edge: string;
  ink: string;
  ghost: string;
  isLight: boolean;
}

interface Hsl {
  h: number;
  s: number;
  l: number;
}

export function normalizeHex(input: string): string {
  const raw = input.trim().replace(/^#/, "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  return /^[0-9a-fA-F]{6}$/.test(full) ? `#${full.toLowerCase()}` : "#888888";
}

export function hexToHsl(input: string): Hsl {
  const hex = normalizeHex(input);
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s, l };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const css = (h: number, s: number, l: number, a = 1) =>
  `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${a < 1 ? ` / ${a}` : ""})`;

/** Background in the garment's own colour, with a lighter glow behind it and darker edges. */
export function paletteFor(color: string): Palette {
  const { h, s, l } = hexToHsl(color);
  // Keep near-black and near-white garments visible against their own colour.
  const bgL = clamp(l, 0.2, 0.86);
  const isLight = bgL > 0.62;
  return {
    bg: css(h, s, bgL),
    glow: css(h, s, clamp(bgL + 0.13, 0, 0.95)),
    edge: css(h, clamp(s + 0.05, 0, 1), clamp(bgL - 0.11, 0.06, 1)),
    ink: isLight ? css(h, Math.min(s, 0.3), 0.12) : "hsl(0 0% 100%)",
    ghost: bgL > 0.8 ? css(h, Math.min(s, 0.3), 0.12, 0.09) : css(0, 0, 1, 0.2 + 0.3 * bgL),
    isLight,
  };
}

/** Lettering picked from the garment's colour when the admin leaves it on automatic. */
export function autoFontStyle(color: string): FontStyle {
  const { s, l } = hexToHsl(color);
  if (l >= 0.7) return s >= 0.3 ? "soft" : "elegant";
  return s >= 0.55 ? "bold" : "sport";
}

export function resolveFontStyle(fontStyle: string, color: string): FontStyle {
  return (FONT_STYLES as string[]).includes(fontStyle)
    ? (fontStyle as FontStyle)
    : autoFontStyle(color);
}
