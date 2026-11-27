import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  DEFAULT_SHADER_HEIGHT,
  DEFAULT_SHADER_WIDTH,
} from "../../../../config/canvas.js";
import { OUTPUT_PORT_KEY } from "../../../../config/ports.js";
import { useAffinityBridge } from "../../../boards/hooks/useAffinityBridge";
import { useBoardImageEditor } from "../../../boards/hooks/useBoardImageEditor";
import { editorLabel } from "../../../boards/hooks/useVectorEditorName";
import type { AffinityWriteback } from "../../../boards/io/affinity";
import { bridgeAppName, isSvgUrl } from "../../../boards/io/affinity";
import { withFrameRenders } from "../../../boards/io/frameRender";
import { currentFrameRender } from "../../../boards/io/frameRenderKey";
import { measureRaster } from "../../../boards/io/measureRaster";
import { onMockupRequest } from "../../../boards/io/mockupEvents";
import { newItemId } from "../../../boards/io/newItemId";
import { uploadFrameRender } from "../../../boards/io/shaderFrameInput";
import { onSvgEdit } from "../../../boards/io/svgEditEvents";
import { outputImageOf } from "../../../boards/itemOutput";
import { withNewResult } from "../../../boards/run/runStore";
import type { ShaderConfig } from "../../../boards/shaders/shaderConfig";
import { boardsApi } from "../../../services/portfolioService";
import type { BoardItem, BoardItemResult, BoardWire } from "../../../types";
import { BLANK_ITEM, PORT_SPAWN_GAP } from "./placement";

/**
 * The vector round trip: out to Affinity or the built-in editor, and back.
 *
 * Lifted out of BoardEditor.tsx, which had no room left to grow. All of it
 * hangs off one function — `applyEditedSvg` — so keeping the two bridge hooks
 * here beside it is what stops the writeback contract being described in one
 * file and honoured in another.
 *
 * That contract is worth restating: the run endpoint owns `result`, the canvas
 * owns `config`. An edit therefore lands as a new entry in the node's history
 * and moves `selectedVersion` to it, rather than overwriting anything. An item
 * with no result — a plain reference whose source is the SVG — has no versions,
 * so its picture is simply replaced.
 */
export interface BoardVectorDeps {
  boardId: string;
  /** Runs one node — vectorising is a Generate run like any other. */
  graphRun: { runNode: (itemId: string, force: boolean) => Promise<void> };
  items: BoardItem[];
  /** The latest state, kept in a ref so a callback never reads a stale copy. */
  pending: React.RefObject<{
    isDirty: boolean;
    isLoaded: boolean;
    items: BoardItem[];
    wires: BoardWire[];
  }>;
  /** `override` lets a caller save items it has only just computed. */
  save: (override?: {
    items?: BoardItem[];
    wires?: BoardWire[];
  }) => Promise<void>;
  setIsDirty: (dirty: boolean) => void;
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>;
  setWires: React.Dispatch<React.SetStateAction<BoardWire[]>>;
}

