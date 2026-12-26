import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LogoEditor,
  moved,
} from "../../../components/admin/BrandKitLogoEditor";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";

/**
 * The kit's logos can be put in order: the first is the main mark, the one
 * the guide, the docs and the animated logo are made from.
 */

const logo = (label: string) => ({
  clearSpace: 0.5,
  label,
  minWidth: 24,
  rules: "",
  url: `https://example.test/${label}.svg`,
});

const doc: BrandKitDoc = {
  ...EMPTY_KIT,
  logos: [logo("first"), logo("second"), logo("third")],
};

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const mount = (onChange: (next: BrandKitDoc) => void) => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root?.render(<LogoEditor doc={doc} onChange={onChange} />));
  return host;
};

const press = (el: Element, key: string) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key }));
  });

const labels = (next: BrandKitDoc) => next.logos.map((l) => l.label);

describe("moved", () => {
  it("moves one entry and keeps the rest in order", () => {
    expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  });

  it("answers null for a move that goes nowhere", () => {
    expect(moved(["a", "b"], 0, 0)).toBeNull();
    expect(moved(["a", "b"], 0, -1)).toBeNull();
    expect(moved(["a", "b"], 1, 2)).toBeNull();
  });
});

describe("LogoEditor order", () => {
  it("moves a logo up with the arrow key on its handle", () => {
    const onChange = vi.fn();
    const el = mount(onChange);
    const handle = el.querySelector('[aria-label^="Move second"]');
    expect(handle).not.toBeNull();
    press(handle as Element, "ArrowUp");
    expect(labels(onChange.mock.calls[0][0])).toEqual([
      "second",
      "first",
      "third",
    ]);
  });

  it("moves a logo down with the arrow key on its handle", () => {
    const onChange = vi.fn();
    const el = mount(onChange);
    press(
      el.querySelector('[aria-label^="Move first"]') as Element,
      "ArrowDown"
    );
    expect(labels(onChange.mock.calls[0][0])).toEqual([
      "second",
      "first",
      "third",
    ]);
  });

  it("does nothing past the top", () => {
    const onChange = vi.fn();
    const el = mount(onChange);
    press(el.querySelector('[aria-label^="Move first"]') as Element, "ArrowUp");
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("each logo's card", () => {
  it("copies the logo's link from its footer", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
    const el = mount(() => undefined);
    const button = el.querySelector<HTMLButtonElement>(
      '[aria-label="Copy the link to second"]'
    );
    expect(button?.closest("[data-slot=card-footer]")).not.toBeNull();
    await act(async () => {
      button?.click();
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith("https://example.test/second.svg");
  });

  it("puts every logo in its own card, with its actions in the footer", () => {
    const el = mount(() => undefined);
    const cards = el.querySelectorAll("[data-slot=card]");
    expect(cards).toHaveLength(3);
    for (const card of cards) {
      const footer = card.querySelector("[data-slot=card-footer]");
      expect(footer?.querySelector('[aria-label^="Remove"]')).not.toBeNull();
      expect(footer?.querySelectorAll("[aria-pressed]")).toHaveLength(2);
    }
  });
});
