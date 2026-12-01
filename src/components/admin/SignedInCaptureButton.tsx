import { KeyRound, LogIn } from "lucide-react";
import { type FormEvent, type RefObject, useState } from "react";
import { toast } from "sonner";
import type { ReviewImage, ReviewScreen } from "../../../config/review.js";
import { browserApi } from "../../services/browserService";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import type { ScreenUpdate } from "./ReviewScreenEditor";
import { replaceScreenImage } from "./reviewEditing";

/**
 * "Capture signed in": the screen's page screenshotted after signing in, for
 * pages the plain capture only ever sees as a login form.
 *
 * The login is sealed on the server (api/reviews/browse.ts) and kept in this
 * browser per site, so the next capture on that site is one click; the
 * password never comes back. A capture signs in fresh each time, so a login
 * that timed out is simply signed in again.
 */

interface SavedLogin {
  loginUrl: string;
  sealedLogin: string;
  username: string;
}

const HAS_SCHEME = /^https?:\/\//i;

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
};

export const loginKey = (url: string): string =>
  `review-signed-in-login:${hostOf(url)}`;

export const readSavedLogin = (url: string): SavedLogin | null => {
  try {
    const raw = localStorage.getItem(loginKey(url));
    const parsed = raw ? (JSON.parse(raw) as SavedLogin) : null;
    return parsed?.sealedLogin ? parsed : null;
  } catch {
    return null;
  }
};

const saveLogin = (url: string, login: SavedLogin) => {
  try {
    localStorage.setItem(loginKey(url), JSON.stringify(login));
  } catch {
    // Private mode: the login is asked for again next time.
  }
};

const forgetLogin = (url: string) => {
  try {
    localStorage.removeItem(loginKey(url));
  } catch {
    // Nothing kept, nothing to forget.
  }
};

const withScheme = (s: string) =>
  !s || HAS_SCHEME.test(s) ? s : `https://${s}`;

export function SignedInCaptureButton({
  live,
  onCaptured,
  onChange,
  slug,
  url,
}: {
  /** The screen as it is now: a capture takes a while, and edits go on. */
  live: RefObject<ReviewScreen>;
  /** After the new picture is on the screen: the model reviews it. */
  onCaptured?: (image: ReviewImage, sourceUrl: string) => void;
  onChange: ScreenUpdate;
  slug: string;
  /** The page address as typed in the screen's field. */
  url: string;
}) {
  const target = withScheme(url.trim());
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [loginUrl, setLoginUrl] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const capture = async (login: SavedLogin) => {
    setBusy(true);
    try {
      const step = await browserApi.capture({
        for: "review",
        sealedLogin: login.sealedLogin,
        slug,
        url: target,
        viewport: live.current.viewport,
      });
      if (!step.image) {
        throw new Error("The page opened but no picture came back");
      }
      replaceScreenImage(live.current, step.image, onChange, {
        sourceUrl: target,
      });
      onCaptured?.(step.image, target);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not capture";
      if (message.includes("saved login")) {
        forgetLogin(target);
      }
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const openLogin = () => {
    const saved = readSavedLogin(target);
    setLoginUrl(saved?.loginUrl || target);
    setUsername(saved?.username ?? "");
    setPassword("");
    setOpen(true);
  };

  const start = () => {
    const saved = readSavedLogin(target);
    if (saved) {
      void capture(saved);
    } else {
      openLogin();
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const signIn = withScheme(loginUrl.trim());
      const { sealedLogin } = await browserApi.seal({
        loginUrl: signIn,
        password,
        username: username.trim(),
      });
      const login = {
        loginUrl: signIn,
        sealedLogin,
        username: username.trim(),
      };
      saveLogin(target, login);
      setOpen(false);
      setPassword("");
      await capture(login);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't save that login"
      );
      setBusy(false);
    }
  };

  const saved = target ? readSavedLogin(target) : null;
  return (
    <>
      <Button
        disabled={busy || !hostOf(target)}
        onClick={start}
        title={
          saved
            ? `Signs in as ${saved.username}, then captures the page`
            : "Signs in with a test account, then captures the page"
        }
        type="button"
        variant="outline"
      >
        <LogIn size={14} />
        {busy ? "Signing in…" : "Capture signed in"}
      </Button>
      {saved ? (
        <Button
          aria-label="Change the sign-in for this site"
          disabled={busy}
          onClick={openLogin}
          size="icon-sm"
          title={`Signed in as ${saved.username}. Change the sign-in`}
          type="button"
          variant="ghost"
        >
          <KeyRound size={14} />
        </Button>
      ) : null}
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign in to {hostOf(target)}</DialogTitle>
            <DialogDescription>
              A browser on the server signs in with this account, opens the page
              and captures it. Use a test account. The password is sealed on the
              server and never shown again; this browser remembers it for{" "}
              {hostOf(target)}.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={(e) => void submit(e)}>
            <div className="space-y-2">
              <Label htmlFor="signed-in-login-url">Sign-in page</Label>
              <Input
                face="mono"
                id="signed-in-login-url"
                onChange={(e) => setLoginUrl(e.target.value)}
                placeholder="https://app.example.com/login"
                type="url"
                value={loginUrl}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="signed-in-username">Email or username</Label>
              <Input
                autoComplete="off"
                id="signed-in-username"
                onChange={(e) => setUsername(e.target.value)}
                value={username}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="signed-in-password">Password</Label>
              <Input
                autoComplete="new-password"
                id="signed-in-password"
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                value={password}
              />
            </div>
            <Button
              disabled={busy || !(username.trim() && password)}
              type="submit"
            >
              Sign in and capture
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
