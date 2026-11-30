import { describe, expect, it } from "vitest";
import { cleanProps } from "../../config/canvasComponentProps";
import {
  nodePortsOf,
  nodeRoleOf,
  propIdOfPort,
  slotPortKey,
  slotsForType,
  slotsOf,
} from "../../config/componentNodes";

const prop = (over: Record<string, unknown>) => ({
  field: "body",
  id: "p1",
  lid: "l1",
  name: "Text",
  type: "text",
  ...over,
});

describe("component nodes", () => {
  it("is an ordinary component until its placement names a node", () => {
    expect(nodeRoleOf({ placement: {}, props: [] })).toBeNull();
    expect(
      nodeRoleOf({ placement: { node: "toaster" }, props: [] })
    ).toBeNull();
    expect(nodeRoleOf({ placement: { node: "note" }, props: [] })).toBe("note");
  });

  it("offers each type only the behaviours that work on it", () => {
    expect(slotsForType("text")).toEqual(["edit"]);
    expect(slotsForType("image")).toEqual(["drop", "sketch"]);
    expect(slotsForType("color")).toEqual([]);
  });

  it("ignores a slot on a property of the wrong type", () => {
    const component = {
      placement: { node: "note" },
      props: [
        { id: "a", name: "Words", slot: "edit" as const, type: "text" },
        { id: "b", name: "Odd", slot: "drop" as const, type: "text" },
      ],
    };
    expect(slotsOf(component).map((p) => p.id)).toEqual(["a"]);
  });

  it("gives a port only to slots marked as ports, on a node", () => {
    const props = [
      {
        id: "a",
        name: "Words",
        port: true,
        slot: "edit" as const,
        type: "text",
      },
      { id: "b", name: "Title", slot: "edit" as const, type: "text" },
    ];
    expect(nodePortsOf({ placement: { node: "note" }, props })).toEqual([
      { key: "slot:a", label: "Words", type: "text" },
    ]);
    // The same props on an ordinary component offer nothing.
    expect(nodePortsOf({ placement: {}, props })).toEqual([]);
  });

  it("keys a port by the property's id, so a rename keeps its wires", () => {
    expect(propIdOfPort(slotPortKey("abc"))).toBe("abc");
    expect(propIdOfPort("out")).toBeNull();
  });
});

describe("saving a component's properties", () => {
  it("keeps a slot and its port when the behaviour suits the type", () => {
    const [kept] = cleanProps([prop({ port: true, slot: "edit" })]);
    expect(kept?.slot).toBe("edit");
    expect(kept?.port).toBe(true);
  });

  it("drops a slot that does not suit the type, keeping the property", () => {
    const [kept] = cleanProps([prop({ port: true, slot: "sketch" })]);
    expect(kept).toBeDefined();
    expect(kept?.slot).toBeUndefined();
    expect(kept?.port).toBeUndefined();
  });

  it("drops an unknown behaviour", () => {
    const [kept] = cleanProps([prop({ slot: "explode" })]);
    expect(kept?.slot).toBeUndefined();
  });
});
