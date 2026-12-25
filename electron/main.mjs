/**
 * Thin desktop shell for the photo portfolio.
 *
 * It opens one window on the live site and runs the vector bridge beside it.
 * Nothing from `api/` runs here — the site's own deployment serves every
 * request, so the app is only a window, a dock icon and the local bridge.
 *
 * Pick the site with the ELECTRON_SITE variable or `--site=<key>`:
 *   ELECTRON_SITE=addison pnpm electron:dev
 *
 * Or point it at one exact deployment, which is how a branch gets looked at:
 *   ELECTRON_ORIGIN=https://<branch-preview>.vercel.app pnpm electron:dev
 *   pnpm electron:dev -- --origin=https://<branch-preview>.vercel.app
 *
 * Or at the dev server on this computer (pnpm dev), so a change shows
 * without a deploy:
 *   pnpm electron:local
 *
 * An origin wins over a site. Reviewing a branch means naming a deployment, and
 * a preview URL belongs to no site key — so there is nothing to add to
 * SITE_URLS and nothing to remember to take out again afterwards.
 *
 * A preview is behind Vercel Authentication. Either sign in when the wall
 * appears — the window is allowed to follow the redirect with an override in
 * force — or skip it with the project's bypass secret:
 *   ELECTRON_BYPASS=<secret> ELECTRON_ORIGIN=<preview> pnpm electron:dev
 *
 * Boot on demand: the app exits when the window closes, including on macOS.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  Notification,
  shell,
  systemPreferences,
} from "electron";
import { registerContextMenu } from "./contextMenu.mjs";
import { forgetGoogleToken, requestGoogleToken } from "./googleAuth.mjs";
import { registerKitSync } from "./kitSync.mjs";
import { guardWebviews, registerLiveBrowser } from "./liveBrowser.mjs";
import { signInThroughBrowser } from "./siteSignIn.mjs";
import { startUpdates } from "./updates.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Shown in the menu bar, the dock and the About box. Must match productName. */
const APP_NAME = "Photos";

/** Where the window opens. The admin sign-in lives here. */
const START_PATH = "/admin";

// In `electron .` the name would otherwise read "Electron" everywhere the OS
// shows it. The packaged app gets it from electron-builder; this covers dev.
app.setName(APP_NAME);

// More room for what Chromium has drawn. A long page in the page builder, at
// a Retina screen's two pixels a point, with full-width pictures, went past
// the default budget: the console filled with "tile memory limits exceeded,
// some content may not draw", and section backgrounds were left blank. Set
// before the app is ready, as command-line switches must be.
app.commandLine.appendSwitch("force-gpu-mem-available-mb", "4096");
app.commandLine.appendSwitch("force-gpu-mem-discardable-limit-mb", "2048");

/** Where each site lives. Keys match SITE / NEXT_PUBLIC_SITE. */
const SITE_URLS = {
  addison: "https://addisonsphotos.com",
  cyan: "https://cyansphotos.com",
  "dallas-images": "https://dallaspeters.com",
};

const siteArg = process.argv
  .find((a) => a.startsWith("--site="))
  ?.slice("--site=".length);
const site = siteArg || process.env.ELECTRON_SITE || "dallas-images";

const originArg = process.argv
  .find((a) => a.startsWith("--origin="))
  ?.slice("--origin=".length);

/**
 * One clean https://host out of whatever was typed.
 *
 * Accepts a bare host, a full URL, a URL with a path, and a URL that has been
 * through a shell or a copy-paste and come out as "https://https//host" — the
 * exact string this first shipped against. Everything up to the host is
 * discarded and the scheme put back once, so the only thing that can be wrong
 * is the host itself, which is the only thing that was ever meant to vary.
 */
