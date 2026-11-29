import type { BrandKitDoc } from "../../../config/brandKit.js";
import {
  NODE_ROLE_LABELS,
  type NodeRole,
} from "../../../config/componentNodes.js";
import {
  brandFaces,
  groupPalette,
  paperAndInk,
} from "../../components/brandGuide/guideModel";
import { style } from "../creative/layoutKit";
import type { DrawingConfig } from "../drawing/drawing";
import type { ComponentLayer, ComponentProp, Draft } from "./model";

/**
 * A first design for each whiteboard node, in the kit's own paper, ink,
 * accent and faces. A starting point the kit then restyles, so a Note node
 * exists without first building one out of layers in a frame.
 *
 * Every slot here is the one its role is built around (ROLE_SLOT), and the
 * main one is a port, so the node wires into Generate from the moment it is
 * placed.
 */

interface Look {
  accent: string;
  body: string | null;
  head: string | null;
  ink: string;
  paper: string;
}

const lookOf = (doc: BrandKitDoc): Look => {
  const { ink, paper } = paperAndInk(doc.palette);
  const faces = brandFaces(doc);
  return {
    accent: groupPalette(doc.palette).brand[0]?.value ?? "#041045",
    body: faces.body?.ref ?? null,
    head: faces.headline?.ref ?? null,
    ink: ink ?? "#16181d",
    paper: paper ?? "#ffffff",
  };
};

/** A placeholder the slot shows until something is dropped or drawn. */
const placeholder = (ink: string, words: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="${ink}" fill-opacity="0.06"/><text x="200" y="156" font-family="sans-serif" font-size="18" fill="${ink}" fill-opacity="0.45" text-anchor="middle">${words}</text></svg>`
  )}`;

const base = {
  body: null,
  config: null,
  fontSize: null,
  imageUrl: null,
  rotation: 0,
  textStyle: null,
  thumbUrl: null,
};

const card = (look: Look, width: number, height: number): ComponentLayer => {
  const config: DrawingConfig = {
    fill: look.paper,
    opacity: 1,
    radius: 6,
    stroke: look.ink,
    strokeWidth: 1,
    tool: "rounded",
  };
  return {
    ...base,
    config: config as unknown as Record<string, unknown>,
    height,
    kind: "drawing",
    lid: "card",
    width,
    x: 0,
    y: 0,
  };
};

const label = (look: Look, words: string, width: number): ComponentLayer => ({
  ...base,
  body: words,
  fontSize: 12,
  height: 18,
  kind: "text",
  lid: "label",
  textStyle: {
    ...style(look.head, look.accent, 700, "left", 1.2),
    letterSpacing: 0.08,
    transform: "uppercase",
  },
  width: width - 32,
  x: 16,
  y: 14,
});

const picture = (
  lid: string,
  look: Look,
  words: string,
  box: { height: number; width: number; y: number }
): ComponentLayer => {
  const url = placeholder(look.ink, words);
  return {
    ...base,
    height: box.height,
    imageUrl: url,
    kind: "reference",
    lid,
    thumbUrl: url,
    width: box.width,
    x: 16,
    y: box.y,
  };
};

const prop = (
  over: Pick<ComponentProp, "field" | "id" | "lid" | "name" | "type"> &
    Partial<ComponentProp>
): ComponentProp => ({ overridable: true, ...over });

const note = (look: Look): Draft => ({
  height: 200,
  layers: [
    card(look, 280, 200),
    label(look, "Note", 280),
    {
      ...base,
      body: "Write here",
      fontSize: 16,
      height: 140,
      kind: "text",
      lid: "body",
      textStyle: style(look.body, look.ink, 400, "left", 1.35),
      width: 248,
      x: 16,
      y: 44,
    },
  ],
  name: "Note",
  placement: { canvas: 1, node: "note" },
  props: [
    prop({
      field: "body",
      id: "label",
      lid: "label",
      name: "Label",
      type: "text",
    }),
    prop({
      field: "body",
      id: "text",
      lid: "body",
      name: "Text",
      port: true,
      slot: "edit",
      type: "text",
    }),
  ],
  width: 280,
});

const image = (look: Look): Draft => ({
  height: 300,
  layers: [
    card(look, 320, 300),
    label(look, "Image", 320),
    picture("picture", look, "Drop a picture", {
      height: 200,
      width: 288,
      y: 44,
    }),
    {
      ...base,
      body: "Caption",
      fontSize: 14,
      height: 36,
      kind: "text",
      lid: "caption",
      textStyle: style(look.body, look.ink, 400, "left", 1.3),
      width: 288,
      x: 16,
      y: 254,
    },
  ],
  name: "Image",
  placement: { canvas: 1, node: "image" },
  props: [
    prop({
      field: "image",
      id: "picture",
      lid: "picture",
      name: "Picture",
      port: true,
      slot: "drop",
      type: "image",
    }),
    prop({
      field: "body",
      id: "caption",
      lid: "caption",
      name: "Caption",
      slot: "edit",
      type: "text",
    }),
  ],
  width: 320,
});

const drawing = (look: Look): Draft => ({
  height: 300,
  layers: [
    card(look, 320, 300),
    label(look, "Drawing", 320),
    picture("sketch", look, "Draw here", { height: 240, width: 288, y: 44 }),
  ],
  name: "Drawing",
  placement: { canvas: 1, node: "drawing" },
  props: [
    prop({
      field: "image",
      id: "sketch",
      lid: "sketch",
      name: "Drawing",
      port: true,
      slot: "sketch",
      type: "image",
    }),
  ],
  width: 320,
});

const BUILD: Record<NodeRole, (look: Look) => Draft> = {
  drawing,
  image,
  note,
};

/** A new node of this kind, styled from the kit. */
export const nodeStarter = (role: NodeRole, doc: BrandKitDoc): Draft => ({
  ...BUILD[role](lookOf(doc)),
  name: NODE_ROLE_LABELS[role],
});
