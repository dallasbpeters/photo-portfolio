/**
 * Brand kits as folders on this Mac, like Air's desktop sync.
 *
 *   <folder>/<kit name>/Logos/<logo name>.svg
 *   <folder>/<kit name>/Sounds/<track name>.mp3
 *   <folder>/<kit name>/Pictures/<picture title>.jpg  (its library collection)
 *
 * The folder (~/Brand Kits unless chosen), whether it syncs at all, and
 * which kits, are each person's settings (kitSettings below).
 *
 * This is the main-process half, and it is deliberately dumb, as the vector
 * bridge is: it lists, reads and writes files inside ~/Brand Kits, and says
 * when one changes. Deciding what to download, what to upload and what to add
 * is the site's job (boards/brand/kitSync), because the site holds the
 * session and the kit; nothing here talks to the server.
 *
 * Every name the page hands in is cleaned to a plain file name, and every
 * path is checked to stay inside ~/Brand Kits, so the page can't read or
 * write anywhere else on the disk.
 */
import { createHash } from "node:crypto";
import { readFileSync, watch } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { cleanNames, safeName } from "./kitNames.mjs";

const LOGOS = "Logos";
const SOUNDS = "Sounds";
const DELIVERABLES = "Deliverables";
const PICTURES = "Pictures";
/** Each synced folder, its sync record, and the biggest file it takes. */
const PARTS = {
  [LOGOS]: { manifest: ".kit-sync.json", maxBytes: 20 * 1024 * 1024 },
  // A WAV runs to tens of megabytes.
  [SOUNDS]: { manifest: ".kit-sync-sounds.json", maxBytes: 120 * 1024 * 1024 },
  [DELIVERABLES]: {
    manifest: ".kit-sync-deliverables.json",
    maxBytes: 120 * 1024 * 1024,
  },
  // The kit's library collection: full-size photographs.
  [PICTURES]: {
    manifest: ".kit-sync-pictures.json",
    maxBytes: 120 * 1024 * 1024,
  },
};
/** A part the page names, or an error: never a path of its own. */
const partOf = (part) => {
  if (!Object.hasOwn(PARTS, part)) {
    throw new Error("That isn't a folder kit sync keeps.");
  }
  return part;
};
/** Saves land as a burst of events; one report per file once it settles. */
const SETTLE_MS = 700;

/**
 * Each person's own choices, on their own Mac: whether to sync at all (off
 * until they turn it on), which folder, and which kits ("all", or a list of
 * kit ids). The folder is only ever set from the Finder dialog below, never
 * from a path the page hands in.
 */
const SETTINGS_FILE = () => path.join(app.getPath("userData"), "kit-sync.json");
const DEFAULTS = () => ({
  enabled: false,
  folder: path.join(app.getPath("home"), "Brand Kits"),
  kits: "all",
});

let settings = null;

export const kitSettings = () => {
  if (!settings) {
    try {
      settings = {
        ...DEFAULTS(),
        ...JSON.parse(readFileSync(SETTINGS_FILE(), "utf8")),
      };
    } catch {
      settings = DEFAULTS();
    }
  }
  return settings;
};

const saveSettings = async (next) => {
  settings = next;
  await mkdir(app.getPath("userData"), { recursive: true });
  await writeFile(SETTINGS_FILE(), JSON.stringify(next, null, 2));
};

/** Which kits: "all", or the ids given, as strings. */
const kitsOf = (kits) =>
  Array.isArray(kits)
    ? kits.filter((id) => typeof id === "string").slice(0, 200)
    : "all";

export const kitRoot = () => kitSettings().folder;

/** A path under the root, or an error if it would leave it. */
const under = (...parts) => {
  const root = kitRoot();
  const full = path.resolve(root, ...parts);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("That path is outside the sync folder.");
  }
  return full;
};

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const dirOf = (kit, part = LOGOS) => under(safeName(kit), partOf(part));

const list = async (kit, part = LOGOS) => {
  const dir = dirOf(kit, part);
  const { manifest: manifestFile, maxBytes } = PARTS[part];
  await mkdir(dir, { recursive: true });
  const names = await cleanNames(
    dir,
    (await readdir(dir)).filter((n) => !n.startsWith("."))
  );
  const entries = await Promise.all(
    names.map(async (name) => {
      const full = path.join(dir, name);
      const info = await stat(full);
      if (!info.isFile() || info.size > maxBytes) {
        return null;
      }
      return { name, sha: sha(await readFile(full)), size: info.size };
    })
  );
  const files = entries.filter(Boolean);
  let manifest = null;
  try {
    manifest = JSON.parse(
      await readFile(under(safeName(kit), manifestFile), "utf8")
    );
  } catch {
    manifest = null;
  }
  return { files, manifest };
};

/**
 * A file in the folder by the name the listing gave: that name as it is
 * when it is a plain file name, else the clean one.
 */
const fileIn = (dir, name) => {
  const plain = path.basename(String(name ?? ""));
  return plain && plain === name && !plain.startsWith(".")
    ? path.join(dir, plain)
    : path.join(dir, safeName(name));
};

const read = async (kit, name, part = LOGOS) =>
  (await readFile(fileIn(dirOf(kit, part), name))).toString("base64");

const write = async (kit, name, base64, part = LOGOS) => {
  const bytes = Buffer.from(String(base64), "base64");
  if (bytes.length > PARTS[partOf(part)].maxBytes) {
    throw new Error("That file is too big to sync.");
  }
  const dir = dirOf(kit, part);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, safeName(name)), bytes);
  return sha(bytes);
};

