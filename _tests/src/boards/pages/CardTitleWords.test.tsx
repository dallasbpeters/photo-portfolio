import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { STAGE_MODULE_PATH } from "../../../../config/stageHeader.js";
import { CardTitleWords } from "../../../../src/boards/pages/CardTitleWords";
import { stageCardMarkup } from "../../../../src/components/review/stageCardMarkup";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("sets a menu card's painted title words in Title font 2", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          sectionTitle: "Where knowledge becomes action",
          sectionTitleFont: { fontFamily: "Geist" },
          sectionTitleFont2: {
            fontFamily: "Control Cursive",
            fontStylesheet: "https://fonts.googleapis.com/css2?family=Caveat",
          },
          sectionTitleWords: "1,3",
        },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const doc = new DOMParser().parseFromString(
    cards?.items[0] ?? "",
    "text/html"
  );
  const spans = [...doc.querySelectorAll("h2 span")];
  expect(spans.map((s) => s.textContent)).toEqual(["knowledge", "action"]);
  expect(spans[0]?.getAttribute("style")).toContain("Control Cursive");
  expect(doc.querySelector("h2")?.textContent).toBe(
    "Where knowledge becomes action"
  );
  expect(
    doc.querySelector(
      'link[href="https://fonts.googleapis.com/css2?family=Caveat"]'
    )
  ).toBeTruthy();
});

it("paints a word, then a run with Shift, and back with Title font", () => {
  let value = "";
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const draw = () =>
    act(() =>
      root.render(
        <CardTitleWords
          onChange={(v) => {
            value = String(v);
            draw();
          }}
          title="one two three four"
          value={value}
        />
      )
    );
  draw();
  const word = (text: string) =>
    [...host.querySelectorAll<HTMLButtonElement>(".word-styles__word")].find(
      (b) => b.textContent === text
    ) as HTMLButtonElement;
  const press = (el: HTMLElement, shiftKey = false) =>
    act(() => {
      el.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, shiftKey })
      );
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
  press(word("two"));
  expect(value).toBe("1");
  press(word("four"), true);
  expect(value).toBe("1,2,3");
  act(() =>
    [...host.querySelectorAll<HTMLButtonElement>(".word-styles__brush-button")]
      .find((b) => b.textContent === "Title font")
      ?.click()
  );
  press(word("three"));
  expect(value).toBe("1,3");
  act(() => root.unmount());
  host.remove();
});
