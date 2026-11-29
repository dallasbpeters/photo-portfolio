/**
 * Signing in to the site with Google, from the desktop app.
 *
 * The site's Google button goes through Neon Auth, which sends the window to
 * Google. This window sends every page off the site to the default browser
 * (main.mjs), and Google refuses to sign anyone in inside an embedded window
 * anyway. So the sign-in happens in the browser, and the browser hands the
 * result back here: the same loopback round trip googleAuth.mjs uses for
 * Drive.
 *
 * 1. Listen on a free local port, with a random `state`.
 * 2. Open the site's /desktop-signin page in the browser, with the port and
 *    the state. That page signs in with Neon and gets the site's session.
 * 3. The page sends the browser to http://127.0.0.1:<port>/done with the
 *    session and the state. A different state is refused.
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { shell } from "electron";

/** How long to wait for the browser round trip before giving up. */
const TIMEOUT_MS = 5 * 60 * 1000;

const DONE_PAGE =
  "<!doctype html><title>Signed in</title><body style='font-family:-apple-system,sans-serif;background:#000;color:#fff;display:grid;place-items:center;height:100vh;margin:0'><p>Signed in. You can close this tab and go back to the app.</p></body>";

/**
 * The site's session token, after the person signs in with Google in their
 * browser.
 *
 * @param {string} origin The site the app shows, such as https://www.example.com.
 * @returns {Promise<string>}
 */
export const signInThroughBrowser = (origin) =>
  new Promise((resolve, reject) => {
    const state = randomBytes(16).toString("hex");

    const server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      // Browsers also ask for /favicon.ico; only the hand-back counts.
      if (url.pathname !== "/done") {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(DONE_PAGE);
      clearTimeout(timer);
      server.close();
      const token = url.searchParams.get("token");
      if (url.searchParams.get("state") !== state) {
        reject(new Error("The sign-in came back with the wrong state."));
      } else if (token) {
        resolve(token);
      } else {
        reject(
          new Error(url.searchParams.get("error") || "The sign-in failed.")
        );
      }
    });
    const timer = setTimeout(() => {
      server.close();
      reject(new Error("Google sign-in timed out. Try again."));
    }, TIMEOUT_MS);

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      const page = new URL("/desktop-signin", origin);
      page.searchParams.set("port", String(port));
      page.searchParams.set("state", state);
      shell.openExternal(page.toString()).catch((e) => {
        clearTimeout(timer);
        server.close();
        reject(e);
      });
    });
  });
