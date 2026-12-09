import type { CSSProperties } from "react";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      <div className="start-hero relative isolate min-h-0 flex-1 overflow-hidden">
        <img
          src={heroAsset.url}
          alt=""
          fetchPriority="high"
          width={1792}
          height={1008}
          draggable={false}
          className="start-photo absolute inset-0 -z-20 size-full object-cover object-[72%_40%] md:top-14 md:h-[calc(100%-3.5rem)] md:object-contain md:object-right"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-linear-to-r from-background/90 via-background/35 to-transparent"
        />

        <div className="start-copy flex h-full max-w-[65%] flex-col justify-end px-5 pb-6 pt-16 md:max-w-xl md:justify-center md:px-12">
          <p className="text-[10px] font-bold uppercase opacity-75">Midnight Studio</p>
          <h1 className="mt-2 font-display text-4xl leading-none md:text-6xl">{BRAND}</h1>
          <p className="mt-3 max-w-sm text-xs leading-relaxed opacity-85 md:text-sm">
            Your next layer. Hand-picked streetwear.
          </p>
          <Button
            type="button"
            onClick={onShopAll}
            className="mt-4 h-11 w-fit rounded-full px-4 text-[11px] font-extrabold uppercase md:px-6 md:text-xs"
          >
            Shop all wears
            <ArrowDown className="size-4" strokeWidth={3} />
          </Button>
        </div>
      </div>

      {tiles.length > 0 && (
        <div className="start-categories shrink-0 border-t border-border bg-background pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-4">
          <h2 className="px-5 text-[10px] font-bold uppercase tracking-[0.32em] opacity-75 md:px-12">
            Shop by category
          </h2>
          <ul className="mt-2.5 flex gap-3 overflow-x-auto overscroll-x-contain scroll-smooth px-5 pb-1 [scrollbar-width:none] md:px-12">
            {tiles.map((t) => {
              const look = t.fallback ? paletteFor(t.fallback.color) : null;
              return (
                <li key={t.id} className="shrink-0">
                  <Button
                    type="button"
                    onClick={() => onPick(t.id)}
                    aria-label={`Shop ${t.name}, ${t.count} ${t.count === 1 ? "wear" : "wears"}`}
                    variant="ghost"
                    className="category-photo group relative isolate block aspect-[4/5] h-[min(27dvh,230px)] whitespace-normal overflow-hidden rounded-2xl border border-foreground/15 p-0 text-left transition-[border-color,transform] duration-300 hover:border-primary/70 active:scale-[0.98]"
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
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
