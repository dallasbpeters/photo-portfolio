import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { ResumeDoc } from "../../../../config/resumePage";
import { sampleResume } from "../../../../config/resumeSample";
import { RESUME_THEMES, themeOf } from "../../../../config/resumeThemes";
import { ResumeSheet } from "../../../../src/components/resume/ResumeSheet";

let host: HTMLDivElement;
let root: Root;

const draw = (doc: ResumeDoc) => {
  act(() => root.render(<ResumeSheet doc={doc} />));
  return host.querySelector(".cv-sheet") as HTMLElement;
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
    expect(sheet.querySelector(".cv-sheet__name")?.textContent).toBe(
      "Alex Morgan"
    );
    expect(
      sheet.querySelectorAll(".cv-sheet__section").length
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
  const titles = [...sheet.querySelectorAll(".cv-sheet__title")].map(
    (t) => t.textContent
  );
  expect(titles).not.toContain(first?.title);
});

it("puts side sections and contact details in the side column", () => {
  const sheet = draw(sampleResume("modern"));
  const side = sheet.querySelector(".cv-sheet__side") as HTMLElement;
  const sideTitles = [...side.querySelectorAll(".cv-sheet__title")].map(
    (t) => t.textContent
  );
  expect(sideTitles).toContain("Contact");
  expect(sideTitles).toContain("Skills");
  expect(sideTitles).not.toContain("Experience");
});

it("ignores columns in a one-column layout", () => {
  const sheet = draw(sampleResume("classic"));
  expect(sheet.querySelector(".cv-sheet__side")).toBeNull();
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
  expect(sheet.classList).toContain("cv-sheet--sidebar-right");
  expect(sheet.classList).toContain("cv-sheet--titles-bar");
});

it("draws a backdrop's glows behind the page, and sections as panels", () => {
  const doc = sampleResume("aurora");
  const sheet = draw(doc);
  const backdrop = sheet.querySelector(":scope > .cv-backdrop");
  expect(backdrop).not.toBeNull();
  expect(backdrop?.querySelectorAll(".cv-backdrop__glow").length).toBe(3);
  expect(sheet.classList.contains("cv-sheet--panel-glass")).toBe(true);
  // Behind the words: nothing of the backdrop takes a click or covers text.
  expect(getComputedStyle(backdrop as Element).zIndex).toBe("-1");
});

it("puts a backdrop meant for the header in the header", () => {
  const doc = sampleResume("aurora");
  const style = {
    ...doc.style,
    backdrop: {
      ...themeOf("aurora").style.backdrop,
      area: "header" as const,
    },
  };
  const sheet = draw({ ...doc, style });
  expect(sheet.querySelector(":scope > .cv-backdrop")).toBeNull();
  expect(
    sheet.querySelector(".cv-sheet__header > .cv-backdrop")
  ).not.toBeNull();
});

it("draws the photo at the size the design asks for", () => {
  const doc = sampleResume("aurora");
  const sheet = draw({
    ...doc,
    data: {
      ...doc.data,
      photoUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    },
    style: { ...doc.style, photoSize: 1.5 },
  });
  const photo = sheet.querySelector(".cv-sheet__photo") as HTMLElement;
  expect(Math.round(photo.getBoundingClientRect().width)).toBe(144);
});
