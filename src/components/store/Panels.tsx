import { useMemo, useState } from "react";
import { Heart, Search } from "lucide-react";
import { formatPrice } from "@/lib/brand";
import type { Store, Wear } from "@/lib/wears";
import { cn } from "@/lib/utils";

interface PanelProps {
  store: Store;
  wished: string[];
  onWish: (id: string) => void;
  /** Opens the wear on the home screen. */
  onPick: (wear: Wear) => void;
}

const catOf = (store: Store, w: Wear) =>
  store.categories.find((c) => c.id === w.categoryId)?.name ?? "More";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      className="absolute inset-x-0 bottom-0 top-14 z-[58] flex flex-col bg-stage-bg px-4 pb-24 pt-3 text-stage-ink md:px-8"
    >
      <h2 className="mb-3 font-display text-3xl leading-tight">{title}</h2>
      {children}
    </section>
  );
}

function Rows({ store, wears, wished, onWish, onPick, empty }: PanelProps & { wears: Wear[]; empty: string }) {
  if (wears.length === 0) {
    return <p className="py-10 text-center text-sm font-semibold opacity-70">{empty}</p>;
  }
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {wears.map((w) => {
        const on = wished.includes(w.id);
        return (
          <li key={w.id} className="flex items-center gap-3 border-b border-stage-ink/15 py-2.5">
            <button
              type="button"
              onClick={() => onPick(w)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <img
                src={w.imageUrl}
                alt=""
                loading="lazy"
                className="size-14 shrink-0 rounded-lg border border-stage-ink/12 bg-stage-ink/8 object-contain p-1"
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{w.name}</span>
                <span className="block text-xs opacity-75">
                  {catOf(store, w)} · {formatPrice(w.price)}
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-label={on ? `Remove ${w.name} from wishlist` : `Save ${w.name} to wishlist`}
              aria-pressed={on}
              onClick={() => onWish(w.id)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-stage-ink/20 bg-stage-ink/8 transition hover:bg-stage-ink/20"
            >
              <Heart className={cn("size-4", on && "fill-current")} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function WishlistPanel(props: PanelProps) {
  const wears = props.store.wears.filter((w) => props.wished.includes(w.id));
  return (
    <Shell title={`Wishlist (${wears.length})`}>
      <Rows {...props} wears={wears} empty="Nothing saved yet. Tap the heart on any wear." />
    </Shell>
  );
}

export function SearchPanel(props: PanelProps) {
  const [q, setQ] = useState("");
  const wears = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return props.store.wears;
    return props.store.wears.filter((w) =>
      `${w.name} ${catOf(props.store, w)}`.toLowerCase().includes(needle),
    );
  }, [q, props.store]);

  return (
    <Shell title="Search">
      <label className="mb-3 flex h-11 items-center gap-2 rounded-full border border-stage-ink/20 bg-stage-ink/6 px-4">
        <Search className="size-4 shrink-0 opacity-70" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search wears or categories"
          aria-label="Search wears or categories"
          autoComplete="off"
          autoFocus
          className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-stage-ink/60"
        />
      </label>
      <Rows {...props} wears={wears} empty="No wears found." />
    </Shell>
  );
}
