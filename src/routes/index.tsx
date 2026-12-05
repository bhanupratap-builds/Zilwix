import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { BagSheet, type BagLine } from "@/components/store/BagSheet";
import { SearchPanel, WishlistPanel } from "@/components/store/Panels";
import { Stage, type View } from "@/components/store/Stage";
import { adminQuery } from "@/lib/admin";
import { BRAND } from "@/lib/brand";
import { useStored } from "@/lib/use-stored";
import { storeQuery, type Wear } from "@/lib/wears";

interface StoreSearch {
  cat?: string;
  wear?: string;
}

/** What is kept in the browser: wear ids and quantities only. */
interface StoredLine {
  id: string;
  qty: number;
}

const DESCRIPTION = `Walk up to the ${BRAND} line-up: swipe through the wears, tap one to see it up close, and add it to your bag.`;

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): StoreSearch => ({
    ...(typeof s["cat"] === "string" && s["cat"] ? { cat: s["cat"] } : {}),
    ...(typeof s["wear"] === "string" && s["wear"] ? { wear: s["wear"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(storeQuery),
  head: () => ({
    meta: [
      { title: `${BRAND} — Pick your next layer` },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: `${BRAND} — Pick your next layer` },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: StoreError,
  notFoundComponent: () => <p className="p-8 text-center text-sm">Nothing here.</p>,
});

function StoreError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-center">
      <p className="text-sm text-muted-foreground">
        The line-up could not be loaded. Please refresh the page.
      </p>
    </div>
  );
}

function Index() {
  const { data: store } = useSuspenseQuery(storeQuery);
  // Browser-only check; the server never knows who is signed in.
  const { data: isAdmin = false } = useQuery(adminQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  // The bag and the wishlist are kept in the browser, so they survive a refresh.
  const [lines, setLines] = useStored<StoredLine[]>("zilwix-bag", []);
  const [wished, setWished] = useStored<string[]>("zilwix-wish", []);
  const [bagOpen, setBagOpen] = useState(false);
  const [view, setView] = useState<View>("home");
  const [query, setQuery] = useState("");

  // Saved ids turned back into wears; a wear that was removed from the store drops out.
  const bag = useMemo<BagLine[]>(
    () =>
      lines.flatMap((l) => {
        const wear = store.wears.find((w) => w.id === l.id);
        return wear ? [{ wear, qty: l.qty }] : [];
      }),
    [lines, store.wears],
  );

  const onCat = useCallback(
    (id: string | null) => {
      void navigate({ to: ".", search: id ? { cat: id } : {}, replace: true });
    },
    [navigate],
  );

  const onOpen = useCallback(
    (id: string | null) => {
      void navigate({
        to: ".",
        search: (prev) => {
          const next: StoreSearch = { ...prev };
          if (id) next.wear = id;
          else delete next.wear;
          return next;
        },
        replace: id === null,
      });
    },
    [navigate],
  );

  const onAdd = useCallback(
    (wear: Wear, buyNow: boolean) => {
      setLines((ls) =>
        ls.some((l) => l.id === wear.id)
          ? ls.map((l) => (l.id === wear.id ? { ...l, qty: l.qty + 1 } : l))
          : [...ls, { id: wear.id, qty: 1 }],
      );
      if (buyNow) setBagOpen(true);
      else toast.success(`${wear.name} added to your bag`);
    },
    [setLines],
  );

  const onQty = useCallback(
    (id: string, qty: number) => {
      setLines((ls) =>
        qty <= 0 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty } : l)),
      );
    },
    [setLines],
  );

  const onWish = useCallback(
    (id: string) => {
      const adding = !wished.includes(id);
      setWished((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
      if (adding) toast.success("Saved to wishlist");
    },
    [wished, setWished],
  );

  // Tapping a wear on the Wishlist or Search page opens it on the home screen.
  const onPick = useCallback(
    (wear: Wear) => {
      setView("home");
      setQuery("");
      onOpen(wear.id);
    },
    [onOpen],
  );

  const panel =
    view === "wish" ? (
      <WishlistPanel store={store} wished={wished} onWish={onWish} onPick={onPick} />
    ) : view === "search" ? (
      <SearchPanel store={store} wished={wished} onWish={onWish} onPick={onPick} />
    ) : null;

  return (
    <>
      <Stage
        store={store}
        cat={search.cat}
        openId={search.wear}
        bagCount={bag.reduce((n, l) => n + l.qty, 0)}
        isAdmin={isAdmin}
        bagOpen={bagOpen}
        wished={wished}
        query={query}
        view={view}
        panel={panel}
        onCat={onCat}
        onOpen={onOpen}
        onBag={() => setBagOpen(true)}
        onAdd={onAdd}
        onWish={onWish}
        onQuery={setQuery}
        onView={setView}
      />
      <BagSheet open={bagOpen} lines={bag} onOpenChange={setBagOpen} onQty={onQty} />
    </>
  );
}
