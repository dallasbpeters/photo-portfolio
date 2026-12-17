import { strFromU8, unzipSync } from "fflate";
import {
  type Ctx,
  familyOf,
  type Holder,
  holderOf,
  type Part,
  type PptxBox,
  type PptxDeck,
  type PptxElement,
  type PptxPicture,
  type PptxSlide,
} from "./pptxModel";
import { fillIn, shapeOf } from "./pptxShapes";
import { type Shown, textOf } from "./pptxText";
import {
  at,
  attr,
  type ColorMap,
  colorIn,
  DEFAULT_MAP,
  kid,
  kids,
  num,
  parseXml,
  themeOf,
} from "./pptxXml";

/**
 * A PowerPoint file (.pptx) or template (.potx) read into plain slides: each
 * with its background, and its words, shapes and pictures in the order they
 * stack. Sizes are PowerPoint's own units (EMU, 914400 to the inch).
 *
 * A slide is drawn over its layout, and the layout over its master, so each
 * slide here carries their shapes too. A template that has no slides gives
 * one slide for each of its layouts, with a word where each placeholder is.
 *
 * Charts, tables, and shapes with no plain equal are left out and counted.
 */

type Place = (box: PptxBox) => PptxBox;

const TURN = 60_000;
const PICTURES = /\.(png|jpe?g|gif|webp|svg)$/i;
const NO_SHOW = new Set(["dt", "ftr", "hdr", "sldNum"]);

/** A path inside the file, from the folder of the part that names it. */
const pathFrom = (dir: string, target: string): string => {
  if (target.startsWith("/")) {
    return target.slice(1);
  }
  const out = dir ? dir.split("/") : [];
  for (const step of target.split("/")) {
    if (step === "..") {
      out.pop();
    } else if (step !== ".") {
      out.push(step);
    }
  }
  return out.join("/");
};

const partOf = (
  files: Record<string, Uint8Array>,
  path: string
): Part | null => {
  const bytes = files[path];
  if (!bytes) {
    return null;
  }
  const cut = path.lastIndexOf("/");
  const dir = cut < 0 ? "" : path.slice(0, cut);
  const name = path.slice(cut + 1);
  const relBytes = files[`${dir ? `${dir}/` : ""}_rels/${name}.rels`];
  const rels = new Map<string, { target: string; type: string }>();
  if (relBytes) {
    for (const rel of kids(parseXml(strFromU8(relBytes)).documentElement)) {
      const id = attr(rel, "Id");
      if (id && attr(rel, "TargetMode") !== "External") {
        rels.set(id, {
          target: pathFrom(dir, attr(rel, "Target") ?? ""),
          type: attr(rel, "Type") ?? "",
        });
      }
    }
  }
  return { dir, doc: parseXml(strFromU8(bytes)), rels };
};

/** The part another one names by the kind of its link: its layout, its theme. */
const linked = (
  files: Record<string, Uint8Array>,
  part: Part | null,
  kind: string
): Part | null => {
  for (const rel of part?.rels.values() ?? []) {
    if (rel.type.endsWith(`/${kind}`)) {
      return partOf(files, rel.target);
    }
  }
  return null;
};

const treeOf = (part: Part) => at(part.doc.documentElement, "cSld", "spTree");

/** The placeholder a slide's one fills, in its layout or master. */
const sameHolder = (part: Part | undefined, ph: Holder): Element | null => {
  const all = kids(part ? treeOf(part) : null, "sp").flatMap((sp) => {
    const own = holderOf(sp);
    return own ? [{ own, sp }] : [];
  });
  const found =
    (ph.idx === null ? undefined : all.find(({ own }) => own.idx === ph.idx)) ??
    all.find(({ own }) => own.type === ph.type) ??
    all.find(({ own }) => familyOf(own.type) === familyOf(ph.type));
  return found?.sp ?? null;
};

const boxOf = (xfrm: Element | null): PptxBox | null => {
  const off = kid(xfrm, "off");
  const ext = kid(xfrm, "ext");
  if (!(off && ext)) {
    return null;
  }
  return {
    height: num(ext, "cy") ?? 0,
    width: num(ext, "cx") ?? 0,
    x: num(off, "x") ?? 0,
    y: num(off, "y") ?? 0,
  };
};

const turnOf = (xfrm: Element | null) =>
  Math.round((num(xfrm, "rot") ?? 0) / TURN);

const pictureOf = (
  el: Element,
  part: Part,
  box: PptxBox,
  rotation: number,
  ctx: Ctx
): PptxPicture | null => {
  const id = attr(at(el, "blipFill", "blip"), "embed");
  const path = id ? part.rels.get(id)?.target : undefined;
  if (!(path && PICTURES.test(path) && ctx.deck.files[path])) {
    ctx.deck.skipped += 1;
    return null;
  }
  return { box, kind: "picture", path, rotation };
};

