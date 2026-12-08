/**
 * What the desktop shell exposes to the page — see electron/preload.cjs.
 *
 * Present only when the site runs inside the Photos desktop app. Everywhere
 * else `window.photosDesktop` is undefined and the page behaves as a website.
 */
/** A full-page screenshot from the desktop app's embedded browser. */
interface DesktopCapture {
  /** Base64 JPEG. */
  data: string;
  height: number;
  title: string;
  url: string;
  width: number;
}

/** A file in a kit's Logos folder: its name, its sha256, its size. */
interface KitSyncFile {
  name: string;
  sha: string;
  size: number;
}

/** Each person's kit sync choices, on their own Mac. */
interface KitSyncSettings {
  enabled: boolean;
  /** The folder kits sync to; chosen in Finder. */
  folder: string;
  /** "all", or the ids of the kits to sync. */
  kits: "all" | string[];
}

/** Brand kits as folders on the Mac (electron/kitSync.mjs). */
interface KitSyncBridge {
  /** The settings calls (chooseFolder, onSettings, set, settings) are
   * missing from the first build that synced. */
  chooseFolder?: () => Promise<KitSyncSettings>;
  list: (kit: string) => Promise<{ files: KitSyncFile[]; manifest: unknown }>;
  onChange: (
    handler: (change: { kit: string; name: string }) => void
  ) => () => void;
  onSettings?: (handler: (settings: KitSyncSettings) => void) => () => void;
  /** The file's bytes, as base64. */
  read: (kit: string, name: string) => Promise<string>;
  /** Opens the kit's Logos folder, or the sync folder, in Finder. */
  reveal: (kit?: string) => Promise<void>;
  root: () => Promise<string>;
  saveManifest: (kit: string, manifest: unknown) => Promise<void>;
  set?: (change: {
    enabled?: boolean;
    kits?: "all" | string[];
  }) => Promise<KitSyncSettings>;
  settings?: () => Promise<KitSyncSettings>;
  /** Writes the file from base64; resolves to its sha256. */
  write: (kit: string, name: string, base64: string) => Promise<string>;
}

interface PhotosDesktop {
  /**
   * Screenshots one of the page's own <webview>s by its web contents id.
   * Present from the build that added the live Browser node; its presence
   * is how the node knows it can browse live.
   */
  captureWebview?: (id: number) => Promise<DesktopCapture>;
  /** Drops the stored Google tokens so the next request asks for consent. */
  forgetGoogleToken: () => Promise<void>;
  /** Brand kits as folders on the Mac. Missing from older builds. */
  kitSync?: KitSyncBridge;
  /**
   * A native notification; clicking it focuses the window and calls the
   * `onNotificationClick` handler with `url`. Missing from older builds.
   */
  notify?: (notice: {
    body?: string;
    title: string;
    url?: string;
  }) => Promise<void>;
  /** Subscribes to notification clicks; returns the unsubscribe. */
  onNotificationClick?: (handler: (url: string) => void) => () => void;
  /**
   * An access token for `scope`, obtained through the system browser rather
   * than a popup, because Google refuses to sign in inside an embedded window.
   */
  requestGoogleToken: (
    scope: string
  ) => Promise<{ access_token: string; expires_in: number }>;
  /** The unread count on the dock icon; 0 clears it. */
  setBadgeCount?: (count: number) => Promise<void>;
  /**
   * Signs in to the site with Google in the system browser and resolves to
   * the site's session token. Missing from older builds.
   */
  signInThroughBrowser?: () => Promise<string>;
}

interface Window {
  photosDesktop?: PhotosDesktop;
}
