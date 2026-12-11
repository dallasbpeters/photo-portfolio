import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConcept } from "../../../../config/conceptDefaults.js";
import type { PageDesign } from "../../../../config/pageDesign.js";
import { BoardPageInsert } from "../../../../src/boards/pages/BoardPageInsert";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const start: PageDesign = {
  boxes: {},
  concept: { ...createConcept(), elements: [] },
  height: 400,
  kitId: null,
  version: 1,
  width: 900,
};

let host: HTMLDivElement;
let root: Root;
let latest: PageDesign | null = null;

function Board({ selected }: { selected: boolean }) {
  const [frame, setFrame] = useState<BoardItem>({
    ...BLANK_ITEM,
    body: "Home",
    config: { pageDesign: start },
    height: 400,
    id: "page",
    kind: "frame",
    width: 900,
    x: 0,
    y: 0,
    z: 0,
  });
  return (
    <BoardPageInsert
      frame={selected ? frame : null}
      onChange={(_id, next) => {
        latest = next;
        setFrame({ ...frame, config: { pageDesign: next } });
      }}
      onClose={() => undefined}
    />
  );
}

const mount = async (selected: boolean) => {
  latest = null;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() => root.render(<Board selected={selected} />));
};

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});

it("adds a section to the page selected on the board, without the page builder", async () => {
  await page.viewport(1440, 1000);
  await mount(true);
  expect(host.textContent).toContain("Add to Home");
  const faq = [
    ...host.querySelectorAll<HTMLButtonElement>(".section-tile"),
  ].find((t) => t.getAttribute("aria-label")?.startsWith("Insert FAQ"));
  expect(faq).toBeTruthy();
  await act(() => faq?.click());
  expect(latest?.sections).toHaveLength(1);
  // A second goes after it: the panel reads the page as it is now.
  await act(() => faq?.click());
  expect(latest?.sections).toHaveLength(2);
  // An element goes on the page too.
  const button = host.querySelector<HTMLButtonElement>(
    '[aria-label="Insert Button"]'
  );
  await act(() => button?.click());
  expect(latest?.concept.elements.length).toBe(1);
});

it("asks for a page frame when none is selected", async () => {
  await mount(false);
  expect(host.textContent).toContain("Select a page frame on the board");
  expect(host.querySelector(".section-tile")).toBeNull();
});
