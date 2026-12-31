import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { ScreensSection } from "../../../components/brandGuide/GuideScreens";

const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

it("shows each screen in the theme picked, with both to save", () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <ScreensSection
        screens={[
          {
            dark: `${PIXEL}#dark`,
            height: 800,
            id: "export",
            light: `${PIXEL}#light`,
            name: "Export",
            note: "Approved, then out as Word or PDF.",
            width: 1200,
          },
        ]}
      />
    )
  );
  const picture = host.querySelector("img");
  expect(picture?.src).toContain("#light");
  expect(picture?.alt).toBe("Approved, then out as Word or PDF.");
  act(() =>
    host.querySelector<HTMLInputElement>('input[value="dark"]')?.click()
  );
  expect(host.querySelector("img")?.src).toContain("#dark");
  expect(
    [...host.querySelectorAll("li button")].map((b) => b.textContent)
  ).toEqual(["Light PNG", "Dark PNG"]);
  act(() => root.unmount());
  host.remove();
});

it("shows nothing for a kit without screens", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<ScreensSection screens={[]} />));
  expect(host.innerHTML).toBe("");
  act(() => root.unmount());
});
