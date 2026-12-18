import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  EMPTY_RESUME_CONTENT,
  type ResumeContent,
  SAMPLE_RESUME_CONTENT,
} from "../../../../config/resumeContent";
import { templateDesign } from "../../../../config/resumeTemplates";
import { ResumeView } from "../../../../src/components/resume/ResumeView";

vi.mock("../../../../src/theme/fonts", () => ({ loadFont: vi.fn() }));

let host: HTMLDivElement;
let root: Root;

const content = { ...SAMPLE_RESUME_CONTENT, name: "Ada Lovelace" };

const draw = (
  words: ResumeContent,
  onSelect?: (path: readonly string[]) => void
) =>
  act(() =>
    root.render(
      <ResumeView
        content={words}
        design={templateDesign("classic")}
        onSelect={onSelect}
        selected={onSelect ? "experience/heading" : undefined}
      />
    )
  );

const at = (path: string) => host.querySelector(`[data-path="${path}"]`);

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("draws the words into the design, one block for each job", () => {
  draw(content);
  expect(host.querySelector("h1")?.textContent).toBe("Ada Lovelace");
  expect(host.querySelectorAll('[data-path="experience/job"]')).toHaveLength(
    content.experience.length
  );
  expect(host.textContent).not.toContain("undefined");
});

it("leaves out a section that has no words", () => {
  draw({ ...EMPTY_RESUME_CONTENT, name: "Ada Lovelace" });
  expect(at("experience/heading")).toBeNull();
  expect(host.querySelector("h1")?.textContent).toBe("Ada Lovelace");
});

it("says which part was clicked, by its path", () => {
  const onSelect = vi.fn();
  draw(content, onSelect);
  expect(at("experience/heading")?.className).toContain(
    "resume-sheet__node--selected"
  );
  act(() => (at("education/heading") as HTMLElement).click());
  expect(onSelect).toHaveBeenCalledWith(["education", "heading"]);
});
