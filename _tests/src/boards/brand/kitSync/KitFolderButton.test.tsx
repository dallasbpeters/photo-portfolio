import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { KitFolderButton } from "../../../../../src/boards/brand/kitSync/KitFolderButton";

/** The "Show in Finder" hint for a kit's Logos or Sounds folder. */

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  (window as { photosDesktop?: unknown }).photosDesktop = undefined;
});

const desktop = (withParts: boolean) => {
  const reveal = vi.fn(() => Promise.resolve());
  const settings = {
    enabled: true,
    folder: "/Users/me/Brand Kits",
    kits: "all",
  };
  (window as { photosDesktop?: unknown }).photosDesktop = {
    kitSync: {
      onSettings: () => () => undefined,
      reveal,
      settings: () => Promise.resolve(settings),
      ...(withParts ? { parts: {} } : {}),
    },
  };
  return reveal;
};

const mount = async (part: KitSyncPart) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(<KitFolderButton kitId="k1" kitName="Acme" part={part} />);
    await Promise.resolve();
  });
  return host;
};

it("hides Sounds on a desktop build that doesn't sync them", async () => {
  desktop(false);
  expect((await mount("Sounds")).textContent).toBe("");
});

it("still shows Logos on that build", async () => {
  desktop(false);
  expect((await mount("Logos")).textContent).toContain("/Acme/Logos");
});

it("shows and opens the Sounds folder on a build that syncs them", async () => {
  const reveal = desktop(true);
  const el = await mount("Sounds");
  expect(el.textContent).toContain("/Acme/Sounds");
  act(() => el.querySelector("button")?.click());
  expect(reveal).toHaveBeenCalledWith("Acme", "Sounds");
});
