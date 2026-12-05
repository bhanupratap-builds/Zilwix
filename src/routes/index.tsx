import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { BagSheet, type BagLine } from "@/components/store/BagSheet";
import { Stage } from "@/components/store/Stage";
import { adminQuery } from "@/lib/admin";
import { BRAND } from "@/lib/brand";
import { storeQuery, type Wear } from "@/lib/wears";

interface StoreSearch {
  cat?: string;
  wear?: string;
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
  const [bag, setBag] = useState<BagLine[]>([]);
  const [bagOpen, setBagOpen] = useState(false);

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

  const onAdd = useCallback((wear: Wear, buyNow: boolean) => {
    setBag((lines) =>
      lines.some((l) => l.wear.id === wear.id)
        ? lines.map((l) => (l.wear.id === wear.id ? { ...l, qty: l.qty + 1 } : l))
        : [...lines, { wear, qty: 1 }],
    );
    if (buyNow) setBagOpen(true);
    else toast.success(`${wear.name} added to your bag`);
  }, []);

  const onQty = useCallback((id: string, qty: number) => {
    setBag((lines) =>
      qty <= 0
        ? lines.filter((l) => l.wear.id !== id)
        : lines.map((l) => (l.wear.id === id ? { ...l, qty } : l)),
    );
  }, []);

  return (
    <>
      <Stage
        store={store}
        cat={search.cat}
        openId={search.wear}
        bagCount={bag.reduce((n, l) => n + l.qty, 0)}
        isAdmin={isAdmin}
        onCat={onCat}
        onOpen={onOpen}
        onBag={() => setBagOpen(true)}
        onAdd={onAdd}
      />
      <BagSheet open={bagOpen} lines={bag} onOpenChange={setBagOpen} onQty={onQty} />
    </>
  );
}
