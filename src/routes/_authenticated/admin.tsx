import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useNavigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useState } from "react";
import { LogOut, Pencil, Plus, Store as StoreIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CategoryPanel } from "@/components/admin/CategoryPanel";
import { WearDialog } from "@/components/admin/WearDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { adminQuery, deleteCategory, deleteWear } from "@/lib/admin";
import { AFFILIATE_NOTE, BRAND, formatPrice } from "@/lib/brand";
import { paletteFor } from "@/lib/palette";
import { storeQuery, type Wear } from "@/lib/wears";

const TITLE = `Store manager — ${BRAND}`;
const DESCRIPTION = `Add, edit and remove the wears and categories of the ${BRAND} store.`;

export const Route = createFileRoute("/_authenticated/admin")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(adminQuery),
      context.queryClient.ensureQueryData(storeQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
  errorComponent: AdminError,
  notFoundComponent: () => <p className="p-8 text-center text-sm">Nothing here.</p>,
});

function AdminError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 text-center">
      <p className="text-sm text-muted-foreground">
        The store manager could not be loaded. Please refresh the page.
      </p>
    </div>
  );
}

type Removal =
  | { kind: "wear"; id: string; name: string; imageUrl: string }
  | { kind: "category"; id: string; name: string; imageUrl: string };

function AdminPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: isAdmin } = useSuspenseQuery(adminQuery);
  const { data: store } = useSuspenseQuery(storeQuery);
  const [form, setForm] = useState<{ wear: Wear | null } | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);

  const remove = useMutation({
    mutationFn: (target: Removal) =>
      target.kind === "wear" ? deleteWear(target) : deleteCategory(target),
    onSuccess: async (_, target) => {
      await queryClient.invalidateQueries({ queryKey: storeQuery.queryKey });
      toast.success(`${target.name} deleted`);
      setRemoval(null);
    },
    onError: (error) => toast.error(error.message),
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  const header = (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-md">
      <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold tracking-[0.28em] text-muted-foreground">
            {BRAND}
          </p>
          <h1 className="truncate font-serif text-2xl leading-tight">Store manager</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <StoreIcon />
              View store
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            <LogOut />
            Log out
          </Button>
        </div>
      </div>
    </header>
  );

  if (!isAdmin) {
    return (
      <div className="min-h-dvh bg-background">
        {header}
        <main className="mx-auto max-w-md px-5 py-16 text-center">
          <h2 className="font-serif text-3xl">This account can't manage the store</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            You are signed in as {user.email}. Only the store's owner can add, edit or delete wears
            and categories.
          </p>
          <Button className="mt-6" variant="outline" onClick={() => void signOut()}>
            Sign in with another account
          </Button>
        </main>
      </div>
    );
  }

  const categoryName = (id: string | null) =>
    store.categories.find((c) => c.id === id)?.name ?? "No category";

  return (
    <div className="min-h-dvh bg-background">
      {header}
      <main className="mx-auto max-w-3xl px-4 py-6">
        <aside
          aria-label="Affiliate disclaimer"
          className="mb-4 rounded-xl border bg-muted/60 p-3 text-sm"
        >
          <p className="font-semibold">Affiliate disclaimer</p>
          <p className="mt-1 text-muted-foreground">{AFFILIATE_NOTE}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Shoppers see this note under the Buy now button of every wear.
          </p>
        </aside>
        <Tabs defaultValue="wears">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="wears">Wears ({store.wears.length})</TabsTrigger>
            <TabsTrigger value="categories">Categories ({store.categories.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="wears" className="mt-4 grid gap-4">
            <Button className="h-12 w-full text-base" onClick={() => setForm({ wear: null })}>
              <Plus />
              Add a wear
            </Button>
            {store.wears.length === 0 ? (
              <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                Your store is empty. Add your first wear above.
              </p>
            ) : (
              <ul className="grid gap-2">
                {store.wears.map((w) => (
                  <li
                    key={w.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-2"
                  >
                    <div
                      className="flex size-16 shrink-0 items-center justify-center rounded-lg p-1.5"
                      style={{ background: paletteFor(w.color).bg }}
                    >
                      <img
                        src={w.imageUrl}
                        alt=""
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{w.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {w.brand ? `${w.brand} · ` : ""}
                        {categoryName(w.categoryId)} · approx. {formatPrice(w.price)}
                        {w.affiliateUrl ? "" : " · no affiliate link"}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit ${w.name}`}
                        onClick={() => setForm({ wear: w })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${w.name}`}
                        onClick={() =>
                          setRemoval({ kind: "wear", id: w.id, name: w.name, imageUrl: w.imageUrl })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="categories" className="mt-4">
            <CategoryPanel
              store={store}
              onDelete={(c) => setRemoval({ kind: "category", id: c.id, name: c.name, imageUrl: c.imageUrl })}
            />
          </TabsContent>
        </Tabs>
      </main>

      <WearDialog
        open={form !== null}
        wear={form?.wear ?? null}
        categories={store.categories}
        onClose={() => setForm(null)}
      />

      <AlertDialog open={removal !== null} onOpenChange={(open) => !open && setRemoval(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {removal?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removal?.kind === "category"
                ? "The wears in this category stay in your store, without a category."
                : "This wear is removed from your store for good."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (removal) remove.mutate(removal);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
