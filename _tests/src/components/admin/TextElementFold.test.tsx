import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { ConfirmProvider } from "../../../../src/components/admin/ConfirmProvider";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";

const TEXT_TOGGLE = /^text/;

it("folds a text component's text box with the rest of its fields", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const element = { ...createConceptElement("text"), text: "Hello there" };
  await act(async () => {
    root.render(
      <ConfirmProvider>
        <ReviewConceptElementFields
          element={element}
          folded
          onChange={() => undefined}
        />
      </ConfirmProvider>
    );
    await Promise.resolve();
  });
  const toggle = page.getByRole("button", { name: TEXT_TOGGLE });
  const body = () =>
    host.querySelector("section.review-concepts__element")?.children.length;
  // Folded: the header and nothing more.
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  const folded = body() ?? 0;
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  expect(body() ?? 0).toBeGreaterThan(folded + 1);
  await toggle.click();
  await expect.poll(() => body()).toBe(folded);
  expect(host.querySelector('[contenteditable="true"]')).toBeNull();
  act(() => root.unmount());
  host.remove();
});
