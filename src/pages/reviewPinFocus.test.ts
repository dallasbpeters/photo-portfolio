import "./ReviewPage.css";
import { afterEach, expect, it, vi } from "vitest";
import { showPinOnPicture } from "./reviewPinFocus";

/** A note's pin is brought to the middle of the pane its picture scrolls in. */

afterEach(() => {
  document.body.innerHTML = "";
  window.scrollTo(0, 0);
});

const settled = (pane: HTMLElement): Promise<void> =>
  new Promise((resolve) => {
    let last = -1;
    const check = () => {
      if (pane.scrollTop === last) {
        resolve();
        return;
      }
      last = pane.scrollTop;
      setTimeout(check, 150);
    };
    setTimeout(check, 150);
  });

it("scrolls the picture's own pane, not the window, to a pin far down it", async () => {
  document.body.innerHTML = `
    <div style="height:3000px">
      <figure class="review-page__figure" id="pane"
        style="height:400px;overflow-y:auto;margin:0">
        <div class="review-page__canvas" style="height:4000px">
          <button class="review-page__pin" id="pin" style="left:50%;top:75%"
            type="button">3</button>
        </div>
      </figure>
    </div>`;
  const pane = document.getElementById("pane") as HTMLElement;
  const pin = document.getElementById("pin") as HTMLElement;

  showPinOnPicture(pin);
  await settled(pane);

  // 75% down a 4000px picture, in the middle of a 400px pane.
  expect(Math.abs(pane.scrollTop - (3000 - 200))).toBeLessThan(4);
  expect(window.scrollY).toBe(0);
  const box = pin.getBoundingClientRect();
  const frame = pane.getBoundingClientRect();
  expect(box.top).toBeGreaterThan(frame.top);
  expect(box.bottom).toBeLessThan(frame.bottom);
});

it("moves the page to a pin on a picture that does not scroll", () => {
  document.body.innerHTML = `
    <div style="height:2400px"></div>
    <figure class="review-page__figure" style="margin:0">
      <div class="review-page__canvas" style="height:300px">
        <button class="review-page__pin" id="pin" style="left:50%;top:50%"
          type="button">1</button>
      </div>
    </figure>
    <div style="height:2400px"></div>`;
  const pin = document.getElementById("pin") as HTMLElement;
  // Reduced motion, so the page is where it is going by the next line.
  const still = vi
    .spyOn(window, "matchMedia")
    .mockReturnValue({ matches: true } as MediaQueryList);

  showPinOnPicture(pin);
  still.mockRestore();

  const box = pin.getBoundingClientRect();
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
});
