import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Pixels } from "../../../../src/boards/pages/PageStyleParts";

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

function Field() {
  const [value, setValue] = useState<number | undefined>(12);
  return <Pixels label="Radius" onChange={setValue} value={value} />;
}

it("steps a number by arrow keys, by ten with Shift, and by dragging its unit", async () => {
  act(() => root.render(<Field />));
  const input = host.querySelector("input") as HTMLInputElement;
  // A number field: the arrow keys and the steppers move it by one.
  expect(input.type).toBe("number");
  await userEvent.click(input);
  await userEvent.keyboard("{ArrowUp}");
  expect(input.valueAsNumber).toBe(13);
  await userEvent.keyboard("{Shift>}{ArrowUp}{/Shift}");
  expect(input.valueAsNumber).toBe(23);
  await userEvent.keyboard("{Shift>}{ArrowDown}{ArrowDown}{ArrowDown}{/Shift}");
  // Never under nothing.
  expect(input.valueAsNumber).toBe(0);
  // Dragged by its unit: a pixel moved is one more.
  const unit = host.querySelector(".style-panel__scrub") as HTMLElement;
  const at = unit.getBoundingClientRect();
  const fire = (type: string, x: number) =>
    act(() => {
      unit.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: at.top + 2,
          pointerId: 1,
        })
      );
    });
  fire("pointerdown", at.left);
  fire("pointermove", at.left + 30);
  fire("pointerup", at.left + 30);
  expect(input.valueAsNumber).toBe(30);
});
