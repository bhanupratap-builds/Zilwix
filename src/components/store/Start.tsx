import type { CSSProperties } from "react";
import { ArrowDown } from "lucide-react";
import heroAsset from "@/assets/start-hero.webp.asset.json";
import { BRAND } from "@/lib/brand";
import { paletteFor } from "@/lib/palette";
import type { Wear } from "@/lib/wears";

export interface StartTile {
  id: string;
  name: string;
  count: number;
  /** The category's own picture; empty when the owner has not set one. */
  imageUrl: string;
  /** Shown on the tile when the category has no picture. */
  fallback: Wear | undefined;
}

interface StartProps {
  sectionRef: (el: HTMLElement | null) => void;
  tiles: StartTile[];
  onShopAll: () => void;
  onPick: (id: string) => void;
}

/** The first screen: a hero picture, a way into the whole line-up, and one tile per category. */
export function Start({ sectionRef, tiles, onShopAll, onPick }: StartProps) {
  return (
    <section
      ref={sectionRef}
      aria-label="Welcome"
      className="relative isolate flex h-dvh w-full shrink-0 snap-start snap-always flex-col overflow-hidden bg-background font-sans text-foreground"
    >
      <img
        src={heroAsset.url}
        alt=""
        fetchPriority="high"
        width={1792}
        height={1008}
        draggable={false}
        className="absolute inset-0 -z-20 size-full object-cover object-[72%_center]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/70 to-transparent md:bg-linear-to-r md:via-background/45"
      />

      <div className="flex min-h-0 flex-1 flex-col justify-end px-5 pt-16 md:max-w-xl md:justify-center md:px-12">
        <p className="rise-in text-[10px] font-bold uppercase tracking-[0.32em] opacity-75">
          {BRAND} · Midnight Studio
        </p>
        <h1 className="rise-in mt-2 font-display text-[clamp(2.25rem,9vw,4.25rem)] leading-[0.98]">
          Pick your next layer
        </h1>
        <p className="rise-in mt-3 max-w-sm text-sm leading-relaxed opacity-85">
          Streetwear hand-picked from the stores you already shop at. Swipe the line-up, tap a wear,
          and see it up close.
        </p>
        <button
          type="button"
          onClick={onShopAll}
          className="rise-in mt-4 flex h-12 w-fit items-center gap-2 rounded-full bg-primary px-6 text-[13px] font-extrabold uppercase tracking-[0.2em] text-primary-foreground shadow-lg outline-hidden transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring"
        >
          Shop all wears
          <ArrowDown className="size-4" strokeWidth={3} />
        </button>
      </div>

      {tiles.length > 0 && (
        <div className="shrink-0 pb-[4.75rem] pt-5">
          <h2 className="px-5 text-[10px] font-bold uppercase tracking-[0.32em] opacity-75 md:px-12">
            Shop by category
          </h2>
          <ul className="mt-2.5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:px-12">
            {tiles.map((t) => {
              const look = t.fallback ? paletteFor(t.fallback.color) : null;
              return (
                <li key={t.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onPick(t.id)}
                    aria-label={`Shop ${t.name}, ${t.count} ${t.count === 1 ? "wear" : "wears"}`}
                    className="group relative isolate block aspect-[4/5] h-[min(27dvh,230px)] overflow-hidden rounded-2xl border border-foreground/15 text-left outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {t.imageUrl ? (
                      <img
                        src={t.imageUrl}
                        alt=""
                        width={800}
                        height={1000}
                        draggable={false}
                        className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <span
                        className="absolute inset-0 -z-20 flex items-center justify-center bg-[radial-gradient(closest-side,var(--tile-glow),var(--tile-bg))] px-4 pb-12 pt-4"
                        style={
                          {
                            "--tile-glow": look?.glow ?? "var(--muted)",
                            "--tile-bg": look?.bg ?? "var(--card)",
                          } as CSSProperties
                        }
                      >
                        {t.fallback && (
                          <img
                            src={t.fallback.imageUrl}
                            alt=""
                            draggable={false}
                            className="max-h-full max-w-full object-contain transition-transform duration-700 group-hover:scale-105"
                          />
                        )}
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 -z-10 bg-linear-to-t from-background/90 via-background/10 to-transparent"
                    />
                    <span className="absolute inset-x-3 bottom-2.5">
                      <span className="block truncate font-display text-xl leading-tight">
                        {t.name}
                      </span>
                      <span className="block text-[10px] font-bold uppercase tracking-[0.2em] opacity-75">
                        {t.count} {t.count === 1 ? "wear" : "wears"}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
