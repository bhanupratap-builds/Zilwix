import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { BRAND } from "@/lib/brand";

const TITLE = `Choose a new password — ${BRAND}`;
const DESCRIPTION = `Choose a new password for the ${BRAND} store manager.`;
const MIN_PASSWORD = 8;

export const Route = createFileRoute("/reset-password")({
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
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // "checking" until the link from the email has been read; "invalid" when it is missing or expired.
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const fromEmail =
      window.location.hash.includes("type=recovery") ||
      new URLSearchParams(window.location.search).has("code");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (live && session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) {
        setState("ready");
      }
    });
    const settle = async () => {
      const { data: current } = await supabase.auth.getSession();
      if (!live) return;
      if (current.session) setState("ready");
      else if (!fromEmail) setState("invalid");
    };
    void settle();
    // A link that never produces a session has expired or was already used.
    const timer = window.setTimeout(() => {
      if (live) setState((s) => (s === "checking" ? "invalid" : s));
    }, 6000);
    return () => {
      live = false;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      toast.error(`Use a password of at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (password !== again) {
      toast.error("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(
        error.code === "same_password"
          ? "Choose a password different from your old one."
          : error.code === "weak_password"
            ? "That password is too easy to guess. Choose a stronger one."
            : "The password could not be changed. Please ask for a new link.",
      );
      return;
    }
    toast.success("Password changed");
    void navigate({ to: "/admin", replace: true });
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <p className="text-xs font-extrabold tracking-[0.28em] text-muted-foreground">{BRAND}</p>
          <h1 className="mt-3 font-serif text-4xl">New password</h1>
        </div>

        {state === "checking" && (
          <Loader2 className="mx-auto mt-8 size-6 animate-spin text-muted-foreground" />
        )}

        {state === "invalid" && (
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              This link has expired or was already used. Ask for a new one from the sign-in page.
            </p>
            <Button asChild className="mt-6 w-full" variant="outline">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        )}

        {state === "ready" && (
          <form className="mt-8 grid gap-4" onSubmit={(e) => void submit(e)}>
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={MIN_PASSWORD}
                className="h-12 text-base"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="again">Repeat it</Label>
              <Input
                id="again"
                type="password"
                autoComplete="new-password"
                required
                className="h-12 text-base"
                value={again}
                onChange={(e) => setAgain(e.target.value)}
              />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              Save new password
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
