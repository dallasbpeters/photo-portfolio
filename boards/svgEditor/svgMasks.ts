/**
 * Opacity masks through the SVG editor.
 *
 * paper.js draws clip paths (a clipped group) but has no `<mask>`: importing
 * one drops it, and the masked shapes come out unmasked. So a mask is turned
 * into plain groups the editor can hold, named so they come back:
 *
 *   <g id="svgedit-mask-N">
 *     <g id="svgedit-mask-src-N">  the mask's own shapes  </g>
 *     <g id="svgedit-mask-body-N"> what the mask applied to </g>
 *   </g>
 *
 * and on the way out each such group becomes a `<mask>` in `<defs>` again,
 * with the body pointing at it. paper.js keeps an element's id as the item's
 * name and writes the name back as the id, which is what carries these.
 */

import { restoreGroupMarks } from "./svgTidy";

const SVG_NS = "http://www.w3.org/2000/svg";
export const MASK_PREFIX = "svgedit-mask-";
export const MASK_SOURCE_PREFIX = "svgedit-mask-src-";
export const MASK_BODY_PREFIX = "svgedit-mask-body-";
const MASK_URL = /^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/;

const parse = (svg: string): Document =>
  new DOMParser().parseFromString(svg, "image/svg+xml");

const serialize = (doc: Document): string =>
  new XMLSerializer().serializeToString(doc);

/** The `id` a `mask="url(#id)"` (attribute or style) points at, if any. */
const maskRef = (el: Element): string | null => {
  const attr = el.getAttribute("mask");
  const fromStyle = (el.getAttribute("style") ?? "")
    .split(";")
    .map((part) => part.split(":"))
    .find(([key]) => key?.trim() === "mask")?.[1];
  const value = (attr ?? fromStyle ?? "").trim();
  return MASK_URL.exec(value)?.[1] ?? null;
};

const dropMaskRef = (el: Element) => {
  el.removeAttribute("mask");
  const style = el.getAttribute("style");
  if (style) {
    const kept = style
      .split(";")
      .filter((part) => part.split(":")[0]?.trim() !== "mask")
      .join(";");
    if (kept.trim()) {
      el.setAttribute("style", kept);
    } else {
      el.removeAttribute("style");
    }
  }
};

const group = (doc: Document, id: string): Element => {
  const g = doc.createElementNS(SVG_NS, "g");
  g.setAttribute("id", id);
  return g;
};

/** Every `<mask>` use turned into named groups the editor keeps. */
export const masksToGroups = (saved: string): string => {
  // Groups made in the editor come back as groups (svgTidy writes them).
  const svg = restoreGroupMarks(saved);
  const doc = parse(svg);
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  let n = 0;
  for (const el of Array.from(doc.querySelectorAll("[mask], [style*=mask]"))) {
    const id = maskRef(el);
    const mask = id ? doc.getElementById(id) : null;
    if (!(mask && mask.localName === "mask")) {
      continue;
    }
    n += 1;
    const wrapper = group(doc, `${MASK_PREFIX}${n}`);
    const source = group(doc, `${MASK_SOURCE_PREFIX}${n}`);
    const body = group(doc, `${MASK_BODY_PREFIX}${n}`);
    for (const child of Array.from(mask.childNodes)) {
      source.append(child.cloneNode(true));
    }
    el.replaceWith(wrapper);
    dropMaskRef(el);
    body.append(el);
    wrapper.append(source, body);
  }
  // Masks are now inline; the definitions would only be orphans.
  for (const mask of Array.from(doc.querySelectorAll("mask"))) {
    mask.remove();
  }
  return serialize(doc);
};

const defsOf = (doc: Document): Element => {
  const root = doc.documentElement;
  const existing = Array.from(root.children).find(
    (child) => child.localName === "defs"
  );
  if (existing) {
    return existing;
  }
  const defs = doc.createElementNS(SVG_NS, "defs");
  root.prepend(defs);
  return defs;
};

/** The named groups turned back into `<mask>` elements. */
export const groupsToMasks = (svg: string): string => {
  const doc = parse(svg);
  if (doc.querySelector("parsererror")) {
    return svg;
  }
  const wrappers = Array.from(doc.querySelectorAll("g[id]")).filter(
    (g) =>
      g.id.startsWith(MASK_PREFIX) &&
      !g.id.startsWith(MASK_SOURCE_PREFIX) &&
      !g.id.startsWith(MASK_BODY_PREFIX)
  );
  // Innermost first, so a mask inside a mask is rewritten before its parent.
  wrappers.reverse();
  let n = 0;
  for (const wrapper of wrappers) {
    const children = Array.from(wrapper.children);
    const source = children.find((c) => c.id.startsWith(MASK_SOURCE_PREFIX));
    const body = children.find((c) => c.id.startsWith(MASK_BODY_PREFIX));
    if (!(source && body)) {
      continue;
    }
    n += 1;
    const maskId = `mask-${n}`;
    const mask = doc.createElementNS(SVG_NS, "mask");
    mask.setAttribute("id", maskId);
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    // The editor shows a mask's shapes faded; their real opacity is kept on
    // the group as data and restored before export (see engine).
    for (const child of Array.from(source.childNodes)) {
      mask.append(child);
    }
    defsOf(doc).append(mask);
    // One masked shape takes the mask itself; several keep their group.
    const only = body.children.length === 1 ? body.children[0] : null;
    const target = only ?? body;
    if (!only) {
      body.removeAttribute("id");
    }
    target.setAttribute("mask", `url(#${maskId})`);
    wrapper.replaceWith(target);
  }
  return serialize(doc);
};
