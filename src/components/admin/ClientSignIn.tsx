import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clientAuthApi } from "../../services/clientAuthService";
import { authStorage } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * Sign-in for clients: a link by email, no Google account or password
 * needed. A client's account is made when a collection is shared with them,
 * so only those addresses get a link (api/_lib/clientAuth.ts).
 *
 * Coming back from the link, Better Auth's session is waiting: it is swapped
 * for the site's own session here, and the portal opens.
 */
export function ClientSignIn({
  onSignedIn,
  standalone = false,
}: {
  onSignedIn: () => void;
  /** On the clients' own page: no "client?" divider under another form. */
  standalone?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const tried = useRef<boolean>(false);

  useEffect(() => {
    if (tried.current) {
      return;
    }
    tried.current = true;
    let live = true;
    clientAuthApi
      .exchange()
      .then((token) => {
        if (token && live) {
          authStorage.setToken(token);
          toast.success("Signed in");
          onSignedIn();
        }
      })
      .catch((err: unknown) => {
        toast.error(err instanceof Error ? err.message : "Sign-in failed");
      });
    return () => {
      live = false;
    };
  }, [onSignedIn]);

  const send = async () => {
    setBusy(true);
    try {
      await clientAuthApi.emailLink(email);
      setSentTo(email.trim());
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't send the link"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-gate__form stack stack--mid">
      {standalone ? null : (
        <div aria-hidden className="admin-or">
          <span className="admin-or__rule" />
          <span className="admin-or__word">client?</span>
          <span className="admin-or__rule" />
        </div>
      )}
      {sentTo ? (
        <p className="admin-gate__note" role="status">
          If {sentTo} has access, a sign-in link is on its way. Open it on this
          device.
        </p>
      ) : (
        <form
          aria-label="Client sign in"
          className="stack stack--tight"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <Label htmlFor="client-email">Your email</Label>
          <Input
            autoComplete="email"
            id="client-email"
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
            {busy ? "Sending…" : "Email me a sign-in link"}
          </Button>
        </form>
      )}
    </div>
  );
}
