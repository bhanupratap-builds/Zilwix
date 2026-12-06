import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  House,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { buyUrl } from "@/lib/links";
import { AFFILIATE_NOTE, BRAND, formatPrice } from "@/lib/brand";
import { FONT_FAMILIES, paletteFor, resolveFontStyle } from "@/lib/palette";
import type { Store, Wear } from "@/lib/wears";
import { cn } from "@/lib/utils";

export type View = "home" | "wish" | "search";

interface StageProps {
  store: Store;
  cat: string | undefined;
  openId: string | undefined;
  bagCount: number;
  /** Shows the owner a shortcut to the store manager. */
  isAdmin: boolean;
  bagOpen: boolean;
  /** Ids of the wears saved to the wishlist. */
  wished: string[];
  query: string;
  view: View;
  /** The Wishlist or Search page, drawn over the line-up. */
  panel: ReactNode;
  onCat: (id: string | null) => void;
  onOpen: (id: string | null) => void;
  onBag: () => void;
  onAdd: (wear: Wear, buyNow: boolean) => void;
  onWish: (id: string) => void;
  onQuery: (q: string) => void;
  onView: (v: View) => void;
}

interface Group {
  id: string;
  name: string;
  wears: Wear[];
}

interface Tone {
  ink: string;
  bg: string;
}

const SCALE = [1.08, 0.74, 0.56, 0.44] as const;
const FADE = [1, 0.95, 0.6, 0] as const;
const BLUR = [0, 1, 2.5, 5] as const;

/** Value between the steps of a table, so a wear can be "part way" between two positions while it is dragged. */
const lerpAt = (a: readonly number[], d: number) => {
  const c = Math.min(Math.max(d, 0), a.length - 1);
  const i = Math.min(Math.floor(c), a.length - 2);
  return (a[i] ?? 0) + ((a[i + 1] ?? 0) - (a[i] ?? 0)) * (c - i);
};
const ZOOM = 2.1;
const OTHER_ID = "__other";
const ALL_ID = "__all";

const fontOf = (w: Wear) => FONT_FAMILIES[resolveFontStyle(w.fontStyle, w.color)];

/** The wear's own colour, a little darker so text stays readable on white. */
const wearInk = (color: string) => `color-mix(in srgb, ${color} 82%, #000)`;

/** Native share sheet when there is one, otherwise the link is copied. */
async function shareWear(w: Wear) {
  const url = `${window.location.origin}${window.location.pathname}?wear=${encodeURIComponent(w.id)}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `${w.name} — ${BRAND}`, text: `Check out ${w.name} on ${BRAND}`, url });
      return;
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    toast(url);
  }
}

/** Opens the store link in a new tab. On a phone this hands over to the store's own app. */
function openStore(url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Heart and share buttons for one wear. */
function WearActions({
  wear,
  wished,
  onWish,
}: {
  wear: Wear;
  wished: string[];
  onWish: (id: string) => void;
}) {
  const on = wished.includes(wear.id);
  const btn =
    "flex size-8 items-center justify-center rounded-full bg-stage-ink/15 transition hover:bg-stage-ink/25";
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label={on ? `Remove ${wear.name} from wishlist` : `Save ${wear.name} to wishlist`}
        aria-pressed={on}
        onClick={() => onWish(wear.id)}
        className={btn}
      >
        <Heart className={cn("size-4", on && "fill-current")} />
      </button>
      <button type="button" aria-label={`Share ${wear.name}`} onClick={() => void shareWear(wear)} className={btn}>
        <Share2 className="size-4" />
      </button>
    </span>
  );
}

/** First row: every wear together. Then one row per category, in the admin's order. Wears with no category go in "More". */
function groupsOf(store: Store): Group[] {
  const known = new Set(store.categories.map((c) => c.id));
  const groups: Group[] = store.categories
    .map((c) => ({
      id: c.id,
      name: c.name,
      wears: store.wears.filter((w) => w.categoryId === c.id),
    }))
    .filter((g) => g.wears.length > 0);
  const rest = store.wears.filter((w) => !w.categoryId || !known.has(w.categoryId));
  if (rest.length > 0) groups.push({ id: OTHER_ID, name: "More", wears: rest });
  if (store.wears.length === 0) return groups;
  return [{ id: ALL_ID, name: "All wears", wears: store.wears }, ...groups];
}

/** The wear's name in giant letters, sized to fill the width of its box. */
function GhostName({ text, font, className, dir }: { text: string; font: string; className: string; dir: number }) {
  const box = useRef<HTMLDivElement>(null);
  const span = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const b = box.current;
    const s = span.current;
    if (!b || !s) return;
    const fit = () => {
      s.style.fontSize = "100px";
      const w = s.offsetWidth || 1;
      const size = Math.min((100 * b.clientWidth) / w, b.clientHeight * 0.95);
      s.style.fontSize = `${size}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    void document.fonts.ready.then(fit);
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      ro.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [text, font]);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className={cn("absolute inset-0 flex items-center justify-center", className)}
      style={{ "--dir": dir } as CSSProperties}
    >
      <span
        ref={span}
        className="inline-block whitespace-nowrap uppercase leading-none text-stage-ghost"
        style={{ fontFamily: font, fontSize: "17vw" }}
      >
        {text}
      </span>
    </div>
  );
}

