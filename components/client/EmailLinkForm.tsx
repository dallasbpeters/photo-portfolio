import { useState } from "react";
import { toast } from "sonner";
import { clientAuthApi } from "../../services/clientAuthService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * Asks for a sign-in link by email (api/_lib/clientAuth.ts). Only an address
 * the work was shared with gets one, so the answer reads the same either way.
 */
export function EmailLinkForm({ returnTo }: { returnTo?: string } = {}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    try {
      await clientAuthApi.emailLink(email, returnTo);
      setSentTo(email.trim());
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't send the link"
      );
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <p className="admin-gate__note" role="status">
        If {sentTo} has access, a sign-in link is on its way. It works once, for
        three days. Open it on this device.
      </p>
    );
  }

  return (
    <form
      aria-label="Email me a sign-in link"
      className="stack stack--tight"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <Label htmlFor="client-link-email">Your email</Label>
      <Input
        autoComplete="email"
        id="client-link-email"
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
  );
}
