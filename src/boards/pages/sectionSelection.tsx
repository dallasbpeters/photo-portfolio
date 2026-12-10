import {
  createContext,
  type PointerEvent,
  useContext,
  useEffect,
  useRef,
} from "react";
import type { PageContentSection } from "../../../config/pageSections.js";
import type { SectionPick } from "./SectionPopover";

/**
 * The page section being edited, one fact for the whole builder: picked on
 * the canvas, in Layers, or by adding one, and edited in the right panel,
 * as Framer selects a section wherever it is clicked.
 */
export interface SectionSelection {
  pick: SectionPick | null;
  setPick: (pick: SectionPick | null) => void;
}

export const SectionSelectionContext = createContext<SectionSelection>({
  pick: null,
  setPick: () => undefined,
});

export const useSectionSelection = () => useContext(SectionSelectionContext);

/** A section's drawn box on the builder's canvas: the Stage header by id, else its anchor. */
export const sectionNode = (
  root: ParentNode | null | undefined,
  section: PageContentSection
): HTMLElement | null =>
  root?.querySelector<HTMLElement>(
    section.placement === "stage"
      ? `[data-site-stage="${CSS.escape(section.id)}"]`
      : `.site-section[id="${CSS.escape(section.anchor)}"]`
  ) ?? null;

/**
 * The section under a point, found by where each is drawn: a Sky sits
 * behind the page and takes no clicks, so it can't be found by what was hit.
 * The smallest box wins, so a section drawn over the Sky is picked first.
 */
export const sectionAtPoint = (
  root: ParentNode | null | undefined,
  sections: PageContentSection[],
  x: number,
  y: number
): PageContentSection | null => {
  let best: { area: number; section: PageContentSection } | null = null;
  for (const section of sections) {
    const box = sectionNode(root, section)?.getBoundingClientRect();
    if (
      box &&
      x >= box.left &&
      x <= box.right &&
      y >= box.top &&
      y <= box.bottom
    ) {
      const area = box.width * box.height;
      if (!best || area < best.area) {
        best = { area, section };
      }
    }
  }
  return best?.section ?? null;
};

/** What a section is called in Layers and the right panel. */
export const sectionLabel = (section: PageContentSection): string =>
  section.heading.trim() || PLACEMENT_NAME[section.placement];

export const PLACEMENT_NAME: Record<PageContentSection["placement"], string> = {
  footer: "Footer",
  hero: "Hero",
  section: "Section",
  sky: "Sky",
  stage: "Stage header",
  story: "Story",
};

const NO_SECTIONS: PageContentSection[] = [];
const HOVER = "data-section-hover";
const PICKED = "data-section-picked";

const clear = (attr: string) => {
  for (const node of document.querySelectorAll(`[${attr}]`)) {
    node.removeAttribute(attr);
  }
};

/** Marks a section's box on the canvas. */
const mark = (node: HTMLElement | null, attr: string) => {
  clear(attr);
  node?.setAttribute(attr, "");
};

const TAG = "page-builder__section-tag";

/** The name of the section under the pointer, at its corner; none to hide it. */
const tag = (node: HTMLElement | null, label: string) => {
  const builder = document.querySelector(".page-builder");
  let el = builder?.querySelector<HTMLElement>(`.${TAG}`) ?? null;
  if (!(node && builder)) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("span");
    el.className = TAG;
    builder.append(el);
  }
  const box = node.getBoundingClientRect();
  const main = document
    .querySelector(".page-builder__main")
    ?.getBoundingClientRect();
  el.textContent = label;
  el.style.left = `${Math.max(box.left, main?.left ?? 0)}px`;
  el.style.top = `${Math.max(box.top, main?.top ?? 0)}px`;
};

/**
 * The canvas shows sections as Framer does: an outline and its name on the
 * one under the pointer, and a firmer one on the one selected, which is
 * scrolled to when it is picked somewhere else (Layers, or just added).
 */
export const useSectionCanvasMarks = (
  given: PageContentSection[] | undefined,
  pick: SectionPick | null
) => {
  const sections = given ?? NO_SECTIONS;
  const frame = useRef(0);
  useEffect(() => {
    const section = pick ? sections.find((s) => s.id === pick.id) : null;
    if (!section) {
      clear(PICKED);
      return;
    }
    // After the canvas draws it (a section just added isn't there yet).
    const id = requestAnimationFrame(() => {
      const node = sectionNode(
        document.querySelector(".page-builder__screen"),
        section
      );
      mark(node, PICKED);
      const box = node?.getBoundingClientRect();
      if (box && (box.bottom < 0 || box.top > window.innerHeight)) {
        node?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [pick, sections]);
  useEffect(() => {
    // A scroll moves the page under a still pointer: the marks would lie.
    const main = document.querySelector(".page-builder__main");
    const off = () => {
      clear(HOVER);
      tag(null, "");
    };
    main?.addEventListener("scroll", off, { passive: true });
    return () => {
      main?.removeEventListener("scroll", off);
      off();
      clear(PICKED);
    };
  }, []);
  return {
    leave: () => {
      cancelAnimationFrame(frame.current);
      clear(HOVER);
      tag(null, "");
    },
    move: (event: PointerEvent<HTMLElement>) => {
      const { clientX, clientY, currentTarget } = event;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const section = sectionAtPoint(
          currentTarget,
          sections,
          clientX,
          clientY
        );
        const node = section ? sectionNode(currentTarget, section) : null;
        mark(node, HOVER);
        tag(node, section ? sectionLabel(section) : "");
      });
    },
  };
};
