import { expect, it, vi } from "vitest";
import type { BoardItem } from "../../../../src/types";

const save = vi.fn(async (draft: Record<string, unknown>) => ({
  ...draft,
  id: typeof draft.id === "string" ? draft.id : "new-template",
}));
vi.mock("../../../../src/boards/creative/components/componentsApi", () => ({
  componentsApi: { save },
}));

const { saveFrameAsTemplate } = await import(
  "../../../../src/boards/creative/saveTemplate"
);

const item = (over: Partial<BoardItem> & { id: string }): BoardItem =>
  ({
    body: null,
    config: null,
    fontSize: null,
    height: 100,
    kind: "text",
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const frame = item({
  body: "Green card",
  height: 1350,
  id: "f",
  kind: "frame",
  width: 1080,
  x: 1000,
  y: 2000,
});

it("saves the frame as a template the size of the frame, roles kept", async () => {
  const head = item({
    body: "Join the Green Revolution",
    config: { templateRole: "headline" },
    fontSize: 96,
    id: "h",
    x: 1090,
    y: 2800,
  });
  const id = await saveFrameAsTemplate(frame, [head], "kit-1");
  expect(id).toBe("new-template");
  const draft = save.mock.calls[0]?.[0] as {
    height: number;
    kitId: string;
    layers: { config: unknown; x: number; y: number }[];
    name: string;
    placement: Record<string, number>;
    width: number;
  };
  expect(draft).toMatchObject({
    height: 1350,
    kitId: "kit-1",
    name: "Green card",
    width: 1080,
  });
  expect(draft.placement).toMatchObject({ canvas: 1, template: 1 });
  // Where it sat on the frame, and what it stands for.
  expect(draft.layers[0]).toMatchObject({
    config: { templateRole: "headline" },
    x: 90,
    y: 800,
  });
});

it("updates the same template when the frame was saved before", async () => {
  save.mockClear();
  const again = { ...frame, config: { studioTemplate: "t-9" } };
  await saveFrameAsTemplate(
    again,
    [item({ id: "x", x: 1100, y: 2100 })],
    "kit-1"
  );
  expect(save.mock.calls[0]?.[0]).toMatchObject({ id: "t-9" });
  expect(save.mock.calls[0]?.[0]).not.toHaveProperty("kitId");
});
