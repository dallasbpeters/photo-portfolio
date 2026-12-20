import "../../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CmsImageField } from "../../../../../src/boards/pages/cms/CmsImageField";
import { portfolioService } from "../../../../../src/services/portfolioService";

/** A CMS picture: from the brand's picker, uploaded, or dropped onto it. */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const PNG = new File([new Uint8Array([137, 80, 78, 71])], "cover.png", {
  type: "image/png",
});
let latest: string | null = null;

function Harness() {
  const [value, setValue] = useState("");
  return (
    <CmsImageField
      label="Cover"
      onChange={(url) => {
        latest = url;
        setValue(url ?? "");
      }}
      value={value}
    />
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  latest = null;
  document.body.replaceChildren();
});

const show = async () => {
  const host = document.createElement("div");
  document.body.append(host);
  await act(() => createRoot(host).render(<Harness />));
  return host;
};

it("uploads a chosen file, or one dropped on the picture", async () => {
  const upload = vi
    .spyOn(portfolioService, "uploadImageFile")
    .mockResolvedValue({ url: "https://blob.test/cover.png" } as Awaited<
      ReturnType<typeof portfolioService.uploadImageFile>
    >);
  const host = await show();
  const input = host.querySelector<HTMLInputElement>(
    'input[type="file"][aria-label="Upload Cover"]'
  );
  if (!input) {
    throw new Error("No upload input");
  }
  const files = new DataTransfer();
  files.items.add(PNG);
  await act(async () => {
    Object.defineProperty(input, "files", { value: files.files });
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await Promise.resolve();
  });
  await expect.poll(() => latest).toBe("https://blob.test/cover.png");
  expect(upload).toHaveBeenCalledWith(PNG, undefined, "site-cms/images");

  latest = null;
  const frame = host.querySelector(".cms-image__frame") as HTMLElement;
  const dropped = new DataTransfer();
  dropped.items.add(PNG);
  await act(async () => {
    frame.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: dropped,
      })
    );
    await Promise.resolve();
  });
  await expect.poll(() => latest).toBe("https://blob.test/cover.png");
  // Removed, the field is empty again.
  await act(() => page.getByRole("button", { name: "Remove Cover" }).click());
  expect(latest).toBeNull();
});

it("opens the image picker to choose from the brand's pictures", async () => {
  await show();
  await page.getByRole("button", { name: "Choose Cover" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Choose Cover" }))
    .toBeVisible();
});

it("makes a picture in the Studio, and opens it again as it was made", async () => {
  const studio: (string | null)[] = [];
  const host = document.createElement("div");
  document.body.append(host);
  const recipe = JSON.stringify({ tool: "gradient", values: {} });
  function Made() {
    const [value, setValue] = useState("https://blob.test/made.png");
    const [json, setJson] = useState<string | null>(recipe);
    return (
      <CmsImageField
        label="Cover"
        onChange={(url) => setValue(url ?? "")}
        onStudio={(next) => {
          studio.push(next);
          setJson(next);
        }}
        studio={json ?? undefined}
        value={value}
      />
    );
  }
  await act(() => createRoot(host).render(<Made />));
  const edit = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Edit in Studio")
  );
  expect(edit).toBeTruthy();
  await act(() => edit?.click());
  expect(document.querySelector(".studio-image-pick")).toBeTruthy();
  // Typed in as another address, it is no longer the Studio's picture.
  const address = host.querySelector<HTMLInputElement>(
    'input[aria-label="Cover"]'
  );
  if (!address) {
    throw new Error("No address input");
  }
  await act(() => {
    const set = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;
    set?.call(address, "https://example.com/other.png");
    address.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(studio.at(-1)).toBeNull();
  expect(
    [...host.querySelectorAll("button")].some(
      (b) => b.textContent === "Make in Studio"
    )
  ).toBe(true);
});

it("offers the Studio only where the recipe can be kept", async () => {
  const host = await show();
  const make = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Make in Studio"
  );
  expect(make).toBeUndefined();
});
