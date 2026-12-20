import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { type BrandKitDoc, EMPTY_KIT } from "../../../../config/brandKit.js";
import { MAX_SOUNDS } from "../../../../config/kitSound.js";

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: toastError, success: vi.fn() } }));

const { BrandKitSounds } = await import(
  "../../../../src/components/admin/BrandKitSounds"
);

/** The kit's sound tracks, edited as a person types them. */

let root: Root | null = null;
let host: HTMLElement | null = null;
let latest: BrandKitDoc = EMPTY_KIT;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  toastError.mockClear();
});

function Harness({ start }: { start: BrandKitDoc }) {
  const [doc, setDoc] = useState(start);
  latest = doc;
  return (
    <BrandKitSounds doc={doc} kitId="k1" kitName="Acme" onChange={setDoc} />
  );
}

const mount = (start: BrandKitDoc) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<Harness start={start} />));
  return host;
};

/** Types into a React input the way the browser does. */
const type = (input: HTMLInputElement, value: string) => {
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  act(() => {
    set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const field = (el: HTMLElement, label: string) =>
  el.querySelector(`[aria-label="${label}"]`) as HTMLInputElement;

const button = (el: HTMLElement, text: string) =>
  [...el.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text)
  ) as HTMLButtonElement;

const withTrack = {
  ...EMPTY_KIT,
  sounds: [{ credit: "", label: "Drive", url: "https://a.test/drive.mp3" }],
};

it("keeps a name and licence as they are typed, spaces and all", () => {
  const el = mount(withTrack);
  type(field(el, "Track name"), "Morning ");
  expect(field(el, "Track name").value).toBe("Morning ");
  type(field(el, "Track name"), "");
  expect(field(el, "Track name").value).toBe("");
  type(field(el, "Licence"), "Envato ");
  expect(field(el, "Licence").value).toBe("Envato ");
});

it("adds a track by its address, named from its file", () => {
  const el = mount(EMPTY_KIT);
  type(field(el, "Track address"), "https://a.test/Morning%20Drive.mp3");
  act(() => button(el, "Add").click());
  expect(latest.sounds).toEqual([
    {
      credit: "",
      label: "Morning Drive",
      url: "https://a.test/Morning%20Drive.mp3",
    },
  ]);
});

it("says plainly why an address can't be added", () => {
  const el = mount(withTrack);
  type(field(el, "Track address"), "https://a.test/drive.mp3");
  act(() => button(el, "Add").click());
  expect(toastError).toHaveBeenLastCalledWith(
    "That track is already in the kit."
  );
  type(field(el, "Track address"), "http://a.test/x.mp3");
  act(() => button(el, "Add").click());
  expect(toastError.mock.lastCall?.[0]).toContain("https://");
  type(field(el, "Track address"), "https://a.test/a%zz.mp3");
  act(() => button(el, "Add").click());
  expect(latest.sounds?.at(-1)?.url).toBe("https://a.test/a%zz.mp3");
  expect(latest.sounds?.at(-1)?.label).toBe("a%zz");
});

it("takes no more tracks once the kit has 40", () => {
  const full = {
    ...EMPTY_KIT,
    sounds: Array.from({ length: MAX_SOUNDS }, (_, i) => ({
      credit: "",
      label: `T${i}`,
      url: `https://a.test/${i}.mp3`,
    })),
  };
  const el = mount(full);
  expect(button(el, "Upload tracks").disabled).toBe(true);
  expect(button(el, "Add").disabled).toBe(true);
});
