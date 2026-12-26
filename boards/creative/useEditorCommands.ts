import { useRef } from "react";
import { toast } from "sonner";
import type { BrandKitDoc, LogoEntry } from "../../config/brandKit";
import { normalizeTextStyle, type TextStyle } from "../../config/textStyle";
import type { TypeScale } from "../../config/typeScale";
import type { BoardItem } from "../../types";
import {
  fitVectorBox,
  groupVectors,
  isVectorShape,
  ungroupVector,
} from "../drawing/vectorEdit";
import {
  bundleOf,
  heldClip,
  holdClip,
  layersForFrame,
} from "../io/itemClipboard";
import { makeStack, stacksOnCopies } from "../stack/stackCommands";
import { dropLayers, type LayerDrop } from "../stack/stackTree";
import { blankSvg, svgDataUrl } from "../svgEditor/newSvg";
import { openSvgEditor } from "../svgEditor/svgEditorEvents";
import { applyTypeScale } from "./applyTypeScale";
import {
  duplicate,
  layerKind,
  moveInStack,
  newImage,
  newShape,
  newText,
  patchItems,
  type Reorder,
  reorder,
  type ShapeTool,
} from "./creativeModel";
import { editorCommandList } from "./editorCommandList";
import { withAutoGrounds } from "./groundBehind";
import { type AlignTo, alignLayers, type useLayerSelection } from "./selection";
import { sendToBoard } from "./sendToBoard";
import { keepOnFrame } from "./snap";
import { outlineTextLayer } from "./textOutlines";

/**
 * Everything the frame editor can do, as named commands with their keys:
 * adding, selecting, arranging, editing, text, and opening its panels. The key
 * handler, the shortcut sheet and the command palette all read this one list,
 * so a command added here is reachable all three ways.
 */

export interface EditorUi {
  close: () => void;
  openPalette: () => void;
  /** The Studio's Shader Builder, with the selection as its input. */
  openShader: () => void;
  openShortcuts: () => void;
  openStudio: () => void;
  toggleGenerate: () => void;
  toggleImages: () => void;
  togglePanel: (side: "left" | "right") => void;
}

