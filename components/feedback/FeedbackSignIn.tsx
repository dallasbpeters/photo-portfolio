"use client";

import { useCallback, useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { FEEDBACK_MESSAGE } from "../../config/webFeedbackMessage";
import { clientAuthApi } from "../../services/clientAuthService";
import { feedbackApi } from "../../services/feedbackService";
import { authStorage } from "../../services/portfolioService";
import { useSiteSettings } from "../../theme/SiteSettingsProvider";
import { ClientPasswordForm } from "../client/ClientPasswordForm";
import { ClientPasswordSignIn } from "../client/ClientPasswordSignIn";
import "../../app/spa-pages/AdminPage.css";
import "../../styles/adminChrome.css";

/**
 * The feedback widget's sign-in, in a popup over a client's website
 * (widget/feedback/auth.ts opens it with ?key=&origin=).
 *
 * The client signs in here as they do on the clients' page: email and
 * password, an emailed link, or "Forgot your password?" (whose link comes
 * back here with ?token=). The admin, already signed in on this site, goes
 * straight through. The site's token is then traded for the widget's own
 * (api/_lib/feedbackToken.ts), and posted to the page that opened the
 * popup, only if it is at `origin`: the browser itself checks that.
 *
 * A link from an email opens in a tab of its own, with no page to post to:
 * that tab says to go back, and the next popup finds the session and closes.
 */

const SCHEME = /^https?:\/\//;
const ASKS_SIGN_IN = /sign in/i;

type State = "checking" | "out" | "password" | "reset" | "done" | "error";

const params = () => new URLSearchParams(window.location.search);

/** This page's address without the one-time ?token= and ?error=. */
const returnTo = () => {
  const url = new URL(window.location.href);
  url.searchParams.delete("token");
  url.searchParams.delete("error");
  return url.toString();
};

/** The site's token: a client's from their Better Auth cookie, else the stored one. */
const siteToken = async (): Promise<string | null> => {
  const fromCookie = await clientAuthApi.exchange().catch(() => null);
  if (fromCookie) {
    authStorage.setToken(fromCookie);
    return fromCookie;
  }
  return authStorage.getToken();
};

export function FeedbackSignIn() {
  const { settings } = useSiteSettings();
  const [state, setState] = useState<State>("checking");
  const [error, setError] = useState("");
  const [email, setEmail] = useState<string | undefined>();
  const key = params().get("key") ?? "";
  const origin = params().get("origin") ?? "";
  const host = origin.replace(SCHEME, "");

  const finish = useCallback(async () => {
    const token = await siteToken();
    if (!token) {
      setState("out");
      return;
    }
    if ((await clientAuthApi.hasPassword()) === false) {
      setState("password");
      return;
    }
    try {
      const granted = await feedbackApi.grant(key, origin);
      setEmail(granted.user.email);
      if (window.opener) {
        (window.opener as Window).postMessage(
          { token: granted.token, type: FEEDBACK_MESSAGE, user: granted.user },
          granted.origin
        );
        window.close();
      }
      setState("done");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      // A stale or wrong token: sign in again rather than stop here.
      if (ASKS_SIGN_IN.test(message)) {
        authStorage.setToken(null);
        setState("out");
        return;
      }
      setError(message || "Couldn't sign you in");
      setState("error");
    }
  }, [key, origin]);

  useEffect(() => {
    if (params().get("token")) {
      setState("reset");
      return;
    }
    if (params().get("error") === "INVALID_TOKEN") {
      toast.error("That link has run out or was already used.");
    }
    void finish();
  }, [finish]);

  const signOut = () => {
    authStorage.setToken(null);
    void clientAuthApi.signOut();
    setState("out");
  };

  return (
    <div className="page admin-page">
      <Toaster position="top-center" theme="dark" />
      <main className="admin-page__main">
        <div className="admin-gate">
          <h1 className="admin-gate__title">{settings.shortName}</h1>
          {key && origin ? null : (
            <p className="admin-gate__note" role="alert">
              Open this from the feedback button on a website.
            </p>
          )}
          {state === "checking" ? (
            <p className="admin-gate__note">Signing you in…</p>
          ) : null}
          {state === "out" ? (
            <>
              <p className="admin-gate__note">
                Sign in to leave feedback on {host || "this website"}.
              </p>
              <ClientPasswordSignIn
                onSignedIn={() => void finish()}
                returnTo={returnTo()}
              />
            </>
          ) : null}
          {state === "password" ? (
            <ClientPasswordForm
              email={email}
              heading="Choose your password"
              note="You're signed in with the link from your email. Choose a password to sign in with from now on."
              onSubmit={async (password) => {
                await clientAuthApi.setPassword(password);
                toast.success("Password saved");
                await finish();
              }}
              submitLabel="Save password and continue"
            />
          ) : null}
          {state === "reset" ? (
            <ClientPasswordForm
              heading="Choose a new password"
              note="Your old password stops working once you save the new one."
              onSubmit={async (password) => {
                await clientAuthApi.resetPassword(
                  params().get("token") ?? "",
                  password
                );
                toast.success("Password changed. Sign in with the new one.");
                window.history.replaceState(null, "", returnTo());
                setState("out");
              }}
              submitLabel="Save new password"
            />
          ) : null}
          {state === "done" ? (
            <p className="admin-gate__note" role="status">
              You're signed in{email ? ` as ${email}` : ""}. Go back to{" "}
              {host || "the website"} and click “Sign in” on the feedback
              button. You can close this tab.
            </p>
          ) : null}
          {state === "error" ? (
            <>
              <p className="admin-gate__note" role="alert">
                {error}
              </p>
              <button className="quiet-link" onClick={signOut} type="button">
                Sign in with another account
              </button>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
