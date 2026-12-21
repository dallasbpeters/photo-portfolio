import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { StationeryDrag } from "../../../../src/components/client/StationeryDrag";
import { StationeryPartMenu } from "../../../../src/components/client/StationeryPartMenu";

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

// A 200×100 page with a name at the top left, a quarter across and down.
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100"><g data-block="Name"><rect x="10" y="10" width="50" height="25"/></g></svg>`;

const draw = (
  onChange: (key: string, value: number) => void,
  more: Partial<Parameters<typeof StationeryDrag>[0]> = {}
) => {
  const sheet = document.createElement("div");
  sheet.style.position = "relative";
  sheet.style.width = "400px";
  document.body.append(sheet);
  const root = createRoot(sheet);
  roots.push(root);
  act(() =>
    root.render(
      <>
        <img
          alt=""
          height={200}
          src=""
          style={{ display: "block" }}
          width={400}
        />
        <StationeryDrag
          {...more}
          onChange={onChange}
          svg={SVG}
          values={{ printNameX: 5 }}
        />
      </>
    )
  );
  return sheet;
};

it("puts a box over each named part, sized to the picture", () => {
  const sheet = draw(vi.fn());
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  expect(part).not.toBeNull();
  const r = part?.getBoundingClientRect();
  // Drawn at twice the page's size: 50×25 shows as 100×50.
  expect(Math.round(r?.width ?? 0)).toBe(100);
  expect(Math.round(r?.height ?? 0)).toBe(50);
});

it("moves a part by a percent of the page as it is dragged", () => {
  const onChange = vi.fn();
  const sheet = draw(onChange);
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  const at = { bubbles: true, pointerId: 1 };
  act(() => {
    part?.dispatchEvent(
      new PointerEvent("pointerdown", { ...at, clientX: 50, clientY: 50 })
    );
    // 40px across a 400px picture is 10%; 20px down a 200px one is 10%.
    part?.dispatchEvent(
      new PointerEvent("pointermove", { ...at, clientX: 90, clientY: 70 })
    );
  });
  expect(onChange).toHaveBeenCalledWith("printNameX", 15);
  expect(onChange).toHaveBeenCalledWith("printNameY", 10);
});

it("moves a part with the arrow keys, and puts it back on a double-click", () => {
  const onChange = vi.fn();
  const sheet = draw(onChange);
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  act(() => {
    part?.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        key: "ArrowRight",
        shiftKey: true,
      })
    );
  });
  expect(onChange).toHaveBeenCalledWith("printNameX", 10);
  onChange.mockClear();
  act(() => {
    part?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  });
  expect(onChange).toHaveBeenCalledWith("printNameX", 0);
  expect(onChange).toHaveBeenCalledWith("printNameY", 0);
});

it("picks a part on a click, and not at the end of a drag", () => {
  const onPick = vi.fn();
  const sheet = draw(vi.fn(), { onPick });
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  const at = { bubbles: true, button: 0, pointerId: 1 };
  act(() => {
    part?.dispatchEvent(
      new PointerEvent("pointerdown", { ...at, clientX: 50, clientY: 50 })
    );
    part?.dispatchEvent(
      new PointerEvent("pointerup", { ...at, clientX: 51, clientY: 50 })
    );
  });
  expect(onPick).toHaveBeenCalledWith("Name");
  onPick.mockClear();
  act(() => {
    part?.dispatchEvent(
      new PointerEvent("pointerdown", { ...at, clientX: 50, clientY: 50 })
    );
    part?.dispatchEvent(
      new PointerEvent("pointerup", { ...at, clientX: 90, clientY: 50 })
    );
  });
  expect(onPick).not.toHaveBeenCalled();
});

it("never drags on a right-click, and opens the part's menu", async () => {
  const onChange = vi.fn();
  const sheet = draw(onChange, {
    menu: (which) => <p className="test-menu">menu for {which}</p>,
  });
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  const at = { bubbles: true, button: 2, pointerId: 1 };
  await act(async () => {
    part?.dispatchEvent(
      new PointerEvent("pointerdown", { ...at, clientX: 50, clientY: 50 })
    );
    part?.dispatchEvent(
      new PointerEvent("pointermove", { ...at, clientX: 90, clientY: 70 })
    );
    part?.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        button: 2,
        cancelable: true,
        clientX: 50,
        clientY: 50,
      })
    );
    await new Promise((done) => setTimeout(done, 50));
  });
  expect(onChange).not.toHaveBeenCalled();
  expect(document.querySelector(".test-menu")?.textContent).toBe(
    "menu for Name"
  );
});

// The real menu, as the studio has it: it once threw Base UI error 31 (a
// group label with no group), and the whole page failed.
it("opens the real part menu with its colors", async () => {
  const onChange = vi.fn();
  const sheet = draw(vi.fn(), {
    menu: (which) => (
      <StationeryPartMenu
        onChange={onChange}
        onReset={vi.fn()}
        onShow={vi.fn()}
        palette={["#112233", "#aabbcc"]}
        part={which}
        side="letterhead"
        values={{}}
      />
    ),
  });
  const part = sheet.querySelector<HTMLButtonElement>(".stationery-drag__part");
  await act(async () => {
    part?.dispatchEvent(
      new MouseEvent("contextmenu", {
        bubbles: true,
        button: 2,
        cancelable: true,
        clientX: 50,
        clientY: 50,
      })
    );
    await new Promise((done) => setTimeout(done, 50));
  });
  expect(document.querySelector(".stationery-menu__label")?.textContent).toBe(
    "Name"
  );
  const swatch = document.querySelector<HTMLElement>('[aria-label="#112233"]');
  await act(async () => {
    swatch?.click();
    await new Promise((done) => setTimeout(done, 20));
  });
  expect(onChange).toHaveBeenCalledWith("printNameColor", "#112233");
});
