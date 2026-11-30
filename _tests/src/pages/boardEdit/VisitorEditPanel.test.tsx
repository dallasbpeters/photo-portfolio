import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { BrandComponent } from "../../../../src/boards/components/model";
import type { BoardItem } from "../../../../src/types";

let passed: string | null = null;
const save = vi.fn(() => Promise.resolve({ applied: 1, updatedAt: "" }));
vi.mock("../../../../src/services/boardHistory", () => ({
  boardHistoryApi: {
    forgetPass: () => undefined,
    save,
    unlock: (_board: string, password: string) => {
      if (password !== "bullpin") {
        return Promise.reject(new Error("That password isn't right"));
      }
      passed = "pass";
      return Promise.resolve();
    },
  },
  boardPass: () => passed,
}));

const { VisitorEditPanel } = await import(
  "../../../../src/pages/boardEdit/VisitorEditPanel"
);

const component = {
  height: 40,
  id: "c1",
  kitId: "k",
  layers: [],
  name: "FigureCaption",
  placement: {},
  props: [
    { field: "body", id: "title", lid: "t", name: "Title", type: "text" },
  ],
  updatedAt: "",
  width: 100,
} as BrandComponent;

const items = [
  {
    body: "Page 1",
    height: 400,
    id: "f1",
    kind: "frame",
    width: 400,
    x: 0,
    y: 0,
    z: 0,
  },
  {
    config: { component: "c1", props: { title: "Old words" } },
    height: 40,
    id: "a",
    kind: "component",
    width: 100,
    x: 10,
    y: 50,
    z: 1,
  },
] as unknown as BoardItem[];

const settle = () =>
  act(async () => await new Promise((r) => setTimeout(r, 30)));

it("unlocks with the password, then saves a changed field under a name", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onSaved = vi.fn();
  act(() =>
    root.render(
      <VisitorEditPanel
        board="bullpin"
        components={[component]}
        items={items}
        onClose={() => undefined}
        onSaved={onSaved}
      />
    )
  );
  const type = (el: HTMLInputElement, value: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set?.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  type(
    host.querySelector("input[type=password]") as HTMLInputElement,
    "bullpin"
  );
  act(() => (host.querySelector("form") as HTMLFormElement).requestSubmit());
  await settle();

  const editor = host.querySelector(
    '[aria-label="Title in Page 1"]'
  ) as HTMLElement;
  expect(editor.textContent).toBe("Old words");
  type(
    host.querySelector(
      'input[placeholder="Shown in the board\'s history"]'
    ) as HTMLInputElement,
    "Mitch"
  );
  act(() => {
    editor.focus();
    document.execCommand("selectAll");
    document.execCommand("insertText", false, "New words");
  });
  await settle();
  const button = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("Save")
  ) as HTMLButtonElement;
  expect(button.textContent).toBe("Save 1 change");
  act(() => button.click());
  await settle();
  expect(save).toHaveBeenCalledWith("bullpin", "Mitch", [
    { itemId: "a", propId: "title", value: "New words" },
  ]);
  expect(onSaved).toHaveBeenCalled();
  act(() => root.unmount());
  host.remove();
});

it("asks no password on a board open to anyone with the link", () => {
  passed = null;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <VisitorEditPanel
        board="open-board"
        components={[component]}
        items={items}
        onClose={() => undefined}
        onSaved={() => undefined}
        openToAll
      />
    )
  );
  expect(host.querySelector("input[type=password]")).toBeNull();
  expect(host.querySelector('[aria-label="Title in Page 1"]')).not.toBeNull();
  act(() => root.unmount());
  host.remove();
});
