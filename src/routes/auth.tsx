import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { BRAND } from "@/lib/brand";

const TITLE = `Sign in — ${BRAND}`;
const DESCRIPTION = `Sign in to manage the ${BRAND} store.`;
const MIN_PASSWORD = 8;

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

type Mode = "signin" | "signup" | "forgot";
type Sent = { kind: "confirm" | "reset"; email: string };

const COPY: Record<Mode, { lead: string; submit: string }> = {
  signin: {
    lead: "Sign in to add, edit and remove the wears and categories in your store.",
    submit: "Sign in",
  },
  signup: {
    lead: "Create your account with your email and a password of your choice.",
    submit: "Create account",
  },
  forgot: {
    lead: "Enter your email and we'll send you a link to choose a new password.",
    submit: "Send reset link",
  },
};

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);

  // Already signed in, or just back from Google or the confirmation email: go to the store manager.
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (live && data.session) void navigate({ to: "/admin", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (live && event === "SIGNED_IN" && session) void navigate({ to: "/admin", replace: true });
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address) return;
    if (mode !== "forgot" && password.length < MIN_PASSWORD) {
      toast.error(`Use a password of at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setBusy("form");
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) {
          toast.error(
            error.code === "email_not_confirmed"
              ? "Confirm your email first: open the link we sent you."
              : "That email and password don't match an account.",
          );
          return;
        }
        void navigate({ to: "/admin", replace: true });
        return;
      }
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) {
          toast.error(
            error.code === "weak_password"
              ? "That password is too easy to guess. Choose a stronger one."
              : error.code === "over_email_send_rate_limit"
                ? "Too many emails were sent. Please wait a few minutes and try again."
                : "The account could not be created. Please try again.",
          );
          return;
        }
        if (data.session) {
          void navigate({ to: "/admin", replace: true });
          return;
        }
        if (data.user && data.user.identities?.length === 0) {
          toast.error("This email already has an account. Sign in instead.");
          setMode("signin");
          return;
        }
        setSent({ kind: "confirm", email: address });
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        toast.error("The reset link could not be sent. Please try again in a few minutes.");
        return;
      }
      setSent({ kind: "reset", email: address });
    } finally {
      setBusy(null);
    }
  };

  const google = async () => {
    setBusy("google");
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setBusy(null);
      toast.error("Sign-in did not finish. Please try again.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/admin", replace: true });
  };

  const switchTo = (next: Mode) => {
    setMode(next);
    setPassword("");
  };

  if (sent) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-5">
        <div className="w-full max-w-sm text-center">
          <MailCheck className="mx-auto size-10 text-muted-foreground" />
          <h1 className="mt-4 font-serif text-3xl">Check your email</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {sent.kind === "confirm"
              ? `We sent a confirmation link to ${sent.email}. Open it to finish creating your account, then sign in here.`
              : `If ${sent.email} has an account, a link to choose a new password is on its way.`}
          </p>
          <Button
            className="mt-6 w-full"
            variant="outline"
            onClick={() => {
              setSent(null);
              switchTo("signin");
            }}
          >
            Back to sign in
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <p className="text-xs font-extrabold tracking-[0.28em] text-muted-foreground">{BRAND}</p>
          <h1 className="mt-3 font-serif text-4xl">Store manager</h1>
          <p className="mt-3 text-sm text-muted-foreground">{COPY[mode].lead}</p>
        </div>

        <form className="mt-8 grid gap-4" onSubmit={(e) => void submit(e)}>
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="h-12 text-base"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {mode === "signin" && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline"
                    onClick={() => switchTo("forgot")}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                required
                minLength={MIN_PASSWORD}
                className="h-12 text-base"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === "signup" && (
                <p className="text-xs text-muted-foreground">At least {MIN_PASSWORD} characters.</p>
              )}
            </div>
          )}
          <Button type="submit" className="h-12 w-full text-base" disabled={busy !== null}>
            {busy === "form" && <Loader2 className="animate-spin" />}
            {COPY[mode].submit}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>
              First time here?{" "}
              <button type="button" className="underline" onClick={() => switchTo("signup")}>
                Create your account
              </button>
            </>
          ) : (
            <button type="button" className="underline" onClick={() => switchTo("signin")}>
              Back to sign in
            </button>
          )}
        </p>

        {mode !== "forgot" && (
          <>
            <div className="my-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px bg-border" />
              or
              <span className="h-px bg-border" />
            </div>
            <Button
              variant="outline"
              className="h-12 w-full text-base"
              disabled={busy !== null}
              onClick={() => void google()}
            >
              {busy === "google" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.8c1.8 0 3.3.6 4.6 1.8L20 3.1A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
                  />
                </svg>
              )}
              Continue with Google
            </Button>
          </>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-muted-foreground underline">
            Back to the store
          </Link>
        </div>
      </div>
    </main>
  );
}
