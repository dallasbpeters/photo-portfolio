import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { EMPTY_KIT } from "../../../../config/brandKit.js";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

const generateImage = vi.fn(async () => ({
  prompt: "p",
  url: "https://blob/made.png",
}));

vi.mock("../../../../src/services/brandKitService", () => ({
  brandKitsApi: { generateImage },
}));
vi.mock("../../../../src/boards/brand/ActiveBrand", () => ({
  useActiveBrand: () => ({
    kit: {
      id: "k1",
      name: "Bird Creek",
      resolvedDoc: {
        ...EMPTY_KIT,
        look: { id: "nope", strength: 1 },
        onBrand: ["https://blob/a.jpg"],
      },
    },
    kits: [],
    setKitId: () => undefined,
  }),
}));

/** The automatic choice is listed by its description, not its "auto" id. */
const AUTO_LABEL = /^Auto\b/;

const model = (id: string, input: string, output = "image") => ({
  id,
  input,
  label: id,
  output,
  training: null,
});
vi.mock("../../../../src/boards/ModelsContext", () => ({
  useModels: () => ({
    failed: false,
    loading: false,
    models: [
      model("auto", "prompt-or-image"),
      model("fal-ai/nano-banana-pro", "prompt"),
      model("openai/gpt-image-2", "prompt"),
      model("fal-ai/birefnet/v2", "image"),
      model("fal-ai/kling", "prompt", "video"),
    ],
    reload: () => undefined,
  }),
}));

const { GenerateImage } = await import(
  "../../../../src/boards/creative/GenerateImage"
);

const item = (over: Partial<BoardItem>): BoardItem =>
  ({
    ...BLANK_ITEM,
    height: 540,
    id: "x",
    kind: "drawing",
    width: 540,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const frame = item({
  body: "Instagram · Post · square · 1080×1080",
  id: "f",
  kind: "frame",
  z: 0,
});
const background = item({ id: "bg", z: 1 });
const headline = item({ height: 60, id: "h", kind: "text", z: 2 });

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  localStorage.removeItem("creative-generate:model");
  generateImage.mockClear();
});

describe("GenerateImage", () => {
  it("asks the brand for a picture at the frame's size and slots it over the background", async () => {
    const onChange = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() =>
      root?.render(
        <GenerateImage
          background={background}
          frame={frame}
          items={[frame, background, headline]}
          layers={[background, headline]}
          onChange={onChange}
        />
      )
    );
    const ask = host.querySelector("textarea") as HTMLTextAreaElement;
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value"
      )?.set?.call(ask, "a roof at dusk");
      ask.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const go = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Generate"
    );
    await act(async () => {
      go?.click();
      await vi.waitFor(() => expect(onChange).toHaveBeenCalled());
    });
    expect(generateImage).toHaveBeenCalledWith("k1", {
      ask: "a roof at dusk",
      height: 1080,
      look: "",
      matchPhotos: true,
      model: "fal-ai/nano-banana-pro",
      width: 1080,
    });
    const [next, selected] = onChange.mock.calls[0] as [BoardItem[], string];
    const picture = next.find((i) => i.id === selected);
    expect(picture).toMatchObject({
      height: 540,
      imageUrl: "https://blob/made.png",
      kind: "reference",
      width: 540,
      z: 2,
    });
    expect(next.find((i) => i.id === "h")?.z).toBe(3);
    expect(next.find((i) => i.id === "bg")?.z).toBe(1);
    expect(host.querySelectorAll(".creative-generate__made img")).toHaveLength(
      1
    );
  });

  it("offers the image models that take a request, and remembers the pick", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const render = () =>
      act(() =>
        root?.render(
          <GenerateImage
            background={null}
            frame={frame}
            items={[frame]}
            layers={[]}
            onChange={() => undefined}
          />
        )
      );
    render();
    const trigger = host.querySelector(
      'button[aria-label="Model"]'
    ) as HTMLButtonElement;
    expect(trigger.textContent).toContain("fal-ai/nano-banana-pro");
    await userEvent.click(trigger);
    const options = await vi.waitFor(() => {
      const found = [...document.querySelectorAll("[role='option']")];
      if (found.length === 0) {
        throw new Error("menu not open");
      }
      return found as HTMLElement[];
    });
    expect(options.map((o) => o.textContent?.trim())).toEqual([
      expect.stringMatching(AUTO_LABEL),
      "fal-ai/nano-banana-pro",
      "openai/gpt-image-2",
    ]);
    const pick = options.find(
      (o) => o.textContent?.trim() === "openai/gpt-image-2"
    );
    if (pick) {
      await userEvent.click(pick);
    }
    await vi.waitFor(() =>
      expect(trigger.textContent).toContain("openai/gpt-image-2")
    );
    act(() => root?.unmount());
    root = createRoot(host);
    render();
    const go = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Generate"
    );
    await act(async () => {
      go?.click();
      await Promise.resolve();
    });
    await vi.waitFor(() =>
      expect(generateImage).toHaveBeenCalledWith(
        "k1",
        expect.objectContaining({ model: "openai/gpt-image-2" })
      )
    );
    await vi.waitFor(() =>
      expect(host?.querySelector(".creative-generate__prompt")).not.toBeNull()
    );
  });
});
