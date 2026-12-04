import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ChevronLeft, ChevronRight, ShoppingBag, X } from "lucide-react";
import { BRAND, formatPrice } from "@/lib/brand";
import { FONT_FAMILIES, paletteFor, resolveFontStyle } from "@/lib/palette";
import type { Store, Wear } from "@/lib/wears";
import { cn } from "@/lib/utils";

interface StageProps {
  store: Store;
  cat: string | undefined;
  openId: string | undefined;
  bagCount: number;
  onCat: (id: string | null) => void;
  onOpen: (id: string | null) => void;
  onBag: () => void;
  onAdd: (wear: Wear, buyNow: boolean) => void;
}

const SCALE = [1, 0.74, 0.56, 0.44] as const;
const FADE = [1, 0.95, 0.6, 0] as const;
const BLUR = [0, 1, 2.5, 5] as const;
const ZOOM = 2.1;

const fontOf = (w: Wear) => FONT_FAMILIES[resolveFontStyle(w.fontStyle, w.color)];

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

export function Stage({ store, cat, openId, bagCount, onCat, onOpen, onBag, onAdd }: StageProps) {
  const activeCat = store.categories.find((c) => c.id === cat);
  const wears = useMemo(
    () => (activeCat ? store.wears.filter((w) => w.categoryId === activeCat.id) : store.wears),
    [store.wears, activeCat],
  );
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
      if (detail) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, go, close]);

  // Swipe and wheel move along the line-up; a drag must not also count as a tap.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const lastWheel = useRef(0);
  const lineRef = useRef<HTMLDivElement>(null);

  const palette = useMemo(() => (active ? paletteFor(active.color) : null), [active]);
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
  const category = (w: Wear) => store.categories.find((c) => c.id === w.categoryId)?.name ?? "Wear";

  return (
    <main
      className="stage relative h-dvh w-full touch-pan-y select-none overflow-hidden font-sans"
      style={stageStyle}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY };
        dragged.current = false;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const el = lineRef.current;
        if (!d || detail || !el) return;
        let dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (!dragged.current && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) return;
        dragged.current = true;
        // Rubber-band at the first and last wear.
        if ((dx > 0 && index === 0) || (dx < 0 && index === wears.length - 1)) dx *= 0.3;
        el.classList.add("dragging");
        el.style.setProperty("--drag", `${dx}px`);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        lineRef.current?.classList.remove("dragging");
        lineRef.current?.style.setProperty("--drag", "0px");
        if (!d || detail) return;
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          dragged.current = true;
          go(dx < 0 ? 1 : -1);
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        dragged.current = false;
        lineRef.current?.classList.remove("dragging");
        lineRef.current?.style.setProperty("--drag", "0px");
      }}
      onWheel={(e) => {
        if (detail) return;
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const now = Date.now();
        if (Math.abs(delta) < 25 || now - lastWheel.current < 650) return;
        lastWheel.current = now;
        go(delta > 0 ? 1 : -1);
      }}
    >
      {/* Giant name behind the wears */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-[4%] transition-[top,height,transform] duration-700 ease-out",
          detail
            ? "top-[9%] h-[30%] scale-110 md:right-[420px] md:top-[18%] md:h-[46%]"
            : "top-[25%] h-[28%] md:top-[18%] md:h-[46%]",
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

      {/* Header */}
      <header className="absolute inset-x-0 top-0 z-40 flex h-14 items-center justify-between px-4 md:px-8">
        <span className="text-sm font-extrabold tracking-[0.28em]">{BRAND}</span>
        <button
          type="button"
          onClick={onBag}
          aria-label={`Open bag, ${bagCount} items`}
          className="flex h-9 items-center gap-2 rounded-full bg-stage-ink/15 px-3 text-xs font-bold backdrop-blur-md transition-colors hover:bg-stage-ink/25"
        >
          <ShoppingBag className="size-4" />
          <span>{bagCount}</span>
        </button>
      </header>

      {/* Category chips and headline, browsing only */}
      <div
        className={cn(
          "absolute inset-x-0 top-14 z-30 transition-opacity duration-500",
          detail && "pointer-events-none opacity-0",
        )}
      >
        <nav
          aria-label="Categories"
          className="flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:px-8"
        >
          {[{ id: null as string | null, name: "All" }, ...store.categories].map((c) => {
            const on = (c.id ?? undefined) === activeCat?.id;
            return (
              <button
                key={c.id ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setIndex(0);
                  onCat(c.id);
                }}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  on ? "bg-stage-ink text-stage-bg" : "bg-stage-ink/12 hover:bg-stage-ink/22",
                )}
              >
                {c.name}
              </button>
            );
          })}
        </nav>
        <div className="px-4 pt-3 md:px-8">
          <p className="text-xs font-medium opacity-75">
            {wears.length} {wears.length === 1 ? "wear" : "wears"} in the line-up
          </p>
          <h1 className="mt-0.5 text-[1.7rem] font-extrabold leading-[1.02] tracking-tight md:text-4xl">
            Pick your
            <br />
            next layer.
          </h1>
        </div>
      </div>

      {/* The line-up */}
      <div
        ref={lineRef}
        className={cn(
          "lineup absolute inset-x-0",
          detail
            ? "bottom-[52%] top-[8%] md:bottom-[7%] md:right-[420px] md:top-[9%]"
            : "bottom-[29%] top-[27%] md:bottom-[24%] md:top-[19%]",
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
            width: `min(${detail ? 78 : 64}cqw, calc(${detail ? 100 : 94}cqh * ${w.imageRatio}))`,
            aspectRatio: String(w.imageRatio),
            pointerEvents: hidden || d === 3 ? "none" : "auto",
          } as CSSProperties;
          return (
            <div key={w.id} className="lineup-item" style={style}>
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
            "absolute inset-x-0 bottom-0 z-30 flex flex-col items-center px-4 pb-6 text-center transition-all duration-500 md:pb-8",
            detail && "pointer-events-none translate-y-6 opacity-0",
          )}
        >
          <div key={active.id} className="rise-in">
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] opacity-70">
              {category(active)}
            </p>
            <h2 className="mt-1 font-display text-2xl leading-tight md:text-3xl">{active.name}</h2>
            <p className="mt-1 text-base font-semibold opacity-90">{formatPrice(active.price)}</p>
          </div>
          <div className="mt-4 flex items-center gap-4">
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
        </div>
      )}

      {!active && (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
          <p className="text-sm font-semibold opacity-80">
            No wears here yet. Pick another category or check back soon.
          </p>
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
                  {category(active)}
                </p>
                <h2 className="truncate font-display text-2xl leading-tight md:text-3xl">
                  {active.name}
                </h2>
              </div>
              <p className="shrink-0 text-xl font-bold">{formatPrice(active.price)}</p>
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

            <div className="mt-3 grid gap-2">
              <button
                type="button"
                onClick={() => onAdd(active, true)}
                className="h-11 rounded-full border-2 border-stage-ink text-sm font-bold transition-colors hover:bg-stage-ink/10"
              >
                Buy now
              </button>
              <button
                type="button"
                onClick={() => onAdd(active, false)}
                className="flex h-11 items-center justify-between rounded-full bg-stage-ink pl-5 pr-1.5 text-sm font-bold text-stage-bg transition-opacity hover:opacity-90"
              >
                <span>Add to bag</span>
                <span className="rounded-full bg-stage-bg px-3 py-1.5 text-xs text-stage-ink">
                  {formatPrice(active.price)}
                </span>
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
                   }
