import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import { resetBoxAt, withStyleAt } from "../../config/pageBreakpointEdit.js";
import {
  splitAtBreakpoint,
  withBreakpointStyles,
} from "../../config/pageBreakpointStyle.js";
import {
  cleanPageDesign,
  type PageDesign,
  pageAt,
} from "../../config/pageDesign.js";

const heading = { ...createConceptElement("text"), fontSize: 48 };
const inner = { ...createConceptElement("button"), text: "Go" };
const stack = {
  ...createConceptElement("group"),
  group: { elements: [inner], gap: 24, layout: "row" as const },
};
const page: PageDesign = {
  boxes: {
    [heading.id]: { height: 100, width: 800, x: 40, y: 40 },
    [stack.id]: { height: 80, width: 800, x: 40, y: 200 },
  },
  concept: { ...createConcept(), elements: [heading, stack] },
  height: 600,
  version: 1,
  width: 1000,
};

it("draws a phone's own type size and stack, leaving desktop as it was", () => {
  let next = withStyleAt(page, "phone", heading.id, { fontSize: 28 });
  next = withStyleAt(next, "phone", stack.id, {
    stack: { gap: 8, layout: "column" },
  });
  next = withStyleAt(next, "phone", inner.id, { paddingX: 4 });
  const clean = cleanPageDesign(next) as PageDesign;
  const phone = pageAt(clean, "phone").concept.elements;
  expect(phone[0]?.fontSize).toBe(28);
  expect(phone[1]?.group).toMatchObject({ gap: 8, layout: "column" });
  expect(phone[1]?.group?.elements[0]?.paddingX).toBe(4);
  // Tablet and desktop keep desktop's.
  expect(pageAt(clean, "tablet").concept.elements[0]?.fontSize).toBe(48);
  expect(clean.concept.elements[0]?.fontSize).toBe(48);
  expect(clean.concept.elements[1]?.group).toMatchObject({
    gap: 24,
    layout: "row",
  });
});

it("keeps only the sizes a breakpoint may set, cleaned, for layers that exist", () => {
  const raw = {
    ...page,
    breakpoints: {
      phone: {
        boxes: {},
        height: null,
        hidden: [],
        styles: {
          gone: { fontSize: 20 },
          [heading.id]: { color: "#f00", fontSize: 500, text: "Hi" },
          [stack.id]: { stack: { elements: [], gap: 12, layout: "sideways" } },
        },
      },
    },
  };
  const styles = cleanPageDesign(raw)?.breakpoints?.phone?.styles;
  expect(Object.keys(styles ?? {})).toEqual([heading.id, stack.id]);
  expect(styles?.[heading.id]).toEqual({ fontSize: 72 });
  expect(styles?.[stack.id]).toEqual({ stack: { gap: 12 } });
});

it("splits a change at a breakpoint into its own sizes and shared words", () => {
  const { element, styles } = splitAtBreakpoint(
    heading,
    {},
    {
      fontSize: 30,
      text: "New words",
    }
  );
  expect(styles).toEqual({ [heading.id]: { fontSize: 30 } });
  expect(element).toMatchObject({ fontSize: 48, text: "New words" });
  // Back to desktop's value clears the breakpoint's own.
  expect(splitAtBreakpoint(heading, styles, { fontSize: 48 }).styles).toEqual(
    {}
  );
  const grouped = splitAtBreakpoint(
    stack,
    {},
    {
      group: { ...stack.group, gap: 4 },
    }
  );
  expect(grouped.styles).toEqual({ [stack.id]: { stack: { gap: 4 } } });
  expect(grouped.element.group?.gap).toBe(24);
});

it("matches desktop again, box and sizes", () => {
  const styled = withStyleAt(page, "phone", heading.id, { fontSize: 28 });
  const reset = resetBoxAt(styled, "phone", heading.id);
  expect(pageAt(reset, "phone").concept.elements[0]?.fontSize).toBe(48);
});

it("changes a stack at phone without copying its layers' phone sizes to desktop", () => {
  const styles = { [inner.id]: { paddingX: 4 } };
  const [shown] = withBreakpointStyles([stack], styles);
  const split = splitAtBreakpoint(stack, styles, {
    group: { ...(shown?.group ?? stack.group), gap: 4 },
  });
  expect(split.element.group?.elements[0]?.paddingX).toBe(inner.paddingX);
  expect(split.styles).toEqual({
    ...styles,
    [stack.id]: { stack: { gap: 4 } },
  });
});

const words = { ...createConceptElement("text"), fontSize: 30, text: "Old" };
const panel = {
  ...createConceptElement("panel"),
  slots: { body: { elements: [words] } },
};
const phoneStyles = { [words.id]: { fontSize: 12 } };

it("edits a card's or panel's layers at phone without baking phone sizes into desktop", () => {
  const [shown] = withBreakpointStyles([panel], phoneStyles);
  const shownWords = shown?.slots?.body?.elements[0];
  // The panel's own list edits its body's words, then their size.
  const typed = splitAtBreakpoint(panel, phoneStyles, {
    slots: {
      body: { elements: [{ ...(shownWords ?? words), text: "New" }] },
    },
  });
  const desktopWords = typed.element.slots?.body?.elements[0];
  expect(desktopWords).toMatchObject({ fontSize: 30, text: "New" });
  expect(typed.styles).toEqual(phoneStyles);
  const sized = splitAtBreakpoint(panel, phoneStyles, {
    slots: {
      body: { elements: [{ ...(shownWords ?? words), fontSize: 20 }] },
    },
  });
  expect(sized.element.slots?.body?.elements[0]?.fontSize).toBe(30);
  expect(sized.styles[words.id]).toEqual({ fontSize: 20 });
});

it("clears at phone what desktop sets, and keeps it cleared", () => {
  const filled = {
    ...inner,
    layoutItem: { width: { mode: "fill" as const } },
  };
  const { styles } = splitAtBreakpoint(filled, {}, { layoutItem: undefined });
  expect(styles).toEqual({ [filled.id]: { layoutItem: null } });
  const saved = cleanPageDesign({
    ...page,
    breakpoints: { phone: { boxes: {}, height: null, hidden: [], styles } },
    concept: {
      ...page.concept,
      elements: [heading, { ...stack, group: { elements: [filled] } }],
    },
  }) as PageDesign;
  const [, phoneStack] = pageAt(saved, "phone").concept.elements;
  expect(phoneStack?.group?.elements[0]?.layoutItem).toBeUndefined();
  const [, desktopStack] = saved.concept.elements;
  expect(desktopStack?.group?.elements[0]?.layoutItem).toEqual({
    width: { mode: "fill" },
  });
});

it("keeps clipping and rows with the stack, and a linked style on desktop", () => {
  const clipped = splitAtBreakpoint(
    stack,
    {},
    {
      group: { ...stack.group, clip: true, rows: 3 },
    }
  );
  expect(clipped.styles[stack.id]).toEqual({ stack: { clip: true, rows: 3 } });
  expect(clipped.element.group?.clip).toBeUndefined();
  const linked = splitAtBreakpoint(
    heading,
    { [heading.id]: { fontSize: 20 } },
    { fontSize: 36, styleId: "kit-h1" },
    true
  );
  expect(linked.element).toMatchObject({ fontSize: 36, styleId: "kit-h1" });
  expect(linked.styles).toEqual({});
});
