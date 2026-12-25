import {
  fieldKey,
  visitorFields,
} from "../../app/spa-pages/boardEdit/visitorFields";
import type { VisitorChange } from "../../services/boardHistory";
import type { BoardItem } from "../../types";
import type { BrandComponent } from "../components/model";

/**
 * A visitor's tools (config/canvasAgent.ts): the fields the board's frames
 * expose, read and changed. Saved the way the edit panel saves them — the
 * server checks each change again and keeps it in the board's history.
 */

export interface VisitorToolContext {
  read: () => { components: BrandComponent[]; items: BoardItem[] };
  save: (changes: VisitorChange[]) => Promise<number>;
}

const HEX = /^#[\da-f]{6}$/i;

const readFields = (ctx: VisitorToolContext) => {
  const { components, items } = ctx.read();
  return visitorFields(items, components).map((group) => ({
    fields: group.fields.map((f) => ({
      itemId: f.itemId,
      kind: f.type,
      label: `${f.component}: ${f.label}`,
      propId: f.propId,
      value: f.value,
    })),
    frame: group.name,
  }));
};

const setFields = async (ctx: VisitorToolContext, input: unknown) => {
  const { components, items } = ctx.read();
  const open = new Map(
    visitorFields(items, components)
      .flatMap((g) => g.fields)
      .map((f) => [fieldKey(f), f])
  );
  const raw =
    typeof input === "object" && input !== null && "changes" in input
      ? input.changes
      : undefined;
  const changes: VisitorChange[] = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const field = open.get(fieldKey(c ?? {}));
    if (!(field && typeof c.value === "string")) {
      throw new Error(
        `${String(c?.itemId)}:${String(c?.propId)} is not a field visitors may change. Read the fields first.`
      );
    }
    if (field.type === "color" && !HEX.test(c.value)) {
      throw new Error("A color is a six-digit hex such as #041045");
    }
    changes.push({
      itemId: field.itemId,
      propId: field.propId,
      value: c.value,
    });
  }
  if (changes.length === 0) {
    throw new Error("No changes given");
  }
  return { applied: await ctx.save(changes) };
};

export const runVisitorTool = async (
  ctx: VisitorToolContext,
  name: string,
  input: unknown
): Promise<unknown> => {
  if (name === "read_fields") {
    return readFields(ctx);
  }
  if (name === "set_fields") {
    return await setFields(ctx, input);
  }
  throw new Error(`There is no tool called ${name}`);
};