/** White "Buy now" capsule. Swipe it at least halfway to the right to open the store; a tap only shows a hint. */
function BuyPill({
  onBuy,
  color,
  className,
}: {
  onBuy: () => void;
  color: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const [dx, setDx] = useState(0);
  const [eased, setEased] = useState(false);

  const hint = () => toast("Swipe right to buy");

  const finish = (raw: number, cancel: boolean) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const width = ref.current?.clientWidth ?? 0;
    // Only a real drag that reached halfway counts. A tap never does.
    const full = !cancel && s.moved && width > 0 && raw >= width * 0.5;
    setEased(true);
    if (full) {
      setDx(width);
      onBuy();
      window.setTimeout(() => setDx(0), 700);
    } else {
      setDx(0);
      if (!cancel && !s.moved) hint();
    }
  };

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      aria-label="Buy now, swipe right"
      className={cn(
        "relative flex h-[52px] cursor-grab touch-pan-y items-center justify-center gap-3 overflow-hidden rounded-full bg-white text-[15px] font-extrabold tracking-wide shadow-lg outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink/60",
        className,
      )}
      style={{ color: wearInk(color) }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        start.current = { x: e.clientX, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        e.stopPropagation();
        const raw = e.clientX - s.x;
        if (Math.abs(raw) > 12) s.moved = true;
        setEased(false);
        setDx(Math.min(Math.max(0, raw), ref.current?.clientWidth ?? 0));
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        finish(start.current ? e.clientX - start.current.x : 0, false);
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        finish(0, true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          hint();
        }
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-black/8"
        style={{ width: dx > 0 ? dx + 28 : 0, transition: eased ? "width 250ms ease" : "none" }}
      />
      <span className="relative">Buy now</span>
      <span
        className="relative flex items-center"
        aria-hidden="true"
        style={{ transform: `translateX(${dx}px)`, transition: eased ? "transform 250ms ease" : "none" }}
      >
        {[0, 1, 2].map((i) => (
          <ChevronRight
            key={i}
            strokeWidth={3}
            className={cn("buy-arrow size-[16px]", i > 0 && "-ml-[6px]")}
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </span>
    </div>
  );
}

interface RowProps {
  group: Group;
  catName: (wear: Wear) => string;
  nextName: string | undefined;
  openId: string | undefined;
  isCurrent: boolean;
  sectionRef: (el: HTMLElement | null) => void;
  onOpen: (id: string | null) => void;
  wished: string[];
  onAdd: (wear: Wear, buyNow: boolean) => void;
  onWish: (id: string) => void;
  onNext: () => void;
  onTone: (tone: Tone) => void;
}

/** One category: all its wears side by side, with the same line-up, name and detail view as before. */
function Row({
  group,
  catName,
  nextName,
  openId,
  isCurrent,
  sectionRef,
  onOpen,
  wished,
  onAdd,
  onWish,
  onNext,
  onTone,
}: RowProps) {
  const wears = group.wears;
  const openIndex = openId ? wears.findIndex((w) => w.id === openId) : -1;
  const [rawIndex, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [tab, setTab] = useState<"about" | "details">("about");
  const [point, setPoint] = useState<number | null>(null);

  const index = openIndex >= 0 ? openIndex : Math.min(rawIndex, Math.max(0, wears.length - 1));
  const active = wears[index];
  const detail = openIndex >= 0;

  // Keep the browsing position on the wear that was open when it closes.
  if (openIndex >= 0 && rawIndex !== openIndex) setIndex(openIndex);

  // The outgoing name stays on screen briefly so the two can cross over.
  const [shown, setShown] = useState<{ cur: Wear | undefined; prev: Wear | undefined }>({
    cur: active,
    prev: undefined,
  });
  if (shown.cur?.id !== active?.id) setShown({ cur: active, prev: shown.cur });

  const go = useCallback(
    (step: number) => {
      if (wears.length === 0) return;
      setDir(step >= 0 ? 1 : -1);
      setIndex((i) => Math.min(wears.length - 1, Math.max(0, Math.min(i, wears.length - 1) + step)));
    },
    [wears.length],
  );

  const close = useCallback(() => {
    setPoint(null);
    setTab("about");
    onOpen(null);
  }, [onOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && detail) close();
      if (detail || !isCurrent) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, isCurrent, go, close]);

  // Swipe moves along this row; a drag must not also count as a tap. Moving up or down scrolls the page.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const lastWheel = useRef(0);
  const lineRef = useRef<HTMLDivElement>(null);
  const lastDx = useRef(0);

  // While the finger drags, every wear grows, shrinks and fades in step with it, so the next wear
  // arrives at the centre as you drag rather than only after you let go.
  const applyDragFx = (dx: number) => {
    const el = lineRef.current;
    if (!el) return;
    const step = Math.min(el.clientWidth * 0.22, 150) || 1;
    el.querySelectorAll<HTMLElement>("[data-i]").forEach((node) => {
      const o = Number(node.dataset["i"]) - index;
      const d = Math.abs(o + dx / step);
      node.style.setProperty("--s", String(lerpAt(SCALE, d)));
      node.style.opacity = String(lerpAt(FADE, d));
      node.style.filter = d < 0.02 ? "none" : `blur(${lerpAt(BLUR, d)}px)`;
      node.style.zIndex = String(10 - Math.round(d));
    });
  };

  // Puts every wear back to its resting size, so nothing is left half-way after a short drag.
  const restoreFx = () => {
    lineRef.current?.querySelectorAll<HTMLElement>("[data-i]").forEach((node) => {
      const d = Math.abs(Number(node.dataset["i"]) - index);
      node.style.setProperty("--s", String(SCALE[d] ?? 0.4));
      node.style.opacity = String(FADE[d] ?? 0);
      node.style.filter = d === 0 ? "none" : `blur(${BLUR[d] ?? 8}px)`;
      node.style.zIndex = String(10 - d);
    });
  };

  const finishDrag = (dx: number) => {
    const d = drag.current;
    drag.current = null;
    lineRef.current?.classList.remove("dragging");
    lineRef.current?.style.setProperty("--drag", "0px");
    if (!d || detail) return;
    if (dragged.current) restoreFx();
    // Even a short swipe brings the next wear to the centre.
    if (dragged.current && Math.abs(dx) > 15) go(dx < 0 ? 1 : -1);
    else dragged.current = false;
  };

  const palette = useMemo(() => (active ? paletteFor(active.color) : null), [active]);

  // The header and category chips take the colours of the row on screen.
  useEffect(() => {
    if (isCurrent && palette) onTone({ ink: palette.ink, bg: palette.bg });
  }, [isCurrent, palette, onTone]);

  const stageStyle = (
    palette && active
      ? {
          "--st-bg": palette.bg,
          "--st-glow": palette.glow,
          "--st-edge": palette.edge,
          "--st-ink": palette.ink,
          "--st-ghost": palette.ghost,
          "--st-font": fontOf(active),
        }
      : {}
  ) as CSSProperties;

  const selected = active && point !== null ? active.details[point] : undefined;

  return (
    <section
      ref={sectionRef}
      aria-label={group.name}
      className="stage relative isolate h-dvh w-full shrink-0 touch-pan-y select-none snap-start snap-always overflow-hidden font-sans"
      style={stageStyle}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY };
        lastDx.current = 0;
        dragged.current = false;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const el = lineRef.current;
        if (!d || detail || !el) return;
        let dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!dragged.current && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return;
        if (!dragged.current) e.currentTarget.setPointerCapture(e.pointerId);
        dragged.current = true;
        lastDx.current = dx;
        // Rubber-band at the first and last wear.
        if ((dx > 0 && index === 0) || (dx < 0 && index === wears.length - 1)) dx *= 0.3;
        el.classList.add("dragging");
        el.style.setProperty("--drag", `${dx}px`);
        applyDragFx(dx);
      }}
      onPointerUp={(e) => finishDrag(drag.current ? e.clientX - drag.current.x : 0)}
      onPointerCancel={() => finishDrag(lastDx.current)}
      onWheel={(e) => {
        if (detail) return;
        // Only sideways scrolling moves the line-up; up and down scrolls to the next category.
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        const now = Date.now();
        if (Math.abs(e.deltaX) < 25 || now - lastWheel.current < 650) return;
        lastWheel.current = now;
        go(e.deltaX > 0 ? 1 : -1);
      }}
    >
      {/* Giant name above the wears */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-[4%] transition-[top,height,transform] duration-700 ease-out",
          detail
            ? "top-[9%] h-[9%] md:right-[420px] md:top-[9%] md:h-[12%]"
            : "top-[25%] h-[10%] md:top-[22%] md:h-[14%]",
        )}
      >
        {shown.prev && shown.cur && (
          <GhostName
            key={`out-${shown.prev.id}-${shown.cur.id}`}
            text={shown.prev.name}
            font={fontOf(shown.prev)}
            className="ghost-out"
            dir={dir}
          />
        )}
        {shown.cur && (
          <GhostName
            key={`in-${shown.cur.id}`}
            text={shown.cur.name}
            font={fontOf(shown.cur)}
            className="ghost-in"
            dir={dir}
          />
        )}
      </div>

      {/* Category name and count, browsing only */}
      <div
        className={cn(
          "absolute inset-x-0 top-14 z-30 transition-opacity duration-500",
          detail && "pointer-events-none opacity-0",
        )}
      >
        <div className="px-4 pt-[5.5rem] md:px-8">
          <p className="text-xs font-medium opacity-75">
            {wears.length} {wears.length === 1 ? "wear" : "wears"} in the line-up
          </p>
          <h1 className="mt-0.5 text-[1.7rem] font-extrabold leading-[1.02] tracking-tight md:text-4xl">
            {group.name}
          </h1>
        </div>
      </div>

      {/* The line-up */}
      <div
        ref={lineRef}
        className={cn(
          "lineup absolute inset-x-0",
          detail
            ? "bottom-[52%] top-[19%] md:bottom-[7%] md:right-[420px] md:top-[23%]"
            : "bottom-[38%] top-[27%] md:bottom-[24%] md:top-[38%]",
        )}
      >
        {wears.map((w, i) => {
          const o = i - index;
          const d = Math.abs(o);
          if (d > 3) return null;
          const isActive = d === 0;
          const hidden = detail && !isActive;
          const zoomed = isActive && detail && selected;
          const style = {
            "--o": hidden ? o * 1.8 : o,
            "--s": SCALE[d] ?? 0.4,
            opacity: hidden ? 0 : (FADE[d] ?? 0),
            filter: d === 0 ? "none" : `blur(${BLUR[d] ?? 8}px)`,
            zIndex: 10 - d,
            width: `min(${detail ? 78 : 80}cqw, calc(${detail ? 100 : 100}cqh * ${w.imageRatio}))`,
            aspectRatio: String(w.imageRatio),
            pointerEvents: hidden || d === 3 ? "none" : "auto",
          } as CSSProperties;
          return (
            <div key={w.id} className="lineup-item" data-i={i} style={style}>
              <div
                aria-hidden="true"
                className="absolute inset-x-[4%] -bottom-[4%] h-[9%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.3),transparent)] transition-opacity duration-500"
                style={{ opacity: zoomed ? 0 : 1 }}
              />
              <div
                className="lineup-zoom absolute inset-0"
                style={{
                  transform: zoomed
                    ? `translate(${-ZOOM * (selected.x - 50)}%, ${-ZOOM * (selected.y - 50)}%) scale(${ZOOM})`
                    : "none",
                }}
              >
                <button
                  type="button"
                  aria-label={isActive ? `Open ${w.name}` : `Show ${w.name}`}
                  tabIndex={hidden || (detail && isActive) ? -1 : 0}
                  className="absolute inset-0 cursor-pointer outline-hidden focus-visible:ring-3 focus-visible:ring-stage-ink/60"
                  onClick={() => {
                    if (dragged.current) {
                      dragged.current = false;
                      return;
                    }
                    if (detail) {
                      setPoint(null);
                      return;
                    }
                    if (isActive) onOpen(w.id);
                    else go(o);
                  }}
                >
                  <img
                    src={w.imageUrl}
                    alt={w.name}
                    draggable={false}
                    fetchPriority={i === 0 ? "high" : "low"}
                    className="size-full object-contain"
                  />
                </button>
                {isActive &&
                  detail &&
                  w.details.map((p, n) => {
                    const on = point === n;
                    return (
                      <button
                        key={`${p.label}-${n}`}
                        type="button"
                        aria-label={`Detail ${n + 1}: ${p.label}`}
                        aria-pressed={on}
                        onClick={() => {
                          setTab("details");
                          setPoint(on ? null : n);
                        }}
                        className="rise-in absolute z-20 flex origin-left items-center gap-1.5"
                        style={{
                          left: `${p.x}%`,
                          top: `${p.y}%`,
                          transform: `translate(-11px, -50%) scale(${selected ? 1 / ZOOM : 1})`,
                          transition: "transform 900ms cubic-bezier(0.22, 1, 0.36, 1)",
                          animationDelay: `${300 + n * 90}ms`,
                        }}
                      >
                        <span
                          className={cn(
                            "flex size-[22px] items-center justify-center text-[10px] font-extrabold shadow-md transition-colors",
                            on
                              ? "bg-stage-accent text-primary-foreground"
                              : "bg-primary text-primary-foreground",
                          )}
                        >
                          {n + 1}
                        </span>
                        {on && (
                          <span className="whitespace-nowrap bg-background px-2 py-1 text-[11px] font-bold text-foreground shadow-md">
                            {p.label}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Browsing: name, price and controls */}
      {active && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-4 pb-24 text-center transition-all duration-500 md:pb-24",
            detail && "pointer-events-none translate-y-6 opacity-0",
          )}
        >
          <div key={active.id} className="rise-in">
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] opacity-70">
              {active.brand ? `${active.brand} · ${catName(active)}` : catName(active)}
            </p>
            <h2 className="mt-1 font-display text-2xl leading-tight md:text-3xl">{active.name}</h2>
            <div className="mt-1 flex items-center justify-center gap-2">
              <p className="text-base font-semibold opacity-90">{formatPrice(active.price)}</p>
              <WearActions wear={active} wished={wished} onWish={onWish} />
            </div>
          </div>
          <BuyPill
            onBuy={() => openStore(buyUrl(active))}
            color={active.color}
            className="mt-3.5 w-[min(86vw,360px)]"
          />
          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              aria-label="Previous wear"
              disabled={index === 0}
              onClick={() => go(-1)}
              className="flex size-9 items-center justify-center rounded-full bg-stage-ink/15 transition hover:bg-stage-ink/25 disabled:opacity-30"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {wears.map((w, i) => (
                <span
                  key={w.id}
                  className={cn(
                    "h-1.5 rounded-full bg-stage-ink transition-all duration-500",
                    i === index ? "w-5" : "w-1.5 opacity-40",
                  )}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Next wear"
              disabled={index === wears.length - 1}
              onClick={() => go(1)}
              className="flex size-9 items-center justify-center rounded-full bg-stage-ink/15 transition hover:bg-stage-ink/25 disabled:opacity-30"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
          <p className="mt-3 text-[11px] font-medium opacity-60">Swipe to browse · tap to open</p>
          {nextName && (
            <button
              type="button"
              onClick={onNext}
              className="mt-1 rounded-full px-2.5 py-1 text-[11px] font-bold opacity-75 transition-colors hover:bg-stage-ink/15"
            >
              ↓ {nextName}
            </button>
          )}
        </div>
      )}

      {/* Detail view */}
      {active && detail && (
        <>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="rise-in absolute left-4 top-16 z-40 flex size-9 items-center justify-center rounded-full bg-stage-ink/15 backdrop-blur-md transition hover:bg-stage-ink/25 md:left-8"
          >
            <X className="size-4" />
          </button>
          <section
            aria-label={active.name}
            className="rise-in absolute inset-x-0 bottom-0 z-30 flex h-[52%] flex-col bg-stage-bg/70 px-5 pb-5 pt-4 backdrop-blur-xl md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[420px] md:px-8 md:pb-8 md:pt-24"
          >
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.32em] opacity-70">
                  {catName(active)}
                </p>
                <h2 className="truncate font-display text-2xl leading-tight md:text-3xl">
                  {active.name}
                </h2>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <p className="text-xl font-bold">{formatPrice(active.price)}</p>
                <WearActions wear={active} wished={wished} onWish={onWish} />
              </div>
            </div>

            <div role="tablist" className="mt-3 grid grid-cols-2 rounded-full bg-stage-ink/12 p-1">
              {(["about", "details"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => {
                    setTab(t);
                    if (t === "about") setPoint(null);
                  }}
                  className={cn(
                    "rounded-full py-1.5 text-xs font-bold capitalize transition-colors",
                    tab === t ? "bg-stage-ink text-stage-bg" : "opacity-80",
                  )}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
              {tab === "about" ? (
                <p className="text-sm leading-relaxed opacity-90">
                  {active.description || "No description yet."}
                </p>
              ) : active.details.length === 0 ? (
                <p className="text-sm opacity-80">No detail points for this wear yet.</p>
              ) : (
                <ol className="space-y-1.5">
                  {active.details.map((p, n) => (
                    <li key={`${p.label}-${n}`}>
                      <button
                        type="button"
                        aria-pressed={point === n}
                        onClick={() => setPoint(point === n ? null : n)}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                          point === n ? "bg-stage-ink/20" : "bg-stage-ink/8 hover:bg-stage-ink/14",
                        )}
                      >
                        <span className="mt-0.5 text-[10px] font-extrabold opacity-70">
                          {String(n + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold">{p.label}</span>
                          {p.note && <span className="block text-xs opacity-80">{p.note}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="mt-3 grid justify-items-center gap-2">
              <BuyPill
                onBuy={() => openStore(buyUrl(active))}
                color={active.color}
                className="h-12 w-[min(90%,320px)]"
              />
              <button
                type="button"
                onClick={() => onAdd(active, false)}
                className="flex h-12 w-[min(90%,320px)] items-center justify-center rounded-full bg-white text-[15px] font-bold shadow-lg transition-opacity hover:opacity-90"
                style={{ color: wearInk(active.color) }}
              >
                Add to bag
              </button>
              <p className="w-[min(90%,320px)] text-center text-[10px] leading-snug opacity-75">
                {AFFILIATE_NOTE}
              </p>
            </div>
          </section>
        </>
      )}
    </section>
  );
}

export function Stage({
  store,
  cat,
  openId,
  bagCount,
  isAdmin,
  bagOpen,
  wished,
  query,
  view,
  panel,
  onCat,
  onOpen,
  onBag,
  onAdd,
  onWish,
  onQuery,
  onView,
}: StageProps) {
  // The home search bar narrows every row by wear name or category.
  const q = query.trim().toLowerCase();
  const shownStore = useMemo(() => {
    if (!q) return store;
    const catOf = (w: Wear) => store.categories.find((c) => c.id === w.categoryId)?.name ?? "More";
    return { ...store, wears: store.wears.filter((w) => `${w.name} ${catOf(w)}`.toLowerCase().includes(q)) };
  }, [store, q]);
  const groups = useMemo(() => groupsOf(shownStore), [shownStore]);
  const [current, setCurrent] = useState(0);
  const [tone, setTone] = useState<Tone | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const rowEls = useRef<(HTMLElement | null)[]>([]);
  const didInit = useRef(false);

  const [openRow, setOpenRow] = useState<number | null>(null);
  const catName = useCallback(
    (w: Wear) => store.categories.find((c) => c.id === w.categoryId)?.name ?? "More",
    [store.categories],
  );

  // A wear sits in the "All wears" row and in its own category row. The row it was tapped in stays open.
  // A link straight to a wear opens it in its category row.
  const holds = (i: number) =>
    Boolean(openId) && Boolean(groups[i]?.wears.some((w) => w.id === openId));
  const ownRow = groups.findIndex((g, i) => g.id !== ALL_ID && holds(i));
  const anyRow = groups.findIndex((_, i) => holds(i));
  const openGroup = !openId
    ? -1
    : openRow !== null && holds(openRow)
      ? openRow
      : ownRow >= 0
        ? ownRow
        : anyRow;
  const detail = openGroup >= 0;

  const scrollToRow = useCallback((i: number, smooth: boolean) => {
    rowEls.current[i]?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, []);

  // Which category is on screen: the header and chips follow its colours.
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = rowEls.current.indexOf(e.target as HTMLElement);
          if (i >= 0) setCurrent(i);
        }
      },
      { root, threshold: 0.6 },
    );
    rowEls.current.forEach((el) => {
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [groups]);

  // Opening the page on a link to a category or a wear scrolls straight to its row.
  useEffect(() => {
    if (didInit.current || groups.length === 0) return;
    didInit.current = true;
    const target = openGroup >= 0 ? openGroup : groups.findIndex((g) => g.id === cat);
    if (target > 0) scrollToRow(target, false);
  }, [groups, cat, openGroup, scrollToRow]);

  const shellStyle = (tone ? { "--st-ink": tone.ink, "--st-bg": tone.bg } : {}) as CSSProperties;
  const barInk = wearInk(tone?.bg ?? "#111111");
  const barItems: { id: View; label: string; Icon: typeof House }[] = [
    { id: "home", label: "Home", Icon: House },
    { id: "wish", label: "Wishlist", Icon: Heart },
    { id: "search", label: "Search", Icon: Search },
  ];

  return (
    <main
      className="stage relative h-dvh w-full select-none overflow-hidden font-sans"
      style={shellStyle}
    >
      {/* Header */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[60] flex h-14 items-center justify-between px-4 md:px-8">
        <span className="text-sm font-extrabold tracking-[0.28em]">{BRAND}</span>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              to="/admin"
              className="pointer-events-auto flex h-9 items-center gap-2 rounded-full bg-stage-ink/15 px-3 text-xs font-bold backdrop-blur-md transition-colors hover:bg-stage-ink/25"
            >
              <Settings className="size-4" />
              Manage
            </Link>
          )}
          <button
            type="button"
            onClick={onBag}
            aria-label={`Open bag, ${bagCount} items`}
            className="pointer-events-auto flex h-9 items-center gap-2 rounded-full bg-stage-ink/15 px-3 text-xs font-bold backdrop-blur-md transition-colors hover:bg-stage-ink/25"
          >
            <ShoppingBag className="size-4" />
            <span>{bagCount}</span>
          </button>
        </div>
      </header>

      {/* Category chips: jump to a row */}
      <nav
        aria-label="Categories"
        className={cn(
          "absolute inset-x-0 top-14 z-[55] flex gap-2 overflow-x-auto px-4 pb-2 transition-opacity duration-500 [scrollbar-width:none] md:px-8",
          detail && "pointer-events-none opacity-0",
        )}
      >
        {groups.map((g, i) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={i === current}
            onClick={() => {
              scrollToRow(i, true);
              onCat(g.id === OTHER_ID || g.id === ALL_ID ? null : g.id);
            }}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
              i === current
                ? "bg-stage-ink text-stage-bg"
                : "bg-stage-ink/12 hover:bg-stage-ink/22",
            )}
          >
            {g.id === ALL_ID ? "All" : g.name}
          </button>
        ))}
      </nav>

      {/* Search bar on the home screen */}
      <div
        className={cn(
          "absolute inset-x-0 top-[6.25rem] z-[55] px-4 transition-opacity duration-500 md:px-8",
          detail && "pointer-events-none opacity-0",
        )}
      >
        <label className="flex h-9 items-center gap-2 rounded-full bg-stage-ink/14 px-3.5">
          <Search className="size-4 shrink-0 opacity-70" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            placeholder="Search wears"
            aria-label="Search wears"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-stage-ink/60"
          />
        </label>
      </div>

      {/* One row per category, stacked top to bottom */}
      <div
        ref={scroller}
        className={cn(
          "h-dvh snap-y snap-mandatory overscroll-contain [scrollbar-width:none]",
          detail ? "overflow-y-hidden" : "overflow-y-auto",
        )}
      >
        {groups.map((g, i) => (
          <Row
            key={g.id}
            group={g}
            catName={catName}
            nextName={groups[i + 1]?.name}
            openId={openGroup === i ? openId : undefined}
            isCurrent={i === current}
            sectionRef={(el) => {
              rowEls.current[i] = el;
            }}
            onOpen={(id) => {
              setOpenRow(id ? i : null);
              onOpen(id);
            }}
            wished={wished}
            onAdd={onAdd}
            onWish={onWish}
            onNext={() => scrollToRow(i + 1, true)}
            onTone={setTone}
          />
        ))}
        {groups.length === 0 && (
          <div className="flex h-dvh items-center justify-center px-6 text-center">
            <p className="text-sm font-semibold opacity-80">
              {q ? "No wears match your search." : "No wears yet. Check back soon."}
            </p>
          </div>
        )}
      </div>

      {/* Wishlist or Search page, drawn over the line-up */}
      {panel}

      {/* Bottom bar: Home, Wishlist, Search */}
      <nav
        aria-label="Main"
        className={cn(
          "absolute bottom-3 left-1/2 z-[65] flex h-[52px] w-[min(86vw,360px)] -translate-x-1/2 items-center justify-around rounded-full bg-white shadow-lg",
          (detail || bagOpen) && "hidden",
        )}
        style={{ color: barInk }}
      >
        {barItems.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={label}
            aria-current={view === id ? "page" : undefined}
            onClick={() => {
              if (id === "home") {
                onQuery("");
                onCat(null);
                onView("home");
                scrollToRow(0, true);
              } else {
                onView(view === id ? "home" : id);
              }
            }}
            className={cn(
              "flex h-10 w-24 items-center justify-center rounded-full transition-colors",
              view === id ? "bg-black/8" : "opacity-60",
            )}
          >
            <Icon className="size-6" />
          </button>
        ))}
      </nav>
    </main>
  );
            }
