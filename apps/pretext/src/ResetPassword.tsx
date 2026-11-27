import { type FormEvent, useState } from "react";
import { authClient } from "./auth";
import { Button } from "./kit/Button";
import { Card } from "./kit/Card";
import { Input } from "./kit/Input";
import { Text } from "./kit/Text";
import { go } from "./navigation";
import posthog from "./posthog";

export function ResetPassword() {
  const [token] = useState(() =>
    new URLSearchParams(location.search).get("token")
  );
  const [error, setError] = useState<string | null>(() =>
    new URLSearchParams(location.search).has("error")
      ? "That reset link has expired or is invalid. Request a new one."
      : null
  );
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState("");
  const back = () => {
    const url = new URL(location.href);
    url.searchParams.delete("token");
    url.searchParams.delete("error");
    history.replaceState(null, "", url);
    go("/login");
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = token
        ? await authClient.resetPassword({ newPassword: value, token })
        : await authClient.requestPasswordReset({
            email: value.trim(),
            redirectTo: new URL("/#/reset", location.origin).href,
          });
      if (result.error) {
        setError(result.error.message || "Couldn’t reset your password.");
      } else {
        posthog.capture(
          token ? "password_reset_completed" : "password_reset_requested"
        );
        setComplete(true);
      }
    } catch {
      setError("Couldn’t reach Pretext. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Reset your password" variant="sign-in">
      <form className="entry-screen__form" onSubmit={submit}>
        {complete ? (
          <Text role="status" variant="body">
            {token
              ? "Password updated. Sign in with your new password."
              : "If that email has an account, a password reset link has been sent."}
          </Text>
        ) : (
          <>
            <Input
              autoComplete={token ? "new-password" : "email"}
              label={token ? "New password" : "Email Address"}
              minLength={token ? 8 : undefined}
              onValueChange={setValue}
              required
              showLabel
              value={value}
              variant={token ? "password" : "email"}
            />
            {Boolean(error) && (
              <Text role="alert" variant="body">
                {error}
              </Text>
            )}
            <Button disabled={busy} type="submit">
              {token ? "Save new password" : "Send reset link"}
            </Button>
          </>
        )}
        <Button onClick={back} type="button" variant="no-border-text">
          Back to sign in
        </Button>
      </form>
    </Card>
  );
}
