import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { CLIENT_MIN_PASSWORD } from "../../services/clientAuthService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * Choosing a password, twice over so a typo can't lock anyone out. Used for
 * a client's first password, after their invite link signs them in, and for
 * a new one from a "Forgot your password?" email (area/ClientGate.tsx).
 */
export function ClientPasswordForm({
  email,
  heading,
  note,
  onSubmit,
  submitLabel,
}: {
  /** The account's address, for password managers to file it under. */
  email?: string;
  heading: string;
  note: string;
  onSubmit: (password: string) => Promise<void>;
  submitLabel: string;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < CLIENT_MIN_PASSWORD) {
      toast.error(
        `Your password needs at least ${CLIENT_MIN_PASSWORD} characters.`
      );
      return;
    }
    if (password !== confirm) {
      toast.error("The two passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit(password);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't save your password"
      );
    } finally {
      setBusy(false);
    }
  };

  const label = busy ? "Saving…" : submitLabel;

  return (
    <div className="admin-gate">
      <h2 className="admin-gate__title">{heading}</h2>
      <p className="admin-gate__note">{note}</p>
      <form
        aria-label={heading}
        className="admin-gate__form stack"
        onSubmit={(e) => void submit(e)}
      >
        {/* So password managers save the new password under this address. */}
        <input
          autoComplete="username"
          name="username"
          readOnly
          type="hidden"
          value={email ?? ""}
        />
        <div className="stack stack--tight">
          <Label htmlFor="client-new-password">
            Password (at least {CLIENT_MIN_PASSWORD} characters)
          </Label>
          <Input
            autoComplete="new-password"
            autoFocus
            id="client-new-password"
            minLength={CLIENT_MIN_PASSWORD}
            onChange={(e) => setPassword(e.target.value)}
            required
            size="lg"
            type="password"
            value={password}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="client-confirm-password">Type it again</Label>
          <Input
            autoComplete="new-password"
            id="client-confirm-password"
            minLength={CLIENT_MIN_PASSWORD}
            onChange={(e) => setConfirm(e.target.value)}
            required
            size="lg"
            type="password"
            value={confirm}
          />
        </div>
        <Button
          disabled={busy}
          fullWidth
          size="lg"
          type="submit"
          variant="outline"
        >
          {label}
        </Button>
      </form>
    </div>
  );
}
