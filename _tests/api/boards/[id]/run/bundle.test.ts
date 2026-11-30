import { describe, expect, it } from "vitest";
import type { BoardItemRow } from "../../../../../api/_lib/boards.js";
import {
  outputsOf,
  singleOutputOf,
} from "../../../../../api/boards/[id]/run/outputs.js";
import type { GraphWire } from "../../../../../config/graph.js";

/**
 * A Bundle, read from the run side — the authority on what is sent.
 *
 * The one node with several outputs, so the port a wire leaves from decides
 * what arrives. A Generate node wired to its Images port must get pictures and
 * never the lines of text sitting beside them.
 */
const row = (id: string, fields: Partial<BoardItemRow>): BoardItemRow => ({
  body: null,
  config: {},
  created_at: "",
  credit_name: null,
  credit_url: null,
  height: 10,
  id,
  image_url: null,
  kind: "op",
  photo_id: null,
  thumb_url: null,
  width: 10,
  x: 0,
  y: 0,
  z_index: 0,
  ...fields,
});

const wire = (
  source: string,
  sourcePort: string,
  target: string,
  targetPort: string
): GraphWire => ({
  id: `${source}:${sourcePort}->${target}:${targetPort}`,
  sourceItemId: source,
  sourcePort,
  targetItemId: target,
  targetPort,
});

const A = "https://example.com/a.jpg";
const HELD = "https://example.com/uploaded.jpg";
const rows = [
  row("a", { image_url: A, kind: "reference" }),
  row("note", { body: "storm light", kind: "note" }),
  row("bundle", {
    config: { images: [HELD, 7], text: "wide" },
    node_type: "bundle",
  }),
];
const wires = [
  wire("a", "out", "bundle", "images"),
  wire("note", "out", "bundle", "text"),
];
const bundle = rows[2] as BoardItemRow;

describe("outputsOf on a Bundle", () => {
  it("sends wired then uploaded pictures out of the Images port", () => {
    expect(outputsOf(bundle, rows, wires, 0, "images")).toEqual([A, HELD]);
  });

  it("sends wired then typed lines out of the Text port", () => {
    expect(outputsOf(bundle, rows, wires, 0, "text")).toEqual([
      "storm light",
      "wide",
    ]);
  });

  it("gives pictures to a caller that names no port", () => {
    expect(outputsOf(bundle, rows, wires)).toEqual([A, HELD]);
  });

  it("sends wired then uploaded clips out of the Clips port", () => {
    const CLIP = "https://example.com/c.mp4";
    const DROPPED = "https://example.com/dropped.mov";
    const withClips = [
      row("source", { config: { clipUrl: CLIP }, node_type: "clip" }),
      row("held", { config: { clips: [DROPPED] }, node_type: "bundle" }),
    ];
    const held = withClips[1] as BoardItemRow;
    expect(
      outputsOf(
        held,
        withClips,
        [wire("source", "out", "held", "video")],
        0,
        "video"
      )
    ).toEqual([CLIP, DROPPED]);
  });

  it("joins its text for a Combine node", () => {
    expect(singleOutputOf(bundle, rows, wires, 0, "text")).toBe(
      "storm light\nwide"
    );
  });
});

describe("outputsOf on a designed frame", () => {
  const frameRows = [
    row("f", { height: 100, kind: "frame", width: 100 }),
    row("p", {
      height: 20,
      image_url: A,
      kind: "reference",
      width: 20,
      x: 10,
      y: 10,
    }),
  ];

  it("hands over every picture on a plain frame", () => {
    expect(outputsOf(frameRows[0] as BoardItemRow, frameRows, [])).toEqual([A]);
  });

  it("hands over the flattened design once the browser has drawn it", () => {
    const drawn = row("f", {
      config: { designed: true, renderKey: "k", renderUrl: HELD },
      height: 100,
      kind: "frame",
      width: 100,
    });
    expect(outputsOf(drawn, [drawn, ...frameRows.slice(1)], [])).toEqual([
      HELD,
    ]);
  });
});
