// Turns one garment colour into the look of its screen: a dark stage, a spotlight in the wear's colour, and lettering.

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

// Midnight Studio: every screen is dark. The wear's colour only tints it and lights a spotlight behind the wear.
const SLATE_HUE = 218; // charcoal slate, used when the wear has no colour of its own (black, white, grey)
const CHALK = "hsl(34 22% 90%)";

/** Dark stage tinted by the garment's colour, with a spotlight in that colour behind the wear. */
export function paletteFor(color: string): Palette {
  const { h: rawH, s: rawS, l } = hexToHsl(color);
  const neutral = rawS < 0.1;
  const h = neutral ? SLATE_HUE : rawH;
  const s = neutral ? 0.12 : rawS;
  // The darker the wear, the brighter its spotlight, so the wear never sinks into the background.
  const glowL = clamp(0.4 - 0.32 * l, 0.2, 0.38);
  return {
    bg: css(h, Math.min(s, 0.38), 0.12),
    glow: css(h, Math.min(s, 0.58), glowL),
    edge: css(h, Math.min(s, 0.3), 0.06),
    ink: CHALK,
    ghost: "hsl(34 22% 90% / 0.16)",
    isLight: false,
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