export const useEditorCommands = ({
  kitDoc = null,
  logoKit = null,
  background,
  brandFill,
  frame,
  items,
  layers,
  onChange,
  selection,
  setEditingId,
  ui,
}: {
  /** The active brand kit, for its faces when applying a type scale. */
  kitDoc?: BrandKitDoc | null;
  /** The active kit's logos: Auto logos follow the colour behind them. */
  logoKit?: { id: string; logos: readonly LogoEntry[] } | null;
  background: BoardItem | null;
  brandFill: string;
  frame: BoardItem | undefined;
  items: BoardItem[];
  layers: BoardItem[];
  onChange: (next: BoardItem[]) => void;
  selection: ReturnType<typeof useLayerSelection>;
  setEditingId: (id: string | null) => void;
  ui: EditorUi;
}) => {
  const chosen = layers.filter((l) => selection.ids.includes(l.id));
  const one = chosen.length === 1 ? (chosen[0] ?? null) : null;
  const some = chosen.length > 0;

  // Every write starts from the newest board, not the one this render saw.
  // Two writes before the next render (two text boxes fitting their words as
  // the editor opens, a fit landing just after a drag) each started from the
  // same old list, and the second undid the first: the next open fitted the
  // lost one again, so boxes changed size and place open after open.
  const live = useRef(items);
  live.current = items;
  const write = (written: BoardItem[]) => {
    const next =
      frame && logoKit
        ? withAutoGrounds(written, frame.id, logoKit.id, logoKit.logos)
        : written;
    live.current = next;
    onChange(next);
  };

  const patchMany = (patches: Map<string, Partial<BoardItem>>) =>
    write(patchItems(live.current, patches));
  const patch = (id: string, next: Partial<BoardItem>) =>
    patchMany(new Map([[id, next]]));
  const each = (fn: (l: BoardItem) => Partial<BoardItem>) =>
    patchMany(new Map(chosen.map((l) => [l.id, fn(l)])));

  const add = (item: BoardItem) => {
    write([...live.current, item]);
    selection.select(item.id);
  };
  const removeMany = (ids: string[]) => {
    write(live.current.filter((item) => !ids.includes(item.id)));
    selection.select(null);
  };
  const copyMany = (group: BoardItem[], into = live.current, stepOn = true) => {
    const copies: BoardItem[] = [];
    for (const layer of group) {
      const copy = duplicate(layer, [...into, ...copies]);
      copies.push(stepOn ? copy : { ...copy, x: layer.x, y: layer.y });
    }
    const moved = stacksOnCopies(group, copies);
    write([...into, ...moved]);
    selection.setIds(moved.map((c) => c.id));
  };
  /**
   * ⌘C and ⌘X: the layers on the clipboard the board shares (io/
   * itemClipboard.ts), so they paste into another frame or onto the board.
   * The system clipboard gets the bundle's label, which is how a paste on
   * the board knows the held layers are still what was copied last.
   */
  const copyLayers = (cut: boolean) => {
    if (chosen.length === 0) {
      return;
    }
    const from = frame
      ? { height: frame.height, width: frame.width, x: frame.x, y: frame.y }
      : null;
    const bundle = bundleOf(chosen, items, [], from);
    holdClip(bundle);
    navigator.clipboard?.writeText(bundle.label).catch(() => undefined);
    if (cut) {
      removeMany(chosen.map((l) => l.id));
    }
  };
  /** ⌘V: what was copied, here or on the board, placed in this frame. */
  const pasteLayers = () => {
    const bundle = heldClip();
    if (!(bundle && frame)) {
      return;
    }
    const { layers: group, nudge: stepOn } = layersForFrame(bundle, frame);
    if (group.length > 0) {
      copyMany(group, items, stepOn);
    }
  };
  /** Off the design frame and back onto the board, beside the frame. */
  const toBoard = (group: BoardItem[]) => {
    if (frame && group.length > 0) {
      patchMany(sendToBoard(group, frame, items));
      selection.select(null);
    }
  };
  /** ⌥-drag: copies where the drag ended, the originals left in place. */
  const copyMoved = (ids: string[], dx: number, dy: number) => {
    const copies: BoardItem[] = [];
    for (const layer of layers.filter((l) => ids.includes(l.id))) {
      copies.push({
        ...duplicate(layer, [...live.current, ...copies]),
        x: layer.x + dx,
        y: layer.y + dy,
      });
    }
    const moved = stacksOnCopies(
      layers.filter((l) => ids.includes(l.id)),
      copies
    );
    write([...live.current, ...moved]);
    selection.setIds(moved.map((c) => c.id));
  };
  const order = (id: string, how: Reorder) =>
    patchMany(
      new Map([...reorder(layers, id, how)].map(([key, z]) => [key, { z }]))
    );
  /** A drop in the layers list: beside a row, into a stack, or to the back. */
  const dropInList = (ids: string[], drop: LayerDrop) => {
    const patches = dropLayers(layers, ids, drop);
    if (patches) {
      patchMany(patches);
    }
  };
  const restack = (ids: string[], before: string | null) =>
    patchMany(
      new Map(
        [...moveInStack(layers, ids, before)].map(([id, z]) => [id, { z }])
      )
    );
  const shape = (tool: ShapeTool) => {
    if (frame) {
      add(newShape(frame, items, tool, brandFill));
    }
  };
  /**
   * A new, empty SVG layer the size of the frame, opened in the SVG editor to
   * draw over the design. It holds its blank file until the first Save.
   */
  const newSvg = () => {
    if (!frame) {
      return;
    }
    const url = svgDataUrl(blankSvg(frame.width, frame.height));
    const layer = newImage(frame, items, url, frame.width / frame.height, 1);
    add(layer);
    // Once the layer is drawn, the editor opens over it.
    requestAnimationFrame(() => {
      const anchor = document.querySelector(
        `[data-layer-id="${CSS.escape(layer.id)}"]`
      );
      openSvgEditor({
        anchor: anchor instanceof HTMLElement ? anchor : undefined,
        itemId: layer.id,
        url,
      });
    });
  };
  const text = (role: "body" | "headline") => {
    if (frame) {
      add(newText(frame, items, role, kitDoc));
    }
  };
  /**
   * ⇧⌘O: each chosen text layer replaced by its letters as a vector shape,
   * measured from the text box on the artboard (textOutlines.ts). One write,
   * so one undo puts the text back.
   */
  const outline = async () => {
    const texts = chosen.filter((l) => layerKind(l) === "text");
    if (texts.length === 0) {
      return;
    }
    try {
      const converted = await Promise.all(
        texts.map((layer) => {
          const box = document.querySelector<HTMLTextAreaElement>(
            `[data-layer-id="${CSS.escape(layer.id)}"] textarea`
          );
          if (!box) {
            throw new Error("Open the frame to convert its text.");
          }
          return outlineTextLayer(layer, box);
        })
      );
      const byId = new Map(converted.map((item) => [item.id, item]));
      write(live.current.map((item) => byId.get(item.id) ?? item));
      toast.success(
        converted.length === 1
          ? "Text converted to a vector shape."
          : `${converted.length} text layers converted to vector shapes.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't convert the text to a vector shape."
      );
    }
  };
  /** Arrow keys, stopping short of nudging a layer off the frame. */
  const nudge = (dx: number, dy: number) => {
    const step = frame ? keepOnFrame(chosen, frame, dx, dy) : { dx, dy };
    each((l) => ({ x: l.x + step.dx, y: l.y + step.dy }));
  };
  /** One layer aligns to the frame; several align to each other. */
  const align = (to: AlignTo) => {
    if (one && frame) {
      patchMany(alignLayers([one, { ...frame, id: "__frame" }], to));
      return;
    }
    patchMany(alignLayers(chosen, to));
  };
  const textStyle = (fn: (s: TextStyle | null) => Partial<TextStyle>) =>
    patchMany(
      new Map(
        chosen
          .filter((l) => layerKind(l) === "text")
          .map((l) => [
            l.id,
            {
              textStyle: normalizeTextStyle({
                ...(l.textStyle ?? {}),
                ...fn(l.textStyle ?? null),
              }),
            },
          ])
      )
    );
  const resizeText = (factor: number) =>
    each((l) =>
      layerKind(l) === "text"
        ? { fontSize: Math.max(8, Math.round((l.fontSize ?? 32) * factor)) }
        : {}
    );
  /** Tab and ⇧Tab walk the layers front to back, as the list shows them. */
  const cycle = (step: 1 | -1) => {
    const frontFirst = [...layers].reverse();
    const at = one ? frontFirst.indexOf(one) : -1;
    const next = frontFirst.at(
      (at + step + frontFirst.length) % frontFirst.length
    );
    selection.select(next?.id ?? null);
  };

  /** Vector shapes (vectorEdit.ts): boxes fitted, or each split into letters. */
  const vector = {
    fit: () =>
      patchMany(
        new Map(
          chosen.filter(isVectorShape).map((l) => [l.id, fitVectorBox(l)])
        )
      ),
    /** The chosen vector shapes joined into one, where the first was. */
    group: () => {
      const joinedShape = groupVectors(chosen);
      if (!joinedShape) {
        toast.message("Select two or more vector shapes to group.");
        return;
      }
      const joined = new Set(
        chosen
          .filter((l) => l.id !== joinedShape.id && isVectorShape(l))
          .map((l) => l.id)
      );
      write(
        live.current
          .filter((item) => !joined.has(item.id))
          .map((item) => (item.id === joinedShape.id ? joinedShape : item))
      );
      selection.setIds([joinedShape.id]);
    },
    ungroup: () => {
      const split = new Map(
        chosen.filter(isVectorShape).map((l) => [l.id, ungroupVector(l)])
      );
      if ([...split.values()].every((parts) => parts.length < 2)) {
        toast.message("That shape is a single piece.");
        return;
      }
      write(live.current.flatMap((item) => split.get(item.id) ?? [item]));
      selection.setIds([...split.values()].flat().map((l) => l.id));
    },
  };

  /** ⇧A: the chosen layers into an auto-layout stack (stack/stackCommands.ts). */
  const stack = (ids: string[] = chosen.map((l) => l.id)) => {
    const made = makeStack(live.current, ids);
    if (made) {
      write(made.items);
      selection.setIds([made.id]);
    }
  };
  const commands = editorCommandList({
    align,
    background,
    chosen,
    copyLayers,
    copyMany,
    cycle,
    each,
    layers,
    newSvg,
    nudge,
    one,
    order,
    outline: () => void outline(),
    pasteLayers,
    patchMany,
    removeMany,
    resizeText,
    selection,
    setEditingId,
    shape,
    some,
    stack,
    text,
    textStyle,
    toBoard,
    ui,
    vector,
  });

  /** The brand's type scale onto every text layer (applyTypeScale.ts). */
  const applyType = (scale: TypeScale) => {
    if (frame) {
      patchMany(applyTypeScale(scale, frame, layers, kitDoc));
    }
  };

  return {
    add,
    applyTypeScale: applyType,
    chosen,
    commands,
    copyMany,
    copyMoved,
    dropInList,
    one,
    order,
    /** ⇧⌘O, also the Vector button on a text layer's bar. */
    outline: () => void outline(),
    patch,
    patchMany,
    removeMany,
    restack,
    shape,
    stack,
    text,
    toBoard,
    vector,
    /** A whole new board, as every command writes it (Auto logos follow). */
    write,
  };
};
