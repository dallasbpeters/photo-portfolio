"use strict";
/**
 * The one door between the site and the desktop shell.
 *
 * Runs in the page's process with the sandbox on, so it can reach only what
 * `contextBridge` exposes here. The page checks for `window.photosDesktop` to
 * know it is inside the app and to route Google sign-in through the system
 * browser instead of a popup Google would refuse.
 *
 * CommonJS on purpose: a sandboxed preload cannot be an ES module.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("photosDesktop", {
  /**
   * A full-page screenshot of one of the page's own <webview>s (the Browser
   * node's live page), by its web contents id: `{ data, width, height, title,
   * url }`, the picture as base64 JPEG. See liveBrowser.mjs.
   */
  captureWebview: (id) => ipcRenderer.invoke("browser:capture", id),
  /** Drops the stored Google tokens so the next request asks for consent. */
  forgetGoogleToken: () => ipcRenderer.invoke("google:forget"),
  /**
   * Brand kits as folders in ~/Brand Kits (kitSync.mjs): list, read and
   * write a kit's logo files, keep its sync record, show it in Finder, and
   * hear when a file changes there.
   */
  kitSync: {
    /** Opens Finder's folder picker; resolves to the settings after. */
    chooseFolder: () => ipcRenderer.invoke("kitsync:choose-folder"),
    list: (kit) => ipcRenderer.invoke("kitsync:list", kit),
    onChange: (handler) => {
      const listener = (_event, change) => handler(change);
      ipcRenderer.on("kitsync:changed", listener);
      return () => ipcRenderer.removeListener("kitsync:changed", listener);
    },
    /** Runs `handler(settings)` when the settings change. */
    onSettings: (handler) => {
      const listener = (_event, next) => handler(next);
      ipcRenderer.on("kitsync:settings", listener);
      return () => ipcRenderer.removeListener("kitsync:settings", listener);
    },
    /** Any folder of a kit: "Logos", "Sounds", "Deliverables" or "Pictures". */
    parts: {
      list: (kit, part) => ipcRenderer.invoke("kitsync:part-list", kit, part),
      read: (kit, part, name) =>
        ipcRenderer.invoke("kitsync:part-read", kit, part, name),
      /** Moves a file the sync wrote to the Trash. */
      remove: (kit, part, name) =>
        ipcRenderer.invoke("kitsync:part-remove", kit, part, name),
      saveManifest: (kit, part, manifest) =>
        ipcRenderer.invoke("kitsync:part-manifest", kit, part, manifest),
      write: (kit, part, name, base64) =>
        ipcRenderer.invoke("kitsync:part-write", kit, part, name, base64),
    },
    read: (kit, name) => ipcRenderer.invoke("kitsync:read", kit, name),
    reveal: (kit, part) => ipcRenderer.invoke("kitsync:reveal", kit, part),
    root: () => ipcRenderer.invoke("kitsync:root"),
    saveManifest: (kit, manifest) =>
      ipcRenderer.invoke("kitsync:manifest", kit, manifest),
    /** Turns sync on or off, or picks the kits ("all" or ids). */
    set: (change) => ipcRenderer.invoke("kitsync:set", change),
    settings: () => ipcRenderer.invoke("kitsync:settings"),
    write: (kit, name, base64) =>
      ipcRenderer.invoke("kitsync:write", kit, name, base64),
  },
  /**
   * A native notification. Web Push has no push service inside Electron, so
   * the admin's bell shows new activity through this instead.
   */
  notify: (notice) => ipcRenderer.invoke("notify:show", notice),
  /** Runs `handler(url)` when a notification is clicked. */
  onNotificationClick: (handler) => {
    const listener = (_event, url) => handler(url);
    ipcRenderer.on("notify:open", listener);
    return () => ipcRenderer.removeListener("notify:open", listener);
  },
  /**
   * An access token for `scope`, obtained through the system browser.
   * Resolves to `{ access_token, expires_in }` like Google Identity Services.
   */
  requestGoogleToken: (scope) => ipcRenderer.invoke("google:token", scope),
  /** The unread count on the dock icon; 0 clears it. */
  setBadgeCount: (count) => ipcRenderer.invoke("notify:badge", count),
  /**
   * Signs in to the site with Google in the system browser, and resolves to
   * the site's session token. See siteSignIn.mjs.
   */
  signInThroughBrowser: () => ipcRenderer.invoke("site:signin"),
});

/**
 * A double-click along the top edge, reported as a title-bar double-click.
 *
 * The window has no title bar (`hiddenInset`), so the top of the page is where
 * one would be. A drag strip there would make it a title bar, but a drag strip
 * swallows every click under it — the board's rail and panels sit at the very
 * top — so this listens instead: a double-click in the top band, on nothing
 * that is itself clickable, is passed to the main process, which zooms or
 * minimises as System Settings says. Nothing is drawn.
 */
const TITLE_BAND_PX = 28;
const INTERACTIVE =
  'a, button, input, textarea, select, label, summary, [role="button"], [role="menuitem"], [role="tab"], [contenteditable=""], [contenteditable="true"]';

window.addEventListener(
  "dblclick",
  (event) => {
    if (event.clientY > TITLE_BAND_PX || event.button !== 0) {
      return;
    }
    const { target } = event;
    if (target instanceof Element && target.closest(INTERACTIVE)) {
      return;
    }
    ipcRenderer.send("window:title-double-click");
  },
  true
);
