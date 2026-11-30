import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit";
import { ActiveBrandProvider } from "../../../../src/boards/brand/ActiveBrand";
import { FrameLogoButton } from "../../../../src/boards/brand/FrameLogoButton";
import { FrameOpenProvider } from "../../../../src/boards/FrameOpenContext";
import type { BoardItem } from "../../../../src/types";

const existing = {
  clearSpace: 0,
  label: "Mark",
  minWidth: 0,
  rules: "",
  url: "https://blob.example.com/mark.svg",
};
const kit = {
  createdAt: "",
  doc: { ...EMPTY_KIT, logos: [existing] },
  id: "k1",
  inherited: [],
  name: "Pretext",
  parentId: null,
  parentName: null,
  resolvedDoc: { ...EMPTY_KIT, logos: [existing] },
  updatedAt: "",
  version: 1,
  versionCount: 1,
  versionId: "v1",
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.innerHTML = "";
});

it("adds a designed frame to the board brand's logos", async () => {
  const saved: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        saved.push(JSON.parse(String(init.body)));
      }
      // A single-kit GET (the fetch-fresh before a save) returns one kit; the
      // board's brand list returns an array.
      const single = Boolean(init?.method) || url.endsWith("/k1");
      return Promise.resolve(Response.json(single ? kit : [kit]));
    })
  );
  localStorage.setItem("board-brand:b1", "k1");
  const frame = {
    body: "Wordmark",
    config: { designed: true },
    id: "f1",
    kind: "frame",
  } as unknown as BoardItem;
  const frameImage = vi.fn(() =>
    Promise.resolve({
      height: 200,
      url: "https://blob.example.com/frame.png",
      width: 600,
    })
  );
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <ActiveBrandProvider boardId="b1">
        <FrameOpenProvider frameImage={frameImage}>
          <FrameLogoButton item={frame} />
        </FrameOpenProvider>
      </ActiveBrandProvider>
    )
  );
  await vi.waitFor(() => {
    expect(host.querySelector("button")?.getAttribute("aria-label")).toBe(
      "Brand logo"
    );
  });
  host.querySelector("button")?.click();
  await vi.waitFor(() => expect(saved).toHaveLength(1));
  expect(frameImage).toHaveBeenCalledWith("f1");
  const {
    doc: { logos },
  } = saved[0] as { doc: { logos: { label: string; url: string }[] } };
  expect(logos.map((l) => l.label)).toEqual(["Mark", "Wordmark"]);
  expect(logos[1]?.url).toBe("https://blob.example.com/frame.png");
});

it("shows nothing on a plain frame", () => {
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <FrameOpenProvider frameImage={vi.fn()}>
        <FrameLogoButton
          item={
            { config: null, id: "f2", kind: "frame" } as unknown as BoardItem
          }
        />
      </FrameOpenProvider>
    )
  );
  expect(host.querySelector("button")).toBeNull();
});

it("adds a picture on its own, not in a frame, as the file it is", async () => {
  const saved: unknown[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((requestUrl: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        saved.push(JSON.parse(String(init.body)));
      }
      // A single-kit GET (the fetch-fresh before a save) returns one kit; the
      // board's brand list returns an array.
      const single = Boolean(init?.method) || requestUrl.endsWith("/k1");
      return Promise.resolve(Response.json(single ? kit : [kit]));
    })
  );
  localStorage.setItem("board-brand:b1", "k1");
  const url =
    "https://blob.example.com/boards/uploads/viaskai-logo-AbCdEfGhIjKlMnOpQrStUvWx.svg";
  const picture = {
    body: null,
    config: null,
    id: "p1",
    imageUrl: url,
    kind: "reference",
    result: null,
    thumbUrl: url,
  } as unknown as BoardItem;
  const frameImage = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  act(() =>
    createRoot(host).render(
      <ActiveBrandProvider boardId="b1">
        <FrameOpenProvider frameImage={frameImage}>
          <FrameLogoButton item={picture} />
        </FrameOpenProvider>
      </ActiveBrandProvider>
    )
  );
  await vi.waitFor(() => {
    expect(host.querySelector("button")?.getAttribute("aria-label")).toBe(
      "Brand logo"
    );
  });
  host.querySelector("button")?.click();
  await vi.waitFor(() => expect(saved).toHaveLength(1));
  // Not drawn again: the picture's own file, an SVG kept an SVG.
  expect(frameImage).not.toHaveBeenCalled();
  const {
    doc: { logos },
  } = saved[0] as { doc: { logos: { label: string; url: string }[] } };
  expect(logos[1]).toMatchObject({ label: "viaskai-logo", url });
});
