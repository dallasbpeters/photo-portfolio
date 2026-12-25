import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BrandKitFiles } from "../../../components/admin/BrandKitFiles";
import { brandTag } from "../../../config/brandTags";
import {
  OPTIMIZER_DEVICE_SIZES,
  OPTIMIZER_IMAGE_SIZES,
  OPTIMIZER_QUALITIES,
} from "../../../config/imageOptimizer";
import { MemoryRouter } from "../../support/nextRouter";

const PHOTO = "https://abc.public.blob.vercel-storage.com/photo.jpg";
const FILM = "https://abc.public.blob.vercel-storage.com/film.mp4";

const asset = (url: string, kind: "image" | "video") => ({
  alt: null,
  kind,
  places: [],
  tags: [brandTag("k1")],
  title: kind,
  url,
});

vi.mock("../../../services/assetLibraryApi", () => ({
  assetLibraryApi: {
    list: () =>
      Promise.resolve({
        assets: [asset(PHOTO, "image"), asset(FILM, "video")],
      }),
  },
}));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("asks for a small picture at a width the site's image service gives", async () => {
  act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter>
          <BrandKitFiles kitId="k1" />
        </MemoryRouter>
      </SWRConfig>
    )
  );
  await vi.waitFor(() => expect(host.querySelector("img")).not.toBeNull());

  const src = host.querySelector("img")?.getAttribute("src") ?? "";
  const asked = new URL(src, "https://site.example").searchParams;
  // Only when the picture goes through the service; on localhost it does not.
  if (src.startsWith("/_vercel/image")) {
    expect([...OPTIMIZER_IMAGE_SIZES, ...OPTIMIZER_DEVICE_SIZES]).toContain(
      Number(asked.get("w"))
    );
    expect(OPTIMIZER_QUALITIES).toContain(Number(asked.get("q")));
  }
  // A film is a film: as a picture it shows as broken.
  expect(host.querySelector("video")?.getAttribute("src")).toBe(FILM);
  expect(host.querySelectorAll("img")).toHaveLength(1);
});
