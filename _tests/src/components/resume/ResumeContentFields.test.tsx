import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { sampleResume } from "../../../../config/resumeSample";
import { ResumeContentFields } from "../../../../src/components/resume/ResumeContentFields";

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

const triggers = () => [
  ...host.querySelectorAll<HTMLElement>(".ui-accordion__trigger"),
];

it("shows that a section opens, and opens it to its fields", async () => {
  const doc = sampleResume();
  act(() => root.render(<ResumeContentFields doc={doc} onChange={() => 0} />));

  expect(triggers().length).toBe(doc.data.sections.length);
  // Each section's row carries the arrow that says it opens.
  for (const trigger of triggers()) {
    expect(trigger.querySelector(".ui-accordion__indicator")).not.toBeNull();
  }

  // The first section starts open, so its words are there to change.
  expect(triggers()[0]?.getAttribute("aria-expanded")).toBe("true");
  expect(host.querySelectorAll(".ui-accordion__panel textarea").length).toBe(1);

  // A closed one opens on a click, to its entries.
  const second = triggers()[1] as HTMLElement;
  expect(second.getAttribute("aria-expanded")).toBe("false");
  await act(async () => {
    second.click();
    await Promise.resolve();
  });
  expect(second.getAttribute("aria-expanded")).toBe("true");
  expect(host.querySelectorAll(".resume-item").length).toBeGreaterThan(0);
});
