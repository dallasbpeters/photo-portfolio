import { nodeTypeFor } from "../../../config/nodeTypes";
import {
  configWithSteer,
  markOf,
  type SteerMarkKind,
  steering,
  steerOf,
  withMark,
} from "../../../config/steer";
import type { BoardItem, BoardWire } from "../../types";
import { pickImages } from "../itemImages";

/**
 * The agent's steering tools (config/canvasAgent.ts): read a picture node's
 * versions with their marks, and mark them "not this" or "more like this"
 * so its next run is rewritten away from the rejects (config/steer.ts). The
 * same marks the node's own buttons set, through the same config.
 */

interface Graph {
  items: BoardItem[];
  wires: BoardWire[];
}

export interface SteerToolContext {
  change: (next: BoardItem[]) => void;
}

type Input = Record<string, unknown>;

const imageNode = (graph: Graph, id: unknown): BoardItem => {
  const item = graph.items.find((i) => i.id === id);
  if (!item) {
    throw new Error(`There is no item ${String(id)} on the board`);
  }
  if (nodeTypeFor(item.nodeType)?.capability !== "fal.image") {
    throw new Error("Only an image-generating node can be steered");
  }
  return item;
};

const versionsOf = (item: BoardItem) =>
  pickImages(item.result).filter((v) => Boolean(v?.url));

const lastChange = (item: BoardItem): string | null => {
  const stamp = (item.result as { provenance?: { steered?: unknown } } | null)
    ?.provenance;
  return typeof stamp?.steered === "string" ? stamp.steered : null;
};

const listVersions = (_ctx: SteerToolContext, input: Input, graph: Graph) => {
  const item = imageNode(graph, input.itemId);
  const steer = steerOf(item.config);
  const notes = new Map(
    [...steer.rejected, ...steer.liked].map((m) => [m.url, m.note ?? null])
  );
  return {
    itemId: item.id,
    lastChange: lastChange(item),
    steering: steering(steer),
    switchedOff: steer.off === true,
    versions: versionsOf(item).map((v, i) => ({
      mark: markOf(steer, v.url),
      note: notes.get(v.url) ?? null,
      url: v.url,
      version: i + 1,
    })),
  };
};

/** Version numbers (1-based) or picture addresses, as the node's URLs. */
const urlsOf = (item: BoardItem, raw: unknown): string[] => {
  const versions = versionsOf(item);
  return (Array.isArray(raw) ? raw : []).map((entry) => {
    if (typeof entry === "number") {
      const v = versions[entry - 1];
      if (!v) {
        throw new Error(`This node has no version ${entry}`);
      }
      return v.url;
    }
    if (typeof entry === "string" && versions.some((v) => v.url === entry)) {
      return entry;
    }
    throw new Error(`${String(entry)} is not one of this node's versions`);
  });
};

const markVersions = (ctx: SteerToolContext, input: Input, graph: Graph) => {
  const item = imageNode(graph, input.itemId);
  let steer = steerOf(item.config);
  const note = typeof input.note === "string" ? input.note : undefined;
  const apply = (raw: unknown, kind: SteerMarkKind | null) => {
    for (const url of urlsOf(item, raw)) {
      steer = withMark(steer, url, kind, kind ? note : undefined);
    }
  };
  apply(input.reject, "rejected");
  apply(input.like, "liked");
  apply(input.clear, null);
  if (typeof input.steering === "boolean") {
    steer = { ...steer, off: !input.steering };
  }
  ctx.change(
    graph.items.map((i) =>
      i.id === item.id ? { ...i, config: configWithSteer(i.config, steer) } : i
    )
  );
  return {
    itemId: item.id,
    liked: steer.liked.length,
    rejected: steer.rejected.length,
    steering: steering(steer),
  };
};

export const STEER_TOOLS: Record<
  string,
  (ctx: SteerToolContext, input: Input, graph: Graph) => unknown
> = {
  list_versions: listVersions,
  mark_versions: markVersions,
};