/** Every scheme-ish prefix, however many times it was doubled. */
const LEADING_SCHEMES = /^(?:https?:?\/*)+/i;
/** A path, query or fragment after the host. */
const AFTER_HOST = /[/?#].*$/;

/** This computer: the dev server (pnpm dev), which speaks plain http. */
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

const normaliseOrigin = (raw) => {
  const host = raw.trim().replace(LEADING_SCHEMES, "").replace(AFTER_HOST, "");
  if (!host) {
    return "";
  }
  return LOCAL_HOST.test(host) ? `http://${host}` : `https://${host}`;
};

const originOverride = normaliseOrigin(
  originArg || process.env.ELECTRON_ORIGIN || ""
);

const origin = originOverride || SITE_URLS[site];
if (!origin) {
  console.error(
    `[electron] unknown site "${site}"; known: ${Object.keys(SITE_URLS).join(", ")}`
  );
  app.exit(1);
}
if (originOverride) {
  console.log(`[electron] origin override: ${origin}`);
}

/**
 * Which vector editor the bridge should open, for a packaged app.
 *
 * The dev stack reads this out of .env.local, which a packaged app does not
 * have and is not next to. An app launched from the Dock has almost no
 * environment either — no shell has run, so an export in a profile never
 * reaches here. So it lives in a file beside the Google tokens, in the one
 * directory that survives an update.
 *
 * Write the app's name, or a full path to the .app when two installs share a
 * name — a Mac App Store editor and its own browser PWA both answer to "Boxy
 * SVG", and the PWA is a launcher stub that ignores the file it is handed.
 *
 *   echo '/Applications/Boxy SVG.app' > \
 *     ~/Library/Application\ Support/Photos/vector-app.txt
 *
 * Absent, the bridge keeps its own default. An unreadable file is not worth an
 * error: the button still works, it just opens what it always did.
 */
const vectorApp = () => {
  try {
    const chosen = readFileSync(
      path.join(app.getPath("userData"), "vector-app.txt"),
      "utf8"
    ).trim();
    return chosen || null;
  } catch {
    return null;
  }
};

// The bridge is the same script the dev stack runs. Electron's binary doubles
// as Node when ELECTRON_RUN_AS_NODE is set, so no separate Node install is
// needed on the machine that runs the packaged app.
const startBridge = () => {
  const script = path.join(here, "..", "scripts", "affinity-bridge.mjs");
  const chosen = vectorApp();
  const child = spawn(process.execPath, [script], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      // Only when chosen, so an absent file leaves the bridge's own default
      // alone rather than overriding it with an empty string.
      ...(chosen ? { VECTOR_APP: chosen } : {}),
    },
    stdio: "inherit",
  });
  child.on("exit", (code, signal) => {
    if (!signal) {
      console.log(`[vector-bridge] exited (code ${code})`);
    }
  });
  return child;
};

const isInsideSite = (url) => {
  try {
    const host = new URL(url).hostname;
    const siteHost = new URL(origin).hostname;
    if (host === siteHost || host === `www.${siteHost}`) {
      return true;
    }
    /*
     * Pointed at a deployment by hand, the window is a review tool, and it
     * has to be allowed to go wherever signing in takes it.
     *
     * A preview sits behind Vercel Authentication. Signing in is a redirect
     * through vercel.com — and through GitHub or Google behind that — which
     * has to complete *in this window* for the session cookie to land here.
     * Bounced to the system browser instead, the sign-in succeeds over there
     * and this window stays on the login wall forever. So with an override
     * in force, nothing is sent outside. Production, with no override, keeps
     * sending off-site links to the browser exactly as before.
     */
    return Boolean(originOverride);
  } catch {
    return false;
  }
};

/**
 * Google sign-in, on request from the page (see preload.cjs).
 *
 * Only the site itself may ask: any other page that ended up in this window
 * would otherwise be able to trigger a consent screen for our Google client.
 */
const registerGoogleAuth = () => {
  ipcMain.handle("google:token", async (event, scope) => {
    if (!isInsideSite(event.senderFrame?.url ?? "")) {
      throw new Error("Google sign-in is only available to the site.");
    }
    if (typeof scope !== "string" || !scope.trim()) {
      throw new Error("A scope is required.");
    }
    const token = await requestGoogleToken(scope.trim());
    // The browser took focus for the consent screen; take it back.
    BrowserWindow.fromWebContents(event.sender)?.focus();
    return token;
  });
  ipcMain.handle("google:forget", () => forgetGoogleToken());
  // Signing in to the site itself, in the browser (siteSignIn.mjs).
  ipcMain.handle("site:signin", async (event) => {
    if (!isInsideSite(event.senderFrame?.url ?? "")) {
      throw new Error("Sign-in is only available to the site.");
    }
    const token = await signInThroughBrowser(origin);
    BrowserWindow.fromWebContents(event.sender)?.focus();
    return token;
  });
};

