import "../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type { SocialPack } from "../../../config/socialPack";
import { SOCIAL_SIZES } from "../../../config/socialSizes";
import { MemoryRouter, Route, Routes } from "../../support/nextRouter";

/**
 * A social pack from the client's side: every size grouped by platform, each
 * as posted or as the file, each downloadable, all of them as one zip.
 */

const picture = (w: number, h: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#041045"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 4}" fill="#f2c14e"/></svg>`
  )}`;

const PACK: SocialPack = {
  brand: {
    handle: "rolemodel",
    initial: "R",
    logoUrl: null,
    name: "RoleModel",
    site: "rolemodelsoftware.com",
  },
  createdAt: "2026-11-27T12:00:00.000Z",
  files: SOCIAL_SIZES.map((s) => ({
    group: s.group,
    h: s.h,
    label: s.label,
    name: `${s.group.toLowerCase()}/${s.id}.png`,
    sizeId: s.id,
    url: picture(s.w, s.h),
    w: s.w,
  })),
  note: "Here is the launch post at every size.",
  title: "RoleModel · launch",
  token: "AbCdEfGhIjKlMnOpQrSt-_",
  zipUrl: "https://abc.public.blob.vercel-storage.com/boards/packs/x.zip",
};

const get = vi.fn((_token: string) => Promise.resolve(PACK));
vi.mock("../../../services/socialPackService", () => ({
  socialPacksApi: { get: (token: string) => get(token) },
}));

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const open = async () => {
  await page.viewport(1280, 900);
  const { default: SocialPackPage } = await import(
    "../../../app/spa-pages/SocialPackPage"
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      <MemoryRouter initialEntries={[`/pack/${PACK.token}`]}>
        <Routes>
          <Route element={<SocialPackPage />} path="/pack/:token" />
        </Routes>
      </MemoryRouter>
    );
    await Promise.resolve();
  });
  await vi.waitFor(() => {
    expect(document.querySelector(".pack-page__title")).not.toBeNull();
  });
};

it("shows every size by platform, with a download for each and for all", async () => {
  await open();
  expect(get).toHaveBeenCalledWith(PACK.token);
  const platforms = [...document.querySelectorAll(".pack-page__platform")].map(
    (h) => h.firstChild?.textContent?.trim()
  );
  expect(platforms).toContain("LinkedIn");
  expect(platforms).toContain("Google Business");
  expect(platforms).toContain("ChatGPT");
  expect(document.querySelectorAll(".pack-card")).toHaveLength(
    SOCIAL_SIZES.length
  );
  expect(document.querySelectorAll(".pack-card__download")).toHaveLength(
    SOCIAL_SIZES.length
  );
  const all = document.querySelector<HTMLAnchorElement>(".pack-page__all");
  expect(all?.href).toBe(`${PACK.zipUrl}?download=1`);
  // As posted: the LinkedIn post sits in LinkedIn's frame.
  expect(document.querySelector(".studio-social-preview")).not.toBeNull();
  const groups = document.querySelectorAll<HTMLElement>(".pack-page__group");
  const shots = [
    ["bar", document.querySelector<HTMLElement>(".pack-page__bar")],
    ["instagram", groups[0]],
    ["linkedin", groups[2]],
    ["google", groups[10]],
  ] as const;
  for (const [name, element] of shots) {
    if (element) {
      // biome-ignore lint/performance/noAwaitInLoops: one shot at a time
      await page.screenshot({ element, path: `.shots/pack-${name}.png` });
    }
  }
});

it("switches to the plain files, and opens one larger to step through", async () => {
  await open();
  act(() =>
    [...document.querySelectorAll<HTMLButtonElement>(".pack-page__view")]
      .find((b) => b.textContent === "Files")
      ?.click()
  );
  expect(document.querySelector(".studio-social-preview")).toBeNull();
  act(() =>
    document.querySelector<HTMLButtonElement>(".pack-card__view")?.click()
  );
  const viewer = document.querySelector("dialog.pack-viewer");
  expect(viewer?.textContent).toContain("1 of");
  act(() =>
    document
      .querySelector<HTMLButtonElement>('[aria-label="Next size"]')
      ?.click()
  );
  expect(viewer?.textContent).toContain("2 of");
  if (viewer instanceof HTMLElement) {
    await page.screenshot({ element: viewer, path: ".shots/pack-viewer.png" });
  }
});
