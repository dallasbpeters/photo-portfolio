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

/**
 * A kit's synced folders: logos, sound tracks, canvas deliverables, and the
 * pictures in its library collection.
 */
type KitSyncPart = "Logos" | "Sounds" | "Deliverables" | "Pictures";

/** One folder of a kit, any part (missing before Sounds synced). */
interface KitSyncParts {
  list: (
    kit: string,
    part: KitSyncPart
  ) => Promise<{ files: KitSyncFile[]; manifest: unknown }>;
  read: (kit: string, part: KitSyncPart, name: string) => Promise<string>;
  /** Moves a file to the Trash. Missing from builds before 1.1.2. */
  remove?: (kit: string, part: KitSyncPart, name: string) => Promise<void>;
  saveManifest: (
    kit: string,
    part: KitSyncPart,
    manifest: unknown
  ) => Promise<void>;
  write: (
    kit: string,
    part: KitSyncPart,
    name: string,
    base64: string
  ) => Promise<string>;
}

/** Brand kits as folders on the Mac (electron/kitSync.mjs). */
interface KitSyncBridge {
  /** The settings calls (chooseFolder, onSettings, set, settings) are
   * missing from the first build that synced. */
  chooseFolder?: () => Promise<KitSyncSettings>;
  list: (kit: string) => Promise<{ files: KitSyncFile[]; manifest: unknown }>;
  onChange: (
    handler: (change: { kit: string; name: string; part?: KitSyncPart }) => void
  ) => () => void;
  onSettings?: (handler: (settings: KitSyncSettings) => void) => () => void;
  /** Any folder of a kit; missing from builds before Sounds synced. */
  parts?: KitSyncParts;
  /** The file's bytes, as base64. */
  read: (kit: string, name: string) => Promise<string>;
  /** Opens a kit's folder (Logos unless named), or the sync folder. */
  reveal: (kit?: string, part?: KitSyncPart) => Promise<void>;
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