/** One shape of a slide: its drawn part, then its words. */
const shapeParts = (
  el: Element,
  part: Part,
  place: Place,
  shown: Shown,
  ctx: Ctx
): PptxElement[] => {
  const ph = holderOf(el);
  if (ph && (shown === "decor" || NO_SHOW.has(ph.type))) {
    return [];
  }
  // A placeholder with no place of its own sits where its layout puts it.
  const above = ph
    ? ctx.parts
        .slice(ctx.parts.indexOf(part) + 1)
        .map((one) => sameHolder(one, ph))
    : [];
  const xfrm =
    [el, ...above]
      .map((one) => at(one, "spPr", "xfrm"))
      .find((one) => boxOf(one)) ?? null;
  const raw = boxOf(xfrm);
  if (!raw) {
    return [];
  }
  const box = place(raw);
  const rotation = turnOf(xfrm);
  if (el.localName === "pic") {
    const picture = pictureOf(el, part, box, rotation, ctx);
    return picture ? [picture] : [];
  }
  const out: PptxElement[] = [];
  const blip = attr(at(el, "spPr", "blipFill", "blip"), "embed");
  const filled = blip ? part.rels.get(blip)?.target : undefined;
  if (filled && PICTURES.test(filled) && ctx.deck.files[filled]) {
    out.push({ box, kind: "picture", path: filled, rotation });
  } else {
    const shape = shapeOf(el, box, rotation, ctx);
    if (shape) {
      out.push(shape);
    }
  }
  const text = textOf({
    above,
    box,
    defaults: ctx.defaults,
    el,
    map: ctx.map,
    master: ctx.parts.at(-1)?.doc.documentElement ?? null,
    ph,
    rotation,
    shown,
    theme: ctx.theme,
  });
  if (text) {
    out.push(text);
  }
  return out;
};

/** Where a group's children sit: its own box, scaled from theirs. */
const groupPlace = (group: Element, place: Place): Place => {
  const xfrm = at(group, "grpSpPr", "xfrm");
  const box = boxOf(xfrm);
  const from = {
    height: num(kid(xfrm, "chExt"), "cy") ?? box?.height ?? 0,
    width: num(kid(xfrm, "chExt"), "cx") ?? box?.width ?? 0,
    x: num(kid(xfrm, "chOff"), "x") ?? box?.x ?? 0,
    y: num(kid(xfrm, "chOff"), "y") ?? box?.y ?? 0,
  };
  if (!(box && from.width && from.height)) {
    return place;
  }
  const [kx, ky] = [box.width / from.width, box.height / from.height];
  return (inner) =>
    place({
      height: inner.height * ky,
      width: inner.width * kx,
      x: box.x + (inner.x - from.x) * kx,
      y: box.y + (inner.y - from.y) * ky,
    });
};

const walk = (
  tree: Element | null,
  part: Part,
  place: Place,
  shown: Shown,
  ctx: Ctx
): PptxElement[] =>
  kids(tree).flatMap((el): PptxElement[] => {
    if (attr(kid(kids(el)[0], "cNvPr"), "hidden") === "1") {
      return [];
    }
    if (el.localName === "grpSp") {
      return walk(el, part, groupPlace(el, place), shown, ctx);
    }
    if (el.localName === "AlternateContent") {
      // Something newer than plain shapes, with a plain copy of it kept.
      return walk(kid(el, "Fallback"), part, place, shown, ctx);
    }
    if (el.localName === "graphicFrame") {
      ctx.deck.skipped += 1;
      return [];
    }
    return ["sp", "pic", "cxnSp"].includes(el.localName)
      ? shapeParts(el, part, place, shown, ctx)
      : [];
  });

/** The background: the slide's own, else its layout's, else its master's. */
const backgroundOf = (ctx: Ctx, slide: PptxSlide) => {
  for (const part of ctx.parts) {
    const bg = at(part.doc.documentElement, "cSld", "bg");
    const pr = kid(bg, "bgPr");
    const id = attr(at(pr, "blipFill", "blip"), "embed");
    const path = id ? part.rels.get(id)?.target : undefined;
    if (path && PICTURES.test(path) && ctx.deck.files[path]) {
      slide.elements.push({
        box: { height: ctx.deck.height, width: ctx.deck.width, x: 0, y: 0 },
        kind: "picture",
        path,
        rotation: 0,
      });
      return;
    }
    const color =
      fillIn(pr, ctx) ?? colorIn(kid(bg, "bgRef"), ctx.theme, ctx.map);
    if (color) {
      slide.background = color;
      return;
    }
  }
};

