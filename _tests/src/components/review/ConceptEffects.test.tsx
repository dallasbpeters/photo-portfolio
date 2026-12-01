import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";
import { siteDocument } from "../../../../src/sites/siteDocument";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

it("draws a layer's resting look, moves it on hover, and plays its appear", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(() =>
      root.render(
        <ReviewConceptElementView
          element={{
            ...createConceptElement("button"),
            effects: {
              appear: {
                delay: 0,
                duration: 50,
                from: { opacity: 0, y: 40 },
                trigger: "inView",
              },
              hover: { scale: 1.5 },
              opacity: 60,
              transition: { duration: 0, ease: "linear" },
            },
            text: "Go",
          }}
        />
      )
    );
    const frame = host.querySelector<HTMLElement>("[data-fx]");
    if (!frame) {
      throw new Error("no effects frame");
    }
    // It appears once in view, then rests at its own opacity.
    await expect.poll(() => frame.hasAttribute("data-fx-done")).toBe(true);
    expect(getComputedStyle(frame).opacity).toBe("0.6");
    expect(getComputedStyle(frame).transform).toBe("matrix(1, 0, 0, 1, 0, 0)");

    await userEvent.hover(frame);
    await expect
      .poll(() => getComputedStyle(frame).transform)
      .toBe("matrix(1.5, 0, 0, 1.5, 0, 0)");
  } finally {
    await act(() => root.unmount());
    host.remove();
  }
});

it("publishes the effect rules and the appear script only when used", () => {
  const page = (html: string) =>
    siteDocument({
      background: "#fff",
      css: "",
      layouts: [{ breakpoint: "desktop", html }],
      route: { description: "", home: true, slug: "home", title: "Home" },
      siteName: "Site",
      stylesheets: [],
    });
  const plain = page("<p>Hi</p>");
  expect(plain).not.toContain("data-fx-shown");
  const moving = page('<div data-fx="" data-fx-appear="inView">Hi</div>');
  expect(moving).toContain("[data-fx-hover]:hover");
  expect(moving).toContain("IntersectionObserver");
});