/** Clicked notifications are held until garbage collection would drop them. */
const shown = new Set();

const text = (value, max) =>
  typeof value === "string" ? value.slice(0, max) : "";

/**
 * Native notifications and the dock badge, for the admin's bell.
 *
 * Web Push never arrives inside Electron — there is no push service behind
 * it — so the page polls for activity as it always has and hands anything new
 * to the OS here. A click brings the window forward and tells the page which
 * admin route to open; only same-site paths are passed back.
 */
const registerNotifications = () => {
  ipcMain.handle("notify:show", (event, notice) => {
    if (!isInsideSite(event.senderFrame?.url ?? "")) {
      throw new Error("Notifications are only available to the site.");
    }
    if (!Notification.isSupported()) {
      return;
    }
    const title = text(notice?.title, 200);
    if (!title) {
      return;
    }
    const url = text(notice?.url, 500);
    const note = new Notification({ body: text(notice?.body, 500), title });
    shown.add(note);
    note.on("click", () => {
      shown.delete(note);
      const win = BrowserWindow.fromWebContents(event.sender);
      if (!win) {
        return;
      }
      if (win.isMinimized()) {
        win.restore();
      }
      win.show();
      win.focus();
      if (url.startsWith("/") && !url.startsWith("//")) {
        event.sender.send("notify:open", url);
      }
    });
    note.on("close", () => shown.delete(note));
    note.show();
  });
  ipcMain.handle("notify:badge", (event, count) => {
    if (!isInsideSite(event.senderFrame?.url ?? "")) {
      return;
    }
    const n = Number.isInteger(count) && count > 0 ? Math.min(count, 999) : 0;
    app.setBadgeCount(n);
  });
};

/**
 * A double-click on the top edge, doing what a title bar's would.
 *
 * The window has no title bar — `hiddenInset` keeps the traffic lights and
 * gives the page the full height — so nothing up there answered a
 * double-click, and the only way to fill the screen was the green button.
 * The page reports the double-click (see preload.cjs); this does whatever
 * System Settings says a title-bar double-click should: zoom, minimise, or
 * nothing.
 */
const registerTitleBar = () => {
  ipcMain.on("window:title-double-click", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) {
      return;
    }
    const action =
      process.platform === "darwin"
        ? systemPreferences.getUserDefault("AppleActionOnDoubleClick", "string")
        : "Maximize";
    if (action === "None") {
      return;
    }
    if (action === "Minimize") {
      win.minimize();
      return;
    }
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
  });
};

/**
 * A strip along the top edge that moves the window, as a title bar would.
 *
 * `hiddenInset` removes the title bar, and nothing on the page was marked as
 * draggable, so the window could not be moved at all. A fixed band is drawn
 * over the top of every page and marked as a drag region; anything clickable
 * inside it is marked no-drag, so the board's rail and buttons up there still
 * take clicks. A double-click on the band zooms the window natively.
 *
 * Injected here rather than shipped in the site's CSS: the property means
 * nothing in a browser, and the band would only steal clicks there.
 */
const TITLE_BAND_CSS = `
  html::after {
    content: "";
    position: fixed;
    inset: 0 0 auto 0;
    height: 28px;
    z-index: 2147483647;
    /* The drag region is read from layout, not hit-testing, so the band can
       let clicks through to the no-drag controls beneath it. */
    pointer-events: none;
    -webkit-app-region: drag;
  }
  a, button, input, textarea, select, label, summary,
  [role="button"], [role="menuitem"], [role="tab"], [contenteditable] {
    -webkit-app-region: no-drag;
  }
`;

