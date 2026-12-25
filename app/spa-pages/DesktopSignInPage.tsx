import { useEffect, useState } from "react";
import {
  neonTokenIfSignedIn,
  startGoogleSignIn,
} from "../../services/neonAuth";
import { sharingApi } from "../../services/sharingService";

/**
 * The desktop app's sign-in, done in the person's own browser.
 *
 * The app opens this page with a local port and a state
 * (electron/siteSignIn.mjs). The page signs in with Google through Neon,
 * gets the site's session for that sign-in, and sends the browser to the
 * app's local port with it. The app checks the state, and the person is
 * signed in there.
 *
 * Only ever sends the session to 127.0.0.1: the port is the one thing taken
 * from the address, so this page can never hand a session to another site.
 */

const TRIED_KEY = "desktop_signin_tried";
const PORT = /^\d{2,5}$/;

/** The app's local address for the hand-back, or null for a bad link. */
export const handBackUrl = (
  search: string,
  result: { error: string } | { token: string }
): string | null => {
  const params = new URLSearchParams(search);
  const port = params.get("port") ?? "";
  const state = params.get("state") ?? "";
  if (!(PORT.test(port) && Number(port) <= 65_535 && state)) {
    return null;
  }
  const url = new URL(`http://127.0.0.1:${port}/done`);
  url.searchParams.set("state", state);
  if ("token" in result) {
    url.searchParams.set("token", result.token);
  } else {
    url.searchParams.set("error", result.error);
  }
  return url.toString();
};

/** Signs in, or goes to Google first. Resolves to what to hand back. */
const signIn = async (): Promise<
  { error: string } | { token: string } | null
> => {
  const neonToken = await neonTokenIfSignedIn();
  if (neonToken) {
    sessionStorage.removeItem(TRIED_KEY);
    return { token: await sharingApi.loginWithNeon(neonToken) };
  }
  // Back from Google and still not signed in: stop, rather than loop.
  if (sessionStorage.getItem(TRIED_KEY)) {
    sessionStorage.removeItem(TRIED_KEY);
    return { error: "Google sign-in did not finish. Try again." };
  }
  sessionStorage.setItem(TRIED_KEY, "1");
  await startGoogleSignIn();
  return null;
};

export function DesktopSignInPage() {
  const [message, setMessage] = useState("Signing in with Google…");

  useEffect(() => {
    if (!handBackUrl(window.location.search, { token: "" })) {
      setMessage("This link is not from the app. Sign in from the app again.");
      return;
    }
    const finish = (result: { error: string } | { token: string }) => {
      const url = handBackUrl(window.location.search, result);
      if (url) {
        setMessage("Going back to the app…");
        window.location.replace(url);
      }
    };
    signIn()
      .then((result) => {
        if (result) {
          finish(result);
        }
      })
      .catch((e: unknown) =>
        finish({ error: e instanceof Error ? e.message : "Sign-in failed" })
      );
  }, []);

  return (
    <main className="admin-gate">
      <p className="admin-gate__note" role="status">
        {message}
      </p>
    </main>
  );
}