/**
 * Moves a file the sync wrote to the Trash, so a design deleted on the site
 * leaves the folder too, and can still be got back from the Trash.
 */
const remove = async (kit, name, part = LOGOS) => {
  const full = fileIn(dirOf(kit, part), name);
  try {
    await stat(full);
  } catch {
    return;
  }
  await shell.trashItem(full);
};

const saveManifest = async (kit, manifest, part = LOGOS) => {
  await mkdir(under(safeName(kit)), { recursive: true });
  await writeFile(
    under(safeName(kit), PARTS[partOf(part)].manifest),
    JSON.stringify(manifest, null, 2)
  );
};

/** Tells the site's windows that a file in a kit's synced folder changed. */
let watcher = null;

const watchRoot = (isInsideSite) => {
  watcher?.close();
  watcher = null;
  if (!kitSettings().enabled) {
    return;
  }
  const timers = new Map();
  const tell = (kit, name, part) => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (isInsideSite(win.webContents.getURL())) {
        win.webContents.send("kitsync:changed", { kit, name, part });
      }
    }
  };
  try {
    watcher = watch(kitRoot(), { recursive: true }, (_type, file) => {
      const [kit, folder, name] = String(file ?? "").split(path.sep);
      if (
        !(kit && Object.hasOwn(PARTS, folder) && name) ||
        name.startsWith(".")
      ) {
        return;
      }
      const key = `${kit}/${folder}/${name}`;
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          tell(kit, name, folder);
        }, SETTLE_MS)
      );
    });
  } catch (error) {
    console.warn(`[kit-sync] not watching: ${error.message}`);
  }
};

/** The `kitsync:*` calls, for the site only. */
/** Tells the site's windows that the settings changed, so sync restarts. */
const announce = (isInsideSite) => {
  for (const win of BrowserWindow.getAllWindows()) {
    if (isInsideSite(win.webContents.getURL())) {
      win.webContents.send("kitsync:settings", kitSettings());
    }
  }
};

/** The `kitsync:*` calls, for the site only. */
export const registerKitSync = (isInsideSite) => {
  const handle = (channel, run) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!isInsideSite(event.senderFrame?.url ?? "")) {
        throw new Error("Kit sync is only available to the site.");
      }
      return run(...args);
    });
  /** As `handle`, for a call that needs the request itself (its window). */
  const handleEvent = (channel, run) =>
    ipcMain.handle(channel, (event) => {
      if (!isInsideSite(event.senderFrame?.url ?? "")) {
        throw new Error("Kit sync is only available to the site.");
      }
      return run(event);
    });
  /** File calls refuse while sync is off. */
  const handleOn = (channel, run) =>
    handle(channel, (...args) => {
      if (!kitSettings().enabled) {
        throw new Error("Kit sync is off.");
      }
      return run(...args);
    });
  handle("kitsync:settings", () => kitSettings());
  handle("kitsync:set", async (change) => {
    const next = { ...kitSettings() };
    if (typeof change?.enabled === "boolean") {
      next.enabled = change.enabled;
    }
    if (change && "kits" in change) {
      next.kits = kitsOf(change.kits);
    }
    if (next.enabled) {
      await mkdir(next.folder, { recursive: true });
    }
    await saveSettings(next);
    watchRoot(isInsideSite);
    announce(isInsideSite);
    return next;
  });
  // `handle` passes only the page's arguments, so the picker never had the
  // request, and with it the window to open Finder over: it threw at once.
  handleEvent("kitsync:choose-folder", async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const picked = await dialog.showOpenDialog(win, {
      buttonLabel: "Sync here",
      defaultPath: kitSettings().folder,
      message: "Choose the folder your brand kits sync to.",
      properties: ["openDirectory", "createDirectory"],
    });
    if (picked.canceled || !picked.filePaths[0]) {
      return kitSettings();
    }
    await saveSettings({ ...kitSettings(), folder: picked.filePaths[0] });
    watchRoot(isInsideSite);
    announce(isInsideSite);
    return kitSettings();
  });
  handle("kitsync:root", () => kitRoot());
  handleOn("kitsync:list", (kit) => list(kit));
  handleOn("kitsync:read", (kit, name) => read(kit, name));
  handleOn("kitsync:write", (kit, name, base64) => write(kit, name, base64));
  handleOn("kitsync:manifest", (kit, manifest) => saveManifest(kit, manifest));
  // Any folder of a kit (Logos, Sounds): the page names the part.
  handleOn("kitsync:part-list", (kit, part) => list(kit, part));
  handleOn("kitsync:part-read", (kit, part, name) => read(kit, name, part));
  handleOn("kitsync:part-remove", (kit, part, name) =>
    remove(kit, name, partOf(part))
  );
  handleOn("kitsync:part-write", (kit, part, name, base64) =>
    write(kit, name, base64, part)
  );
  handleOn("kitsync:part-manifest", (kit, part, manifest) =>
    saveManifest(kit, manifest, part)
  );
  handle("kitsync:reveal", async (kit, part) => {
    const dir = kit ? dirOf(kit, part ?? LOGOS) : kitRoot();
    await mkdir(dir, { recursive: true });
    await shell.openPath(dir);
  });
  watchRoot(isInsideSite);
};