const createWindow = () => {
  const win = new BrowserWindow({
    backgroundColor: "#000000",
    height: 900,
    minHeight: 600,
    minWidth: 900,
    show: false,
    titleBarStyle: "hiddenInset",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(here, "preload.cjs"),
      sandbox: true,
      // The Browser node's live page (liveBrowser.mjs), locked down there.
      webviewTag: true,
    },
    width: 1440,
  });
  guardWebviews(win);
  registerContextMenu(win);

  // Show once painted so there is no white flash before the site arrives.
  win.once("ready-to-show", () => win.show());

  // Escape leaves full screen, as it does in a browser. Electron leaves that
  // to the app, so a window made full screen (by present mode's F, or the
  // green button) had no key out of it. The page doesn't see this Escape, so
  // the deck stays open, as it would in Chrome.
  win.webContents.on("before-input-event", (event, input) => {
    if (
      input.type !== "keyDown" ||
      input.key !== "Escape" ||
      !win.isFullScreen()
    ) {
      return;
    }
    event.preventDefault();
    win.webContents
      .executeJavaScript(
        "document.fullscreenElement ? document.exitFullscreen() : null"
      )
      .catch(() => null);
    win.setFullScreen(false);
  });
  win.webContents.on("did-finish-load", () => {
    win.webContents.insertCSS(TITLE_BAND_CSS);
    console.log(`[electron] loaded ${win.webContents.getURL()}`);
  });
  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    console.error(`[electron] failed to load ${url}: ${code} ${desc}`);
  });

  // Anything off the site opens in the default browser, not in this window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInsideSite(url)) {
      return { action: "allow" };
    }
    shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!isInsideSite(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  /*
   * The other way past Vercel Authentication: a bypass secret on every request.
   *
   * Vercel issues one per project — Settings → Deployment Protection →
   * Protection Bypass for Automation — precisely for tools that cannot do an
   * interactive sign-in. Sent as a header on requests to the deployment it
   * skips the login wall outright, and the set-bypass-cookie flag makes the
   * deployment hand back a cookie so the page's own fetches pass too.
   *
   *   ELECTRON_BYPASS=<secret> ELECTRON_ORIGIN=<preview> pnpm electron:dev
   *
   * Scoped to the origin host: the secret is never attached to a request
   * that leaves the deployment.
   */
  const bypass = (process.env.ELECTRON_BYPASS ?? "").trim();
  if (bypass && originOverride) {
    const siteHost = new URL(origin).hostname;
    win.webContents.session.webRequest.onBeforeSendHeaders(
      (details, callback) => {
        let host = "";
        try {
          host = new URL(details.url).hostname;
        } catch {
          // Not a URL we can read; send it untouched.
        }
        if (host === siteHost) {
          details.requestHeaders["x-vercel-protection-bypass"] = bypass;
          details.requestHeaders["x-vercel-set-bypass-cookie"] = "true";
        }
        callback({ requestHeaders: details.requestHeaders });
      }
    );
    console.log("[electron] protection bypass header enabled");
  }

  win.loadURL(`${origin}${START_PATH}`);
  return win;
};

let bridge;

/** A failed sync is logged, never fatal: the window opens either way. */
const startKitSync = async () => {
  try {
    await registerKitSync(isInsideSite);
  } catch (error) {
    console.warn(`[kit-sync] ${error.message}`);
  }
};

app.whenReady().then(() => {
  // The default menu is built from the process name, so rebuild it after
  // setName — otherwise the first menu still says "Electron".
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: "appMenu" },
      { role: "fileMenu" },
      { role: "editMenu" },
      { role: "viewMenu" },
      { role: "windowMenu" },
    ])
  );
  if (process.platform === "darwin" && !app.isPackaged) {
    app.dock?.setIcon(path.join(here, "icon.png"));
  }
  registerGoogleAuth();
  registerNotifications();
  registerTitleBar();
  registerLiveBrowser(isInsideSite);
  // Brand kits as folders on this Mac, when turned on (kitSync.mjs).
  startKitSync();
  bridge = startBridge();
  createWindow();
  // New releases from GitHub, through update.electronjs.org (updates.mjs).
  startUpdates();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// On demand means gone when the window is gone — on every platform.
app.on("window-all-closed", () => {
  app.quit();
});

app.on("before-quit", () => {
  bridge?.kill("SIGTERM");
});
