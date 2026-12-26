import "../../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { KitEditorLayout } from "../../../../components/admin/kitEditor/KitEditorLayout";
import { KitSectionPage } from "../../../../components/admin/kitEditor/KitSectionPage";
import { KIT_SECTION_NAMES } from "../../../../components/admin/kitEditor/kitSectionNames";
import { KIT_SECTIONS } from "../../../../components/admin/kitEditor/kitSections";
import { EMPTY_KIT } from "../../../../config/brandKit";
import {
  type BrandKit,
  brandKitsApi,
} from "../../../../services/brandKitService";
import { MemoryRouter, Route, Routes } from "../../../support/nextRouter";

/**
 * A brand kit opens at its own address with a page per part, in place of
 * one long screen with no address: a kit can be linked, reloaded, and left
 * with Back.
 */

const kit = {
  doc: { ...EMPTY_KIT, voice: "Plain and short." },
  id: "k1",
  name: "viaskai",
  parentId: null,
  parentName: null,
  resolvedDoc: { ...EMPTY_KIT, voice: "Plain and short." },
  version: 3,
  versionCount: 3,
  versionId: "v3",
} as unknown as BrandKit;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const open = (path: string, slug: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              element={
                <KitEditorLayout>
                  <KitSectionPage slug={slug} />
                </KitEditorLayout>
              }
              path={`/admin/brand-kits/:kitId${slug ? `/${slug}` : ""}`}
            />
          </Routes>
        </MemoryRouter>
      </SWRConfig>
    )
  );
};

describe("a brand kit's pages", () => {
  it("names every page the editor shows, in the same order", () => {
    expect(KIT_SECTIONS.map(({ slug, title }) => ({ slug, title }))).toEqual(
      KIT_SECTION_NAMES.map(({ slug, title }) => ({ slug, title }))
    );
  });

  it("opens a page at its address, lists the others, and saves an edit", async () => {
    vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
    const save = vi
      .spyOn(brandKitsApi, "save")
      .mockImplementation((_id, doc) =>
        Promise.resolve({ ...kit, doc, versionId: "v4" })
      );
    open("/admin/brand-kits/k1/voice", "voice");
    const voice = await vi.waitFor(() => {
      const el = document.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Voice"]'
      );
      expect(el).not.toBeNull();
      return el as HTMLTextAreaElement;
    });
    expect(voice.value).toBe("Plain and short.");
    expect(document.querySelector("h1")?.textContent).toBe("Voice");

    const links = [...document.querySelectorAll("nav a")];
    expect(links).toHaveLength(KIT_SECTION_NAMES.length);
    const current = document.querySelector('nav a[aria-current="page"]');
    expect(current?.getAttribute("href")).toBe("/admin/brand-kits/k1/voice");
    expect(links[0]?.getAttribute("href")).toBe("/admin/brand-kits/k1");

    voice.focus();
    voice.setSelectionRange(voice.value.length, voice.value.length);
    await userEvent.keyboard(" Warm.");
    await vi.waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 5000 });
    expect(save.mock.calls.at(-1)?.[1].voice).toBe("Plain and short. Warm.");
  });

  it("says so when there is no such kit", async () => {
    vi.spyOn(brandKitsApi, "list").mockResolvedValue([kit]);
    open("/admin/brand-kits/nope", "");
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("There is no such kit")
    );
  });
});