export const useBoardVectorTools = (deps: BoardVectorDeps) => {
  const {
    boardId,
    graphRun,
    items,
    pending,
    save,
    setIsDirty,
    setItems,
    setWires,
  } = deps;

  /**
   * The edit Affinity made, stored into the node's state.
   *
   * Same contract as removing a version: the endpoint owns `result`, the canvas
   * owns `config`, so the selected version moves here to the newest entry. An
   * item without a result — a reference whose source is the SVG — has no
   * versions, so the edit simply replaces the picture it shows.
   */
  const applyEditedSvg = useCallback(
    (itemId: string, writeback: AffinityWriteback) => {
      setItems((current) =>
        current.map((item) => {
          if (item.id !== itemId) {
            return item;
          }
          if (writeback.result) {
            return withNewResult(
              boardId,
              item,
              writeback.result as BoardItemResult
            );
          }
          if (writeback.imageUrl) {
            return {
              ...item,
              imageUrl: writeback.imageUrl,
              thumbUrl: writeback.imageUrl,
            };
          }
          return item;
        })
      );
      setIsDirty(true);
    },
    [boardId, setIsDirty, setItems]
  );

  const { openInAffinity } = useAffinityBridge(boardId, applyEditedSvg);
  // An SVG recolored on its item (panels/SvgColors.tsx): kept the same way
  // an edit from the vector app is.
  useEffect(
    () =>
      onSvgEdit(
        async (itemId, svg) => {
          applyEditedSvg(
            itemId,
            await boardsApi.writebackSvg(boardId, itemId, svg)
          );
        },
        // Only the board's own items. A component's own editor, open over
        // the board, holds the temporary copies it is editing and answers
        // for those itself; the board never saves one back as if it were a
        // board item.
        (itemId) => pending.current.items.some((item) => item.id === itemId)
      ),
    [applyEditedSvg, boardId, pending]
  );
  const { editorNode, openEditor } = useBoardImageEditor(
    boardId,
    applyEditedSvg
  );

  /**
   * Opens a node's SVG in the desktop editor, through the local bridge.
   *
   * The bridge downloads and opens; edits are picked up by its poll and
   * written back through the app, so saving in the editor is all the user
   * needs to do to land a new version on the node. Which editor is the
   * bridge's setting, so the messages ask it rather than naming one.
   */
  const openItemInAffinity = async (itemId: string) => {
    const editor = editorLabel(await bridgeAppName());
    const node = items.find((item) => item.id === itemId);
    const url = node ? outputImageOf(node, items) : null;
    if (!(node && url)) {
      toast.error("That node has no image to edit");
      return;
    }
    try {
      /*
       * A photograph goes over wrapped, a drawing as it is.
       *
       * This used to refuse anything that was not already vector art, which
       * hid the button on almost everything a board makes — the results are
       * PNGs. Wrapping keeps the round trip exactly as it was, since the file
       * is a real SVG either way, and in an SVG editor a placed bitmap is the
       * first step of tracing it rather than a dead end.
       *
       * Only the size goes over. The bridge fetches and embeds the picture
       * itself: a reference is smaller and cannot be traced, because the
       * editor is not allowed to read pixels from another origin, and a great
       * deal of what lands on a board is served with no CORS header at all.
       */
      await openInAffinity(
        itemId,
        isSvgUrl(url)
          ? { url }
          : { raster: { ...(await measureRaster(url)), url } }
      );
      toast.success(`Open in ${editor} — save there and it comes back`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Could not open ${editor}`
      );
    }
  };

  /** The model that traces a picture into vector art. A Generate node runs it. */
  const VECTORIZE_MODEL = "fal-ai/recraft/vectorize";

  /**
   * Traces a placed image into vector art, in one gesture.
   *
   * Runs the Recraft vectorizer by building what the canvas would: a Generate
   * node set to that model, the picture wired into its image port, then a run.
   * Placed beside the source so the wire is short and the result obvious.
   *
   * Saved before it runs, because the run endpoint reads the *stored* graph —
   * the same rule every other run obeys — so the node has to exist in the
   * database before its inputs are resolved.
   */
  const vectorizeItem = async (itemId: string) => {
    const source = pending.current.items.find((item) => item.id === itemId);
    if (
      !(
        source &&
        (source.kind === "photo" || source.kind === "reference") &&
        source.imageUrl
      )
    ) {
      toast.error("That placed image has nothing to vectorize");
      return;
    }
    const node: BoardItem = {
      ...BLANK_ITEM,
      config: { model: VECTORIZE_MODEL },
      height: DEFAULT_NODE_HEIGHT,
      id: newItemId(),
      kind: "op",
      nodeType: "generate",
      runState: "idle",
      width: DEFAULT_NODE_WIDTH,
      x: source.x + source.width + PORT_SPAWN_GAP,
      y: source.y + source.height / 2 - DEFAULT_NODE_HEIGHT / 2,
      z: pending.current.items.length + 1,
    };
    const wire: BoardWire = {
      id: newItemId(),
      sourceItemId: source.id,
      sourcePort: OUTPUT_PORT_KEY,
      targetItemId: node.id,
      targetPort: "image",
    };
    const nextItems = [...pending.current.items, node];
    const nextWires = [...pending.current.wires, wire];
    setItems(nextItems);
    setWires(nextWires);
    setIsDirty(true);
    try {
      await save({ items: nextItems, wires: nextWires });
      await graphRun.runNode(node.id, false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not vectorize the image"
      );
    }
  };

  /** The model that paints a flat design onto a real printed card. */
  const CARD_MOCKUP_MODEL = "fal-ai/nano-banana/edit";
  /** What the mockup model is told to make of the card's picture. */
  const CARD_MOCKUP_PROMPT =
    "Place this exact artwork onto a real printed business card, keeping the design unchanged. Photograph the card on a clean neutral surface in soft studio light, a slight drop shadow and shallow depth of field. Photorealistic, no text added.";

  /**
   * Mocks a card up as a real printed card, in one gesture.
   *
   * The same move as vectorize, aimed at a finished design rather than a
   * placed photo: a Generate node set to an image-edit model, the card's
   * picture wired into its image port and a mockup prompt on it, then a run.
   * Works on anything with a picture — a business-card frame, a component
   * placed on the board, or a node's result — through outputImageOf.
   */
  const mockupCard = async (itemId: string) => {
    const source = pending.current.items.find((item) => item.id === itemId);
    if (!source) {
      toast.error("That item has no picture to mock up");
      return;
    }
    // A designed frame hands over one flattened picture, but only once it has
    // been drawn. Draw and store it first, so any frame — even one of type and
    // shapes alone — can be mocked up as the whole card, not one layer on it.
    let { items: latest } = pending.current;
    if (source.kind === "frame" && !currentFrameRender(source, latest)) {
      try {
        latest = await withFrameRenders(
          [source],
          latest,
          uploadFrameRender,
          (m) => toast.error(m)
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Couldn't draw that frame"
        );
        return;
      }
    }
    const resolved = latest.find((item) => item.id === itemId) ?? source;
    const url = outputImageOf(resolved, latest);
    if (!url) {
      toast.error("That item has no picture to mock up");
      return;
    }
    const node: BoardItem = {
      ...BLANK_ITEM,
      config: { model: CARD_MOCKUP_MODEL, prompt: CARD_MOCKUP_PROMPT },
      height: DEFAULT_NODE_HEIGHT,
      id: newItemId(),
      kind: "op",
      nodeType: "generate",
      runState: "idle",
      width: DEFAULT_NODE_WIDTH,
      x: source.x + source.width + PORT_SPAWN_GAP,
      y: source.y + source.height / 2 - DEFAULT_NODE_HEIGHT / 2,
      z: latest.length + 1,
    };
    const wire: BoardWire = {
      id: newItemId(),
      sourceItemId: source.id,
      sourcePort: OUTPUT_PORT_KEY,
      targetItemId: node.id,
      targetPort: "image",
    };
    const nextItems = [...latest, node];
    const nextWires = [...pending.current.wires, wire];
    setItems(nextItems);
    setWires(nextWires);
    setIsDirty(true);
    try {
      await save({ items: nextItems, wires: nextWires });
      await graphRun.runNode(node.id, false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not make the mockup"
      );
    }
  };

  // A mockup asked for from a frame's tool bar, where the button has no reach
  // into the board. The ref keeps the listener on the latest board without
  // re-registering it on every render.
  const mockupRef = useRef(mockupCard);
  mockupRef.current = mockupCard;
  useEffect(() => onMockupRequest((id) => void mockupRef.current(id)), []);

  /**
   * Puts effects on a picture, in one gesture.
   *
   * A Shader item wired to the picture, with no effects yet: it shows the
   * picture as it is, and the panel beside it offers the stack to add glass,
   * halftone, grain and the rest over it. Placed beside the source, like a
   * vectorize, so the wire is short.
   *
   * Nothing is run and nothing is spent: a shader draws live in the browser.
   */
  const addEffectsTo = async (
    itemId: string,
    stack: ShaderConfig = { imageFit: "cover", layers: [] }
  ) => {
    const source = pending.current.items.find((item) => item.id === itemId);
    if (!(source && outputImageOf(source, pending.current.items))) {
      toast.error("That item has no picture to put effects on");
      return;
    }
    // The item takes the picture's shape, so the picture fills it rather
    // than sitting letterboxed in a default box.
    const k = Math.min(
      DEFAULT_SHADER_WIDTH / source.width,
      DEFAULT_SHADER_HEIGHT / source.height,
      1
    );
    const width = Math.max(120, Math.round(source.width * k));
    const height = Math.max(120, Math.round(source.height * k));
    const shader: BoardItem = {
      ...BLANK_ITEM,
      config: stack as unknown as Record<string, unknown>,
      height,
      id: newItemId(),
      kind: "shader",
      width,
      x: source.x + source.width + PORT_SPAWN_GAP,
      y: source.y + source.height / 2 - height / 2,
      z: pending.current.items.length + 1,
    };
    const wire: BoardWire = {
      id: newItemId(),
      sourceItemId: source.id,
      sourcePort: OUTPUT_PORT_KEY,
      targetItemId: shader.id,
      targetPort: "image",
    };
    const nextItems = [...pending.current.items, shader];
    const nextWires = [...pending.current.wires, wire];
    setItems(nextItems);
    setWires(nextWires);
    setIsDirty(true);
    try {
      await save({ items: nextItems, wires: nextWires });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add the effects"
      );
    }
  };

  /**
   * A shader stack made in the Studio, placed live: wired to the board
   * picture it was made from, or on its own to the right of everything when
   * it had none.
   */
  const addShaderStack = async (
    stack: ShaderConfig,
    fromItemId: string | null
  ) => {
    if (fromItemId) {
      await addEffectsTo(fromItemId, stack);
      return;
    }
    const { items: now, wires } = pending.current;
    const right = now.length
      ? Math.max(...now.map((item) => item.x + item.width))
      : 0;
    const top = now.length ? Math.min(...now.map((item) => item.y)) : 0;
    const shader: BoardItem = {
      ...BLANK_ITEM,
      config: stack as unknown as Record<string, unknown>,
      height: DEFAULT_SHADER_HEIGHT,
      id: newItemId(),
      kind: "shader",
      width: DEFAULT_SHADER_WIDTH,
      x: Math.round(right + PORT_SPAWN_GAP),
      y: Math.round(top),
      z: now.length + 1,
    };
    const nextItems = [...now, shader];
    setItems(nextItems);
    setIsDirty(true);
    try {
      await save({ items: nextItems, wires });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not add the shader"
      );
    }
  };

  return {
    addShaderStack,
    editorNode,
    /** The right-click tools on one item, each by its id. */
    itemTools: {
      addEffects: (id: string) => void addEffectsTo(id),
      mockupCard: (id: string) => void mockupCard(id),
      openInAffinity: (id: string) => void openItemInAffinity(id),
      vectorize: (id: string) => void vectorizeItem(id),
    },
    openEditor,
  };
};
