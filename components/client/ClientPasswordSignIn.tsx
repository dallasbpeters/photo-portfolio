import { useState } from "react";
import { toast } from "sonner";
import { clientAuthApi } from "../../services/clientAuthService";
import { authStorage } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { EmailLinkForm } from "./EmailLinkForm";

/**
 * The clients' sign-in (area/ClientGate.tsx): email and password first, since
 * that is how a client signs in once they have chosen one. Under it, the two
 * ways in for everyone else: a sign-in link by email (first time, or no
 * password yet) and an email to choose a new password (forgotten it).
 */

type Mode = "password" | "link" | "forgot";

export function ClientPasswordSignIn({
  onSignedIn,
  returnTo,
}: {
  onSignedIn: () => void;
  /** Where the emailed links land (this site's own address); the clients' page by default. */
  returnTo?: string;
}) {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    try {
      await clientAuthApi.signIn(email, password);
      const token = await clientAuthApi.exchange();
      if (!token) {
        throw new Error("Couldn't sign you in. Try again.");
      }
      authStorage.setToken(token);
      toast.success("Signed in");
      onSignedIn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't sign you in");
    } finally {
      setBusy(false);
    }
  };

  const askReset = async () => {
    setBusy(true);
    try {
      await clientAuthApi.requestReset(email, returnTo);
      setResetSentTo(email.trim());
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't send the email"
      );
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Button
      fullWidth
      onClick={() => {
        setMode("password");
        setResetSentTo(null);
      }}
      type="button"
      variant="link"
    >
      Back to sign in with a password
    </Button>
  );

  if (mode === "link") {
    return (
      <div className="admin-gate__form stack stack--mid">
        <p className="admin-gate__note">
          First time here, or haven't chosen a password yet? We'll email you a
          link that signs you in. After that, you'll choose a password.
        </p>
        <EmailLinkForm returnTo={returnTo} />
        {back}
      </div>
    );
  }

  if (mode === "forgot") {
    return (
      <div className="admin-gate__form stack stack--mid">
        {resetSentTo ? (
          <p className="admin-gate__note" role="status">
            If {resetSentTo} has an account, an email with a link to choose a
            new password is on its way. The link works for an hour.
          </p>
        ) : (
          <form
            aria-label="Forgot your password"
            className="stack stack--tight"
            onSubmit={(e) => {
              e.preventDefault();
              void askReset();
            }}
          >
            <p className="admin-gate__note">
              Enter your email and we'll send you a link to choose a new
              password.
            </p>
            <Label htmlFor="client-reset-email">Your email</Label>
            <Input
              autoComplete="email"
              id="client-reset-email"
              onChange={(e) => setEmail(e.target.value)}
              required
              size="lg"
              type="email"
              value={email}
            />
            <Button
              disabled={busy || !email.trim()}
              fullWidth
              size="lg"
              type="submit"
              variant="outline"
            >
              {busy ? "Sending…" : "Email me a link"}
            </Button>
          </form>
        )}
        {back}
      </div>
    );
  }

  return (
    <div className="admin-gate__form stack stack--mid">
      <form
        aria-label="Client sign in"
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void signIn();
        }}
      >
        <div className="stack stack--tight">
          <Label htmlFor="client-email">Your email</Label>
          <Input
            autoComplete="username"
            id="client-email"
            onChange={(e) => setEmail(e.target.value)}
            required
            size="lg"
            type="email"
            value={email}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="client-password">Password</Label>
          <Input
            autoComplete="current-password"
            id="client-password"
            onChange={(e) => setPassword(e.target.value)}
            required
            size="lg"
            type="password"
            value={password}
          />
        </div>
        <Button
          disabled={busy || !(email.trim() && password)}
          fullWidth
          size="lg"
          type="submit"
          variant="outline"
        >
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <Button
        fullWidth
        onClick={() => setMode("forgot")}
        type="button"
        variant="link"
      >
        Forgot your password?
      </Button>
      <Button
        fullWidth
        onClick={() => setMode("link")}
        type="button"
        variant="link"
      >
        First time here? Email me a sign-in link
      </Button>
    </div>
  );
}