const slideOf = (deck: PptxDeck, ctx: Ctx, at0: number): PptxSlide => {
  const [own, ...over] = ctx.parts;
  const root = own?.doc.documentElement;
  const slide: PptxSlide = {
    background: "#ffffff",
    elements: [],
    name: attr(kid(root, "cSld"), "name") || `Slide ${at0 + 1}`,
  };
  backgroundOf(ctx, slide);
  const same: Place = (box) => box;
  // The master's shapes, then the layout's, unless one above hides them.
  let hidden = attr(root, "showMasterSp") === "0";
  const under: PptxElement[][] = [];
  const { skipped } = deck;
  for (const part of over) {
    if (hidden) {
      break;
    }
    under.unshift(walk(treeOf(part), part, same, "decor", ctx));
    hidden = attr(part.doc.documentElement, "showMasterSp") === "0";
  }
  slide.elements.push(...under.flat());
  // What the template can't give is counted once, not on every slide.
  if (at0 > 0) {
    deck.skipped = skipped;
  }
  if (own) {
    const shown: Shown = deck.fromLayouts ? "layout" : "slide";
    slide.elements.push(...walk(treeOf(own), own, same, shown, ctx));
  }
  const title = slide.elements.find(
    (el) => el.kind === "text" && el.own && familyOf(el.role ?? "") === "title"
  );
  if (!deck.fromLayouts && title?.kind === "text") {
    const words = title.paragraphs
      .flatMap((p) => p.runs.map((r) => r.text))
      .join("")
      .trim();
    slide.name = words.slice(0, 80) || slide.name;
  }
  return slide;
};

const unzipped = (bytes: Uint8Array): Record<string, Uint8Array> => {
  try {
    return unzipSync(bytes);
  } catch (cause) {
    throw new Error("That file isn't a PowerPoint file (.pptx or .potx).", {
      cause,
    });
  }
};

/** The file's own links, which name its main part. */
const rootOf = (files: Record<string, Uint8Array>): Part => {
  const root: Part = {
    dir: "",
    doc: parseXml("<a/>"),
    rels: new Map(),
  };
  const rootRels: Uint8Array | undefined = files["_rels/.rels"];
  if (rootRels) {
    for (const rel of kids(parseXml(strFromU8(rootRels)).documentElement)) {
      root.rels.set(attr(rel, "Id") ?? "", {
        target: pathFrom("", attr(rel, "Target") ?? ""),
        type: attr(rel, "Type") ?? "",
      });
    }
  }
  return root;
};

/** The parts a list in this one names, in its order: its slides, its layouts. */
const listed = (
  files: Record<string, Uint8Array>,
  part: Part,
  list: string
): Part[] =>
  kids(kid(part.doc.documentElement, list)).flatMap((entry) => {
    // An entry has a plain id of its own too: the link is the prefixed one.
    const id = [...entry.attributes].find(
      (one) => one.localName === "id" && one.namespaceURI
    )?.value;
    const target = id ? part.rels.get(id)?.target : undefined;
    const found = target ? partOf(files, target) : null;
    return found ? [found] : [];
  });

/** What a slide is read with: its theme, and its names for the colors. */
const ctxOf = (
  deck: PptxDeck,
  defaults: Element | null,
  parts: Part[]
): Ctx => {
  const master = parts.at(-1) ?? null;
  const override = parts
    .map((part) =>
      at(part.doc.documentElement, "clrMapOvr", "overrideClrMapping")
    )
    .find((one) => one !== null);
  const named = override ?? kid(master?.doc.documentElement, "clrMap");
  const map: ColorMap = { ...DEFAULT_MAP };
  for (const one of named?.attributes ?? []) {
    map[one.localName] = one.value;
  }
  const theme = themeOf(linked(deck.files, master, "theme")?.doc ?? null);
  return { deck, defaults, map, parts, theme };
};

/** A PowerPoint file's bytes, read into plain slides. */
export const readPptx = (bytes: Uint8Array): PptxDeck => {
  const files = unzipped(bytes);
  const main =
    linked(files, rootOf(files), "officeDocument") ??
    partOf(files, "ppt/presentation.xml");
  const top = main?.doc.documentElement;
  const size = kid(top, "sldSz");
  if (!(main && top && size)) {
    throw new Error("That file isn't a PowerPoint file (.pptx or .potx).");
  }
  const deck: PptxDeck = {
    files,
    fromLayouts: false,
    height: num(size, "cy") ?? 6_858_000,
    skipped: 0,
    slides: [],
    width: num(size, "cx") ?? 12_192_000,
  };
  const defaults = kid(top, "defaultTextStyle");
  const chains: Part[][] = listed(files, main, "sldIdLst").map((slide) => {
    const layout = linked(files, slide, "slideLayout");
    const master = linked(files, layout, "slideMaster");
    return [slide, layout, master].filter((p): p is Part => p !== null);
  });
  if (chains.length === 0) {
    deck.fromLayouts = true;
    for (const master of listed(files, main, "sldMasterIdLst")) {
      for (const layout of listed(files, master, "sldLayoutIdLst")) {
        chains.push([layout, master]);
      }
    }
  }
  deck.slides = chains.map((parts, at0) =>
    slideOf(deck, ctxOf(deck, defaults, parts), at0)
  );
  if (deck.slides.length === 0) {
    throw new Error("That PowerPoint file has no slides or layouts in it.");
  }
  return deck;
};
