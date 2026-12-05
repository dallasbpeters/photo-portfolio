import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import type { FramerValue } from "../../../../config/framerComponent.js";
import { FramerFontField } from "../../../../src/boards/pages/FramerFontField";
import { FramerBrandContext } from "../../../../src/boards/pages/FramerImageField";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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

const kit = {
  ...EMPTY_KIT,
  typefaces: [
    {
      name: "Anitold",
      ref: "u:abc123/brand-fonts/anitold.css:Anitold",
      role: "headline",
      weights: [400],
    },
  ],
};

/** An option in the open font picker, by the start of its name. */
const option = (start: string) =>
  vi.waitFor(() => {
    const found = [
      ...document.querySelectorAll<HTMLElement>("[data-font-option]"),
    ].find((o) => o.textContent?.startsWith(start));
    if (!found) {
      throw new Error(`No ${start} in the picker`);
    }
    return found;
  });

it("picks a section font's family in the one font picker, kit fonts first", async () => {
  let value: Record<string, FramerValue> = { fontSize: "3rem" };
  const render = () =>
    root.render(
      <FramerBrandContext.Provider value={kit}>
        <FramerFontField
          onChange={(next) => {
            value = next;
            render();
          }}
          title="Heading font"
          value={value}
        />
      </FramerBrandContext.Provider>
    );
  act(render);
  await userEvent.click(
    host.querySelector(".font-popover__trigger") as HTMLElement
  );
  await userEvent.click(
    (await vi.waitFor(() =>
      document.querySelector('[aria-label="Font family"]')
    )) as HTMLElement
  );
  await userEvent.click(await option("Anitold · headline"));
  // Its name, and the stylesheet that loads it on the page.
  expect(value.fontFamily).toBe("Anitold");
  expect(value.fontStylesheet).toBe(
    "https://abc123.public.blob.vercel-storage.com/brand-fonts/anitold.css"
  );
  expect(value.fontSize).toBe("3rem");
  // A System face is a plain CSS family, with nothing to load.
  await userEvent.click(
    document.querySelector('[aria-label="Font family"]') as HTMLElement
  );
  await userEvent.click(await option("Serif"));
  expect(value.fontFamily).toBe("serif");
  expect(value.fontStylesheet).toBeUndefined();
});
