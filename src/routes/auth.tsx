import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { BRAND } from "@/lib/brand";

const TITLE = `Sign in — ${BRAND}`;
const DESCRIPTION = `Sign in to manage the ${BRAND} store.`;

export const Route = createFileRoute("/auth")({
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
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  // Already signed in, or just back from Google: go straight to the store manager.
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (live && data.session) void navigate({ to: "/admin", replace: true });
    });
    return () => {
      live = false;
    };
  }, [navigate]);

  const signIn = async () => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Sign-in did not finish. Please try again.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/admin", replace: true });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm text-center">
        <p className="text-xs font-extrabold tracking-[0.28em] text-muted-foreground">{BRAND}</p>
        <h1 className="mt-3 font-serif text-4xl">Store manager</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Sign in to add, edit and remove the wears and categories in your store.
        </p>
        <Button
          className="mt-8 h-12 w-full text-base"
          disabled={busy}
          onClick={() => void signIn()}
        >
          {busy && <Loader2 className="animate-spin" />}
          Continue with Google
        </Button>
        <Link to="/" className="mt-6 inline-block text-sm text-muted-foreground underline">
          Back to the store
        </Link>
      </div>
    </main>
  );
}
