import { useEffect, useMemo, useRef, useState } from "react";
import type { PageCms } from "../../../config/cmsBinding.js";
import { createStatefulComponent } from "../../../config/componentStates.js";
import {
  createConcept,
  createConceptElement,
} from "../../../config/conceptDefaults.js";
import {
  fitsAtDepth,
  groupAbove,
  moveIntoGroupAbove,
  wrapInGroup,
} from "../../../config/conceptGroups.js";
import {
  everyElement,
  MAX_SLOT_ELEMENTS,
  mapChildren,
} from "../../../config/conceptSlots.js";
import {
  addStepAfter,
  freshIds,
  removeStep,
  stepsOf,
  withStep,
} from "../../../config/conceptSteps.js";
import {
  applyConceptStyles,
  fromStyle,
  withOverrides,
} from "../../../config/conceptStyle.js";
import type { KitShader } from "../../../config/kitShaders.js";
import { withBoxesAt } from "../../../config/pageBreakpointEdit.js";
import {
  copyLayers,
  type LayerClip,
  pasteLayers,
} from "../../../config/pageClipboard.js";
import {
  boxOf,
  cleanPageDesign,
  type PageBox,
  type PageDesign,
  pageAt,
  pageDesignOf,
} from "../../../config/pageDesign.js";
import {
  type DropPosition,
  movePageLayer,
  ungroupPageLayer,
} from "../../../config/pageLayerMove.js";
import type { Breakpoint } from "../../../config/pageRoute.js";
import {
  MAX_CONCEPT_ELEMENTS,
  type ReviewConceptElement,
  type ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";
import { useKitCanvasComponents } from "../../components/admin/ReviewCanvasComponents";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ungroupPlacement } from "./groupChildBoxes";
import { withLiveComponents } from "./liveComponents";
import { breakpointActions, patchAtBreakpoint } from "./pageBreakpointActions";

/** What ⌘C took, kept while the board is open so it pastes onto any page. */
let clipboard: LayerClip | null = null;

import type { LibraryPlacement } from "./pageLibraryDrag";

const createPageElement = (
  value: string,
  kind: ReviewConceptElementKind,
  doc: Parameters<typeof createConceptElement>[1]
) =>
  value === "stateful-component"
    ? createStatefulComponent(doc)
    : createConceptElement(kind, doc);

function insertionBox(
  page: PageDesign,
  element: ReviewConceptElement,
  count: number,
  placement?: LibraryPlacement
): PageBox {
  const component = element.canvasComponent;
  let width = Math.min(360, page.width - 48);
  let height = element.kind === "navbar" ? 80 : 240;
  if (element.kind === "navbar" || element.kind === "table") {
    width = page.width - 48;
  }
  if (component) {
    const scale = Math.min(
      1,
      (page.width - 48) / component.width,
      (page.height - 48) / component.height
    );
    width = component.width * scale;
    height = component.height * scale;
  }
  const nextBox = {
    height: Math.min(height, page.height - 48),
    width,
    x: 24,
    y: Math.min(24 + count * 48, Math.max(0, page.height - height - 24)),
  };
  if (placement) {
    nextBox.x = Math.max(0, Math.min(placement.x, page.width - nextBox.width));
    nextBox.y = Math.max(
      0,
      Math.min(placement.y, page.height - nextBox.height)
    );
  }
  return nextBox;
}

