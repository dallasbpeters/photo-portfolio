/**
 * Brand kits as folders on this Mac, like Air's desktop sync.
 *
 *   ~/Brand Kits/<kit name>/Logos/<logo name>.svg
 *
 * This is the main-process half, and it is deliberately dumb, as the vector
 * bridge is: it lists, reads and writes files inside ~/Brand Kits, and says
 * when one changes. Deciding what to download, what to upload and what to add
 * is the site's job (src/boards/brand/kitSync), because the site holds the
 * session and the kit; nothing here talks to the server.
 *
 * Every name the page hands in is cleaned to a plain file name, and every
 * path is checked to stay inside ~/Brand Kits, so the page can't read or
 * write anywhere else on the disk.
 */
import { createHash } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, BrowserWindow, ipcMain, shell } from "electron";

const LOGOS = "Logos";
const MANIFEST = ".kit-sync.json";
/** Bigger than any logo; a file past this is left alone. */
const MAX_BYTES = 20 * 1024 * 1024;
/** Saves land as a burst of events; one report per file once it settles. */
const SETTLE_MS = 700;
const UNSAFE = /[^\p{L}\p{N} ._()&'+,-]+/gu;
const SPACES = /\s+/g;
const LEADING_DOTS = /^\.+/;

export const kitRoot = () => path.join(app.getPath("home"), "Brand Kits");

/** A name as a plain file or folder name: no slashes, no leading dots. */
export const safeName = (name) =>
  String(name ?? "")
    .replace(UNSAFE, " ")
    .replace(SPACES, " ")
    .trim()
    .replace(LEADING_DOTS, "")
    .slice(0, 120) || "Untitled";

/** A path under the root, or an error if it would leave it. */
const under = (...parts) => {
  const root = kitRoot();
  const full = path.resolve(root, ...parts);
  if (!full.startsWith(root + path.sep)) {
    throw new Error("That path is outside ~/Brand Kits.");
  }
  return full;
};

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const logosDir = (kit) => under(safeName(kit), LOGOS);

const list = async (kit) => {
  const dir = logosDir(kit);
  await mkdir(dir, { recursive: true });
  const names = (await readdir(dir)).filter((n) => !n.startsWith("."));
  const entries = await Promise.all(
    names.map(async (name) => {
      const full = path.join(dir, name);
      const info = await stat(full);
      if (!info.isFile() || info.size > MAX_BYTES) {
        return null;
      }
      return { name, sha: sha(await readFile(full)), size: info.size };
    })
  );
  const files = entries.filter(Boolean);
  let manifest = null;
  try {
    manifest = JSON.parse(
      await readFile(under(safeName(kit), MANIFEST), "utf8")
    );
  } catch {
    manifest = null;
  }
  return { files, manifest };
};

const read = async (kit, name) =>
  (await readFile(path.join(logosDir(kit), safeName(name)))).toString("base64");

const write = async (kit, name, base64) => {
  const bytes = Buffer.from(String(base64), "base64");
  if (bytes.length > MAX_BYTES) {
    throw new Error("That file is too big to sync.");
  }
  const dir = logosDir(kit);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, safeName(name)), bytes);
  return sha(bytes);
};

const saveManifest = async (kit, manifest) => {
  await mkdir(under(safeName(kit)), { recursive: true });
  await writeFile(
    under(safeName(kit), MANIFEST),
    JSON.stringify(manifest, null, 2)
  );
};

/** Tells the site's windows that a file in a kit's Logos folder changed. */
const watchRoot = (isInsideSite) => {
  const timers = new Map();
  const tell = (kit, name) => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (isInsideSite(win.webContents.getURL())) {
        win.webContents.send("kitsync:changed", { kit, name });
      }
    }
  };
  try {
    watch(kitRoot(), { recursive: true }, (_type, file) => {
      const [kit, folder, name] = String(file ?? "").split(path.sep);
      if (!(kit && folder === LOGOS && name) || name.startsWith(".")) {
        return;
      }
      const key = `${kit}/${name}`;
      clearTimeout(timers.get(key));
      timers.set(
        key,
        setTimeout(() => {
          timers.delete(key);
          tell(kit, name);
        }, SETTLE_MS)
      );
    });
  } catch (error) {
    console.warn(`[kit-sync] not watching: ${error.message}`);
  }
};

/** The `kitsync:*` calls, for the site only. */
export const registerKitSync = async (isInsideSite) => {
  await mkdir(kitRoot(), { recursive: true });
  const handle = (channel, run) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!isInsideSite(event.senderFrame?.url ?? "")) {
        throw new Error("Kit sync is only available to the site.");
      }
      return run(...args);
    });
  handle("kitsync:root", () => kitRoot());
  handle("kitsync:list", (kit) => list(kit));
  handle("kitsync:read", (kit, name) => read(kit, name));
  handle("kitsync:write", (kit, name, base64) => write(kit, name, base64));
  handle("kitsync:manifest", (kit, manifest) => saveManifest(kit, manifest));
  handle("kitsync:reveal", async (kit) => {
    const dir = kit ? logosDir(kit) : kitRoot();
    await mkdir(dir, { recursive: true });
    await shell.openPath(dir);
  });
  watchRoot(isInsideSite);
};
