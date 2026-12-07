import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { afterEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { createConcept } from "../../../../config/conceptDefaults.js";
import { cleanGuideSlots } from "../../../../config/guideSlots.js";
import { GuideWebsite } from "../../../../src/components/brandGuide/GuideWebsite";
import { boardsApi } from "../../../../src/services/portfolioService";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const draw = async (live: boolean) => {
  vi.spyOn(boardsApi, "get").mockResolvedValue({
    id: "board",
    items: [
      {
        body: "Home",
        config: {
          pageDesign: {
            boxes: {},
            concept: createConcept(),
            height: 600,
            kitId: null,
            route: {
              description: "",
              home: true,
              live,
              site: "viaskai",
              slug: "home",
              title: "Home",
            },
            version: 1,
            width: 1280,
          },
        },
        height: 600,
        id: "frame",
        kind: "frame",
        width: 1280,
      },
    ],
  } as never);
  const doc = {
    ...EMPTY_KIT,
    guideSlots: cleanGuideSlots([
      { boardId: "board", itemId: "frame", slot: "website" },
    ]),
  };
  const host = document.createElement("div");
  host.style.width = "900px";
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter>
          <GuideWebsite doc={doc} kitName="Viaskai" />
        </MemoryRouter>
      </SWRConfig>
    );
    await Promise.resolve();
  });
  return host;
};

it("shows a live website page running in the guide's Website slot", async () => {
  const host = await draw(true);
  await expect
    .poll(() => host.querySelector("iframe")?.getAttribute("src"))
    .toBe("/s/viaskai/");
  const frame = host.querySelector("iframe") as HTMLIFrameElement;
  expect(frame.style.width).toBe("1280px");
  // Drawn at desktop width, scaled to fit the 900-wide column.
  const scale = host
    .querySelector<HTMLElement>(".guide-website__frame")
    ?.style.getPropertyValue("--site-scale");
  expect(Number(scale)).toBeLessThan(1);
  const phone = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Phone"
  );
  await act(async () => phone?.click());
  expect(frame.style.width).toBe("390px");
});

it("says how to make a website page run when it isn't live yet", async () => {
  const host = await draw(false);
  await expect
    .poll(() => host.querySelector(".guide-website__note")?.textContent ?? "")
    .toContain("Switch this page live");
  expect(host.querySelector("iframe")).toBeNull();
});

it("fills a column wider than a desktop screen", async () => {
  const host = await draw(true);
  host.style.width = "1600px";
  await expect
    .poll(() => host.querySelector("iframe")?.style.width)
    .toBe("1600px");
  const frame = host.querySelector<HTMLElement>(".guide-website__frame");
  expect(frame?.style.getPropertyValue("--site-scale")).toBe("1");
});

it("shows the app built from the kit when no page is in the Website slot", async () => {
  const host = document.createElement("div");
  host.style.width = "900px";
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter>
          <GuideWebsite
            doc={{ ...EMPTY_KIT, websites: ["https://unruly-authors.com"] }}
            kitName="Unruly Authors"
          />
        </MemoryRouter>
      </SWRConfig>
    );
    await Promise.resolve();
  });
  expect(host.querySelector("iframe")?.getAttribute("src")).toBe(
    "https://unruly-authors.vercel.app"
  );
});

it("falls back to the kit's own website, and shows nothing with neither", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter>
          <GuideWebsite
            doc={{ ...EMPTY_KIT, websites: ["https://example.com/"] }}
            kitName="Some Brand"
          />
        </MemoryRouter>
      </SWRConfig>
    );
    await Promise.resolve();
  });
  expect(host.querySelector("iframe")?.getAttribute("src")).toBe(
    "https://example.com/"
  );
  await act(async () => {
    root.render(<GuideWebsite doc={EMPTY_KIT} kitName="Some Brand" />);
    await Promise.resolve();
  });
  expect(host.querySelector("iframe")).toBeNull();
});
