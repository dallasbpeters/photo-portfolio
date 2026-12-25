import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { KitSyncSettingsPanel } from "../../../../boards/brand/kitSync/KitSyncSettingsPanel";
import { syncsKit } from "../../../../boards/brand/kitSync/useKitSyncSettings";
import type { BrandKit } from "../../../../services/brandKitService";

/**
 * Kit sync is each person's choice: off until they turn it on, then their
 * kits and their folder. The folder's path is never shown. The desktop app is a fake that keeps the settings.
 */

const KITS = [
  { id: "a", name: "Acme" },
  { id: "b", name: "Beta" },
] as unknown as BrandKit[];

const fakeApp = () => {
  let settings: KitSyncSettings = {
    enabled: false,
    folder: "/Users/me/Brand Kits",
    kits: "all",
  };
  const listeners = new Set<(s: KitSyncSettings) => void>();
  const changes: unknown[] = [];
  const picked: string[] = [];
  const sync = {
    chooseFolder: () => {
      picked.push("folder");
      settings = { ...settings, folder: "/Users/me/Dropbox/Kits" };
      for (const l of listeners) {
        l(settings);
      }
      return Promise.resolve(settings);
    },
    onSettings: (l: (s: KitSyncSettings) => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    reveal: () => Promise.resolve(),
    set: (change: Partial<KitSyncSettings>) => {
      changes.push(change);
      settings = { ...settings, ...change };
      for (const l of listeners) {
        l(settings);
      }
      return Promise.resolve(settings);
    },
    settings: () => Promise.resolve(settings),
  };
  window.photosDesktop = { kitSync: sync } as unknown as PhotosDesktop;
  return { changes, picked };
};

afterEach(() => {
  window.photosDesktop = undefined;
  document.body.replaceChildren();
});

/** Opens the panel's accordion, closed by default. */
const open = async (host: HTMLElement) => {
  await vi.waitFor(() => expect(host.textContent).toContain("Sync brand kits"));
  const header = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Sync brand kits")
  ) as Element;
  await userEvent.click(header);
  await vi.waitFor(() => expect(host.querySelector("input")).not.toBeNull());
};

const mount = () => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<KitSyncSettingsPanel kits={KITS} />));
  return host;
};

it("shows nothing outside the desktop app", () => {
  const host = mount();
  expect(host.textContent).toBe("");
});

it("is off until turned on, then shows the kits but not the path", async () => {
  fakeApp();
  const host = mount();
  await open(host);
  expect(host.textContent).toContain("Sync to this Mac");
  expect(host.textContent).not.toContain("All kits");
  await userEvent.click(host.querySelector("input[type=checkbox]") as Element);
  await vi.waitFor(() => expect(host.textContent).toContain("All kits"));
  expect(host.textContent).toContain("Show in Finder");
  expect(host.textContent).not.toContain("/Users/me");
});

it("changes the folder through Finder, and picks kits one by one", async () => {
  const { changes, picked } = fakeApp();
  const host = mount();
  await open(host);
  await userEvent.click(host.querySelector("input[type=checkbox]") as Element);
  await vi.waitFor(() => expect(host.textContent).toContain("Change folder"));
  const button = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes("Change folder")
  ) as Element;
  await userEvent.click(button);
  await vi.waitFor(() => expect(picked).toEqual(["folder"]));
  expect(host.textContent).not.toContain("/Users/me");
  // Untick "All kits": every kit listed, each ticked; untick Beta.
  const boxes = () => [...host.querySelectorAll("input[type=checkbox]")];
  await userEvent.click(boxes()[1] as Element);
  await vi.waitFor(() => expect(host.textContent).toContain("Beta"));
  await userEvent.click(boxes()[3] as Element);
  expect(changes.at(-1)).toEqual({ kits: ["a"] });
});

it("syncs every kit, or only the chosen ones", () => {
  const base = { enabled: true, folder: "/x" };
  expect(syncsKit({ ...base, kits: "all" }, "b")).toBe(true);
  expect(syncsKit({ ...base, kits: ["a"] }, "b")).toBe(false);
});
