import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { ResumeDoc } from "../../../../config/resumePage";
import { sampleResume } from "../../../../config/resumeSample";
import { RESUME_THEMES } from "../../../../config/resumeThemes";
import { ResumeSheet } from "../../../../src/components/resume/ResumeSheet";

let host: HTMLDivElement;
let root: Root;

const draw = (doc: ResumeDoc) => {
  act(() => root.render(<ResumeSheet doc={doc} />));
  return host.querySelector(".resume-sheet") as HTMLElement;
};

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("draws every theme with the name, each section and the page's width", () => {
  for (const theme of RESUME_THEMES) {
    const sheet = draw(sampleResume(theme.id));
    expect(sheet.querySelector(".resume-sheet__name")?.textContent).toBe(
      "Alex Morgan"
    );
    expect(
      sheet.querySelectorAll(".resume-sheet__section").length
    ).toBeGreaterThanOrEqual(7);
    // 8.5in at 96 CSS pixels to the inch.
    expect(Math.round(sheet.getBoundingClientRect().width)).toBe(816);
    expect(sheet.getBoundingClientRect().height).toBeGreaterThanOrEqual(1056);
  }
});

it("leaves hidden sections out", () => {
  const doc = sampleResume("classic");
  const [first] = doc.data.sections;
  if (first) {
    first.hidden = true;
  }
  const sheet = draw(doc);
  const titles = [...sheet.querySelectorAll(".resume-sheet__title")].map(
    (t) => t.textContent
  );
  expect(titles).not.toContain(first?.title);
});

it("puts side sections and contact details in the side column", () => {
  const sheet = draw(sampleResume("modern"));
  const side = sheet.querySelector(".resume-sheet__side") as HTMLElement;
  const sideTitles = [...side.querySelectorAll(".resume-sheet__title")].map(
    (t) => t.textContent
  );
  expect(sideTitles).toContain("Contact");
  expect(sideTitles).toContain("Skills");
  expect(sideTitles).not.toContain("Experience");
});

it("ignores columns in a one-column layout", () => {
  const sheet = draw(sampleResume("classic"));
  expect(sheet.querySelector(".resume-sheet__side")).toBeNull();
  expect(sheet.textContent).toContain("Skills");
});

it("draws A4 at its own size", () => {
  const sheet = draw({ ...sampleResume("minimal"), page: "a4" });
  expect(Math.round(sheet.getBoundingClientRect().width)).toBe(794);
});

it("follows a changed setting over the theme", () => {
  const sheet = draw({
    ...sampleResume("classic"),
    style: { layout: "sidebar-right", titleStyle: "bar" },
  });
  expect(sheet.classList).toContain("resume-sheet--sidebar-right");
  expect(sheet.classList).toContain("resume-sheet--titles-bar");
});
