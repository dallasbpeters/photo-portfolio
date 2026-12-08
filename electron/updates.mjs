/**
 * Updates, through update.electronjs.org: the app asks it, every hour, for
 * a newer release of Dallas-Peters-Design-Co/photo-portfolio on GitHub than
 * the one it is; Squirrel downloads it in the background, and the app offers
 * to restart into it. No server of our own and nothing to configure.
 *
 * Only in the packaged, signed app on macOS: `pnpm electron:dev` runs from
 * the repo, which is always the newest.
 *
 * A release is made with `pnpm electron:release` (scripts/release-desktop.mjs):
 * a version tag (v1.2.3) with the app's zip, which is what Squirrel reads,
 * and its dmg, for a first install.
 */
import { app, autoUpdater, dialog } from "electron";

const REPO = "Dallas-Peters-Design-Co/photo-portfolio";
const EVERY_MS = 60 * 60 * 1000;
/** After the window is up, so the first check never slows the start. */
const FIRST_CHECK_MS = 30 * 1000;

export const startUpdates = () => {
  if (!app.isPackaged || process.platform !== "darwin") {
    return;
  }
  const feed = `https://update.electronjs.org/${REPO}/${process.platform}-${process.arch}/${app.getVersion()}`;
  try {
    autoUpdater.setFeedURL({ url: feed });
  } catch (error) {
    console.warn(`[updates] off: ${error.message}`);
    return;
  }
  autoUpdater.on("error", (error) => {
    // Offline, GitHub away, or no release yet: try again next hour.
    console.warn(`[updates] ${error.message}`);
  });
  autoUpdater.on("update-downloaded", async (_event, _notes, name) => {
    const { response } = await dialog.showMessageBox({
      buttons: ["Restart now", "Later"],
      cancelId: 1,
      defaultId: 0,
      detail: `${name || "A new version"} is ready. Restart to use it; it installs either way the next time the app quits.`,
      message: "An update is ready",
      type: "info",
    });
    if (response === 0) {
      autoUpdater.quitAndInstall();
    }
  });
  const check = () => {
    try {
      autoUpdater.checkForUpdates();
    } catch (error) {
      console.warn(`[updates] ${error.message}`);
    }
  };
  setTimeout(check, FIRST_CHECK_MS);
  setInterval(check, EVERY_MS);
};