export const usePageCanvas = (
  frame: BoardItem,
  onChange: (page: PageDesign) => void
) => {
  const brand = useActiveBrand();
  const [initial] = useState<PageDesign>(() => ({
    boxes: {},
    concept: {
      ...createConcept(brand?.kit?.resolvedDoc),
      elements: [],
      title: frame.body || "Page",
    },
    height: Math.max(200, Math.min(12_000, Math.round(frame.height * 2))),
    kitId: brand?.kit?.id ?? null,
    version: 1,
    width: Math.max(320, Math.min(4096, Math.round(frame.width * 2))),
  }));
  // The active kit may finish loading after the frame editor has opened.
  // Only unsaved frames follow it; a saved frame owns its kit choice.
  const page = pageDesignOf(frame.config) ?? {
    ...initial,
    kitId: brand?.kit?.id ?? null,
  };
  const { data: canvasComponents = [], error: canvasError } =
    useKitCanvasComponents(page.kitId);
  const kit = brand?.kits.find((k) => k.id === page.kitId) ?? null;
  const doc = kit?.resolvedDoc;
  const concept = useMemo(
    () =>
      applyConceptStyles([page.concept], doc?.componentStyles ?? [])[0] ??
      page.concept,
    [page.concept, doc]
  );
  const resolved = { ...page, concept };
  const [index, setIndex] = useState(0);
  const [selected, setPrimary] = useState<string | null>(null);
  // Further root layers selected with shift or a marquee, beside `selected`.
  const [others, setOthers] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>("desktop");
  const narrow = breakpoint === "desktop" ? null : breakpoint;
  /** The page as it is laid out at the breakpoint being edited. */
  const layout = narrow ? pageAt(resolved, narrow) : resolved;
  const steps = stepsOf(concept);
  const at = Math.min(index, steps.length - 1);
  const step = steps[at];
  const elements = step?.elements ?? [];
  const all = everyElement(elements);
  // At tablet or phone the selected layer is shown with that width's sizes.
  const element =
    (narrow
      ? everyElement(stepsOf(layout.concept)[at]?.elements ?? [])
      : all
    ).find((e) => e.id === selected) ?? all.find((e) => e.id === selected);
  const isRoot = (id: string) => elements.some((el) => el.id === id);
  const selection = selected
    ? [selected, ...others.filter((id) => id !== selected && isRoot(id))]
    : [];
  const setSelected = (id: string | null) => {
    setPrimary(id);
    setOthers([]);
  };
  /** Root layers only; new copies may not be in `elements` yet. */
  const selectMany = (ids: string[]) => {
    setPrimary(ids[0] ?? null);
    setOthers(ids.slice(1));
  };
  /** Shift-click: add a root layer to the selection, or take it out. */
  const toggleSelected = (id: string) => {
    if (!isRoot(id)) {
      return;
    }
    const roots = selection.filter(isRoot);
    selectMany(
      roots.includes(id) ? roots.filter((item) => item !== id) : [...roots, id]
    );
  };
  const rootIndex = elements.findIndex((e) => e.id === selected);
  const box =
    element && rootIndex >= 0 ? boxOf(page, element.id, rootIndex) : null;
  const write = (next: PageDesign) => {
    const clean = cleanPageDesign(next);
    if (clean) {
      onChange(clean);
    }
  };
  // Components placed before their states were added take them now, once
  // for each list of the kit's components that loads.
  const synced = useRef<unknown>(null);
  useEffect(() => {
    if (synced.current === canvasComponents) {
      return;
    }
    synced.current = canvasComponents;
    const live = withLiveComponents(concept, canvasComponents);
    if (live !== concept) {
      write({ ...resolved, concept: live });
    }
  });
  const setElements = (next: ReviewConceptElement[]) => {
    if (step) {
      write({
        ...resolved,
        concept: withStep(concept, at, { ...step, elements: next }),
      });
    }
  };
  const patchElement = (
    patch: Partial<ReviewConceptElement>,
    followStyle = false,
    targetId = selected
  ) => {
    // Tablet and phone keep their own sizes and stacks; the rest is shared.
    const split = patchAtBreakpoint(
      resolved,
      narrow,
      all,
      targetId,
      patch,
      followStyle
    );
    const change = (e: ReviewConceptElement): ReviewConceptElement => {
      const own = followStyle ? split.shared : withOverrides(e, split.shared);
      return mapChildren(e.id === targetId ? { ...e, ...own } : e, change);
    };
    const next = { ...step, elements: elements.map(change) };
    write({ ...split.page, concept: withStep(concept, at, next) });
  };
  const removeSelected = () => {
    if (!selected) {
      return;
    }
    if (selection.length > 1) {
      setElements(elements.filter((item) => !selection.includes(item.id)));
      setSelected(null);
      return;
    }
    const keep = (item: ReviewConceptElement) => item.id !== selected;
    if (rootIndex >= 0) {
      setElements(elements.filter(keep));
      setSelected(null);
      return;
    }
    for (const parent of all) {
      const slot = Object.entries(parent.slots ?? {}).find(([, value]) =>
        value.elements.some((item) => item.id === selected)
      );
      if (slot) {
        const [name, value] = slot;
        patchElement(
          {
            slots: {
              ...parent.slots,
              [name]: { ...value, elements: value.elements.filter(keep) },
            },
          },
          false,
          parent.id
        );
        setSelected(parent.id);
        return;
      }
      if (parent.group?.elements.some((item) => item.id === selected)) {
        patchElement(
          {
            group: {
              ...parent.group,
              elements: parent.group.elements.filter(keep),
            },
          },
          false,
          parent.id
        );
        setSelected(parent.id);
        return;
      }
    }
  };
  const canGroup = Boolean(element && box && fitsAtDepth(element, 1));
  const above = elements[groupAbove(elements, rootIndex)];
  const elementsForGrouping = () =>
    elements.map((el) =>
      el.id === selected &&
      box &&
      (el.kind === "canvas" || el.kind === "shader" || el.kind === "framer")
        ? { ...el, canvasSize: { height: box.height, width: box.width } }
        : el
    );
  const groupSelected = () => {
    if (!(step && box && canGroup)) {
      return;
    }
    const next = wrapInGroup(elementsForGrouping(), rootIndex, doc);
    const group = next[rootIndex];
    if (!group) {
      return;
    }
    const cell = page.grid?.cells[elements[rootIndex].id];
    write({
      ...resolved,
      ...(cell && page.grid
        ? {
            grid: {
              ...page.grid,
              cells: { ...page.grid.cells, [group.id]: cell },
            },
          }
        : {}),
      boxes: { ...page.boxes, [group.id]: box },
      concept: withStep(concept, at, { ...step, elements: next }),
    });
    setSelected(group.id);
  };
  /** Places boxes at the breakpoint being edited. */
  /** The page's CMS bindings, lists and collection; undefined clears them. */
  const setCms = (cms: PageCms | undefined) => {
    const { cms: _old, ...rest } = resolved;
    write(cms ? { ...rest, cms } : rest);
  };
  const setBoxes = (next: Record<string, PageBox>) =>
    write(
      narrow
        ? withBoxesAt(resolved, narrow, next)
        : { ...resolved, boxes: { ...page.boxes, ...next } }
    );
  const setBox = (id: string, next: PageBox) => setBoxes({ [id]: next });
  const layoutBox =
    narrow && element && rootIndex >= 0
      ? (layout.boxes[element.id] ?? null)
      : box;
  const atBreakpoint = breakpointActions(resolved, narrow, write);
  const add = (
    value: string,
    shader?: KitShader,
    placement?: LibraryPlacement,
    extra?: Partial<ReviewConceptElement>
  ) => {
    if (elements.length >= MAX_CONCEPT_ELEMENTS) {
      return;
    }
    const style = doc?.componentStyles.find((s) => s.id === value);
    const component = canvasComponents.find(
      (item) => `canvas:${item.id}` === value
    );
    const kind = style?.kind ?? (value as ReviewConceptElementKind);
    let next = createPageElement(value, component ? "canvas" : kind, doc);
    if (component) {
      next = { ...next, canvasComponent: component, text: component.name };
    }
    if (shader) {
      next = { ...next, shader, text: shader.name };
    }
    if (style) {
      next = fromStyle(next, style);
    }
    if (extra) {
      next = { ...next, ...extra };
    }
    const nextBox = insertionBox(page, next, elements.length, placement);
    if (step) {
      write({
        ...resolved,
        ...(page.grid && placement?.cell
          ? {
              grid: {
                ...page.grid,
                cells: { ...page.grid.cells, [next.id]: placement.cell },
              },
            }
          : {}),
        boxes: { ...page.boxes, [next.id]: nextBox },
        concept: withStep(concept, at, {
          ...step,
          elements: [...elements, next],
        }),
      });
    }
    setSelected(next.id);
  };
  /** ⌘D: a copy of each selected layer just below and right of it; an
   * ⌥-drag passes where each copy was dropped. */
  const duplicateSelected = (placed?: Record<string, PageBox>) => {
    const sources = elements.filter((el) => selection.includes(el.id));
    if (
      !(step && sources.length) ||
      elements.length + sources.length > MAX_CONCEPT_ELEMENTS
    ) {
      return;
    }
    const offset = 16;
    const next: ReviewConceptElement[] = [];
    const boxes = { ...page.boxes };
    const cells = { ...page.grid?.cells };
    const copies: string[] = [];
    for (const [i, source] of elements.entries()) {
      next.push(source);
      if (!selection.includes(source.id)) {
        continue;
      }
      const copy = freshIds(source);
      const from = boxOf(page, source.id, i);
      const cell = page.grid?.cells[source.id];
      if (cell) {
        cells[copy.id] = cell;
      }
      boxes[copy.id] = placed?.[source.id] ?? {
        ...from,
        x: Math.min(page.width - from.width, from.x + offset),
        y: Math.min(page.height - from.height, from.y + offset),
      };
      next.push(copy);
      copies.push(copy.id);
    }
    write({
      ...resolved,
      boxes,
      concept: withStep(concept, at, { ...step, elements: next }),
      grid: page.grid && { ...page.grid, cells },
    });
    selectMany(copies);
  };
  const copySelected = () => {
    clipboard = copyLayers(page, elements, selection) ?? clipboard;
  };
  const paste = () => {
    const pasted = step && clipboard && pasteLayers(page, elements, clipboard);
    if (!pasted) {
      return;
    }
    write({
      ...resolved,
      boxes: { ...page.boxes, ...pasted.boxes },
      concept: withStep(concept, at, { ...step, elements: pasted.elements }),
    });
    // The next paste steps on from these copies, as Framer's does.
    clipboard = copyLayers(
      { ...page, boxes: pasted.boxes },
      pasted.elements,
      pasted.ids
    );
    selectMany(pasted.ids);
  };
  const addStep = () => {
    const next = addStepAfter(concept, at);
    const copied = stepsOf(next)[at + 1]?.elements ?? [];
    const boxes = { ...page.boxes };
    const cells = { ...page.grid?.cells };
    for (const [i, el] of copied.entries()) {
      const source = page.grid?.cells[elements[i]?.id ?? ""];
      if (source) {
        cells[el.id] = source;
      }
      boxes[el.id] = boxOf(page, elements[i]?.id ?? "", i);
    }
    write({
      ...resolved,
      boxes,
      concept: next,
      grid: page.grid && { ...page.grid, cells },
    });
    setIndex(at + 1);
    setSelected(null);
  };
  const removeState = () => {
    if (at === 0) {
      return;
    }
    write({ ...resolved, concept: removeStep(concept, at) });
    setIndex(at - 1);
    setSelected(null);
    setPlaying(false);
  };
  const reorderLayers = (next: ReviewConceptElement[]) => {
    if (!step) {
      return;
    }
    // Older designs can position a layer by its index. Preserve that box
    // before changing paint order so the layer stays at the same coordinates.
    const boxes = { ...page.boxes };
    for (const [i, el] of elements.entries()) {
      if (next[i]?.id !== el.id) {
        boxes[el.id] ??= boxOf(page, el.id, i);
      }
    }
    write({
      ...resolved,
      boxes,
      concept: withStep(concept, at, { ...step, elements: next }),
    });
    setPlaying(false);
  };
  const ungroupLayer = (id: string) => {
    const group = all.find((item) => item.id === id && item.kind === "group");
    if (!(group && step)) {
      return;
    }
    const next = ungroupPageLayer(elements, id);
    if (next === elements) {
      return;
    }
    const groupIndex = elements.findIndex((item) => item.id === id);
    const groupBox = groupIndex >= 0 ? boxOf(page, id, groupIndex) : undefined;
    write({
      ...resolved,
      ...(groupBox ? ungroupPlacement(page, elements, group, groupBox) : {}),
      concept: withStep(concept, at, { ...step, elements: next }),
    });
    setSelected(group.group?.elements[0]?.id ?? null);
  };
  return {
    add,
    addStep,
    all,
    at,
    atBreakpoint,
    box,
    brand,
    breakpoint,
    canGroup,
    canvasComponents,
    canvasError,
    concept,
    copySelected,
    doc,
    duplicateSelected,
    element,
    elements,
    groupSelected,
    index,
    layout,
    /** The selected layer's box at the breakpoint being edited. */
    layoutBox,
    moveIntoGroup:
      canGroup &&
      above &&
      (above.group?.elements.length ?? 0) < MAX_SLOT_ELEMENTS
        ? () => {
            setElements(moveIntoGroupAbove(elementsForGrouping(), rootIndex));
            setSelected(above.id);
          }
        : undefined,
    moveLayer: (id: string, target: string, position: DropPosition) => {
      const i = elements.findIndex((el) => el.id === id);
      const next = movePageLayer(
        elements,
        id,
        target,
        position,
        i < 0 ? undefined : boxOf(page, id, i)
      );
      if (next !== elements) {
        reorderLayers(next);
        setSelected(id);
      }
    },
    page,
    paste,
    patchElement,
    playing,
    removeSelected,
    removeState,
    reorderLayers,
    resolved,
    selected,
    selection,
    selectMany,
    setBox,
    setBoxes,
    setBreakpoint,
    setCms,
    setIndex,
    setPlaying,
    setSelected,
    step,
    steps,
    toggleSelected,
    ungroupLayer,
    ungroupSelected: () => {
      if (element?.kind === "group") {
        ungroupLayer(element.id);
      }
    },
    write,
  };
};
