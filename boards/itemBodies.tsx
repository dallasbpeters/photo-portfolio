import { toast } from "sonner";
import { nodeRoleOf } from "../config/componentNodes";
import { frameFillOf } from "../config/frameFill";
import type { BoardItem } from "../types";
import { instanceOf } from "./components/model";
import { componentById } from "./components/store";
import { INV_SCALE_VAR } from "./hooks/useCanvasViewport";
import { ShaderView } from "./shaders/ShaderView";
import {
  DEFAULT_SOURCE,
  isShaderConfig,
  newLayer,
  normalizeLayers,
  type ShaderConfig,
  type ShaderLayer,
} from "./shaders/shaderConfig";
import "./itemBodies.css";
import { useFrameActions } from "./FrameOpenContext";

/**
 * What the kinds of item that are not nodes look like on the board.
 *
 * A frame, an element and a shader. All three are "an item with a body", and
 * none of them has anything to do with the geometry, selection, chrome and
 * pointer handling that BoardItemView is otherwise entirely about — that file
 * was carrying two jobs and had run out of room to grow doing either.
 */

/**
 * Drops a default source into the named empty effect.
 *
 * Recursive because the effect that needs filling may be nested — an empty
 * Group two levels down is exactly the case the canvas button exists for.
 */
const fillEmptyEffect = (
  layers: ShaderLayer[],
  layerId: string
): ShaderLayer[] =>
  layers.map((layer) =>
    layer.id === layerId
      ? { ...layer, children: [newLayer(DEFAULT_SOURCE)] }
      : { ...layer, children: fillEmptyEffect(layer.children ?? [], layerId) }
  );

/**
 * The title row, kept one size at every zoom and as wide as the frame looks.
 *
 * The row is counter-scaled so its text holds its size, which also stretches
 * its width: at 100% wide, a frame 1,200 units across got a row 1,200 screen
 * pixels across however far out the board was zoomed, and Copy link landed
 * on the far side of the canvas. Shrinking the width by the same factor keeps
 * the row to the frame's drawn width; the name cuts off with an ellipsis.
 */
const frameRowStyle = (chromeScale?: { transform: string }) =>
  chromeScale
    ? {
        ...chromeScale,
        // The transform scales by the canvas's inverse zoom, a CSS variable,
        // so the width divides by the same variable: the row is then exactly
        // as wide on screen as the frame is drawn. (Reading the number out of
        // the transform string got NaN, and every row ran past its frame.)
        width: `calc(100% / var(${INV_SCALE_VAR}, 1))`,
      }
    : chromeScale;

/**
 * A frame: a labelled rectangle that groups whatever sits on it.
 *
 * Drawn as an outline so its contents stay readable through the middle, and
 * transparent to the pointer everywhere except its title — a frame that took
 * clicks across its whole area would swallow every item inside it.
 */
export function FrameBody({
  chromeScale,
  item,
  onEditBody,
  readOnly,
}: {
  /** Cancels the canvas zoom, so the row holds its size. See BoardItemView. */
  chromeScale?: { transform: string };
  item: BoardItem;
  onEditBody: (body: string) => void;
  readOnly: boolean;
}) {
  /*
   * What this frame can do, taken from context rather than props.
   *
   * The title is the only part of a frame that takes a pointer — the rest is
   * deliberately transparent so the items inside stay clickable — which puts
   * this handle six levels below the page that owns the URL. See
   * FrameOpenContext on why that is a context and not callbacks threaded
   * through the canvas.
   */
  const { downloadFor, linkFor, open: openFrame } = useFrameActions();
  const download = readOnly ? (downloadFor?.(item.id) ?? null) : null;
  const rowStyle = frameRowStyle(chromeScale);
  // Its own background colour, when it has one (config/frameFill.ts).
  const fill = frameFillOf(item);
  const surface = fill ? { background: fill } : undefined;
  const href = linkFor?.(item.id) ?? null;

  /*
   * The link, on the frame's own title row.
   *
   * It has to be here: the frame is `pointer-events: none` everywhere else so a
   * drag inside it reaches the canvas, which also means a frame cannot be
   * clicked to select it — so the item toolbar, where an item's actions usually
   * live, never appears for one.
   */
  const link = href ? (
    <button
      className="frame-body__link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(href);
          toast.success("Frame link copied");
        } catch {
          // Not secret, so showing it is a usable fallback.
          toast.message(href);
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
      title={href}
      type="button"
    >
      Copy link
    </button>
  ) : null;

  /*
   * On a published board the name is a way in rather than a field.
   *
   * A disabled input is the right thing while there is nothing to open: it says
   * "this has a name and you may not change it". Once a frame has an address, the
   * name is the handle for it, and a button is what a handle is.
   */
  if (readOnly && openFrame) {
    return (
      <div className="frame-body" style={surface}>
        <div className="frame-body__row" style={rowStyle}>
          <button
            className="frame-body__name frame-body__name--open"
            onClick={() => openFrame(item.id)}
            onPointerDown={(e) => e.stopPropagation()}
            type="button"
          >
            {item.body?.trim() || "Frame"}
          </button>
          {download ? (
            <button
              className="frame-body__link"
              onClick={download}
              onPointerDown={(e) => e.stopPropagation()}
              title="Download this frame as an image"
              type="button"
            >
              Download
            </button>
          ) : null}
          {link}
        </div>
      </div>
    );
  }

  return (
    <div className="frame-body" style={surface}>
      <div className="frame-body__row" style={rowStyle}>
        <input
          aria-label="Frame name"
          className="frame-body__name"
          disabled={readOnly}
          onChange={(e) => onEditBody(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="Frame"
          value={item.body ?? ""}
        />
        {link}
      </div>
    </div>
  );
}

/**
 * An element on the board: the style's cover, its name, and the words it
 * carries into a prompt.
 *
 * Nothing here is editable. The library row is the authority — the copy kept on
 * the node exists only so a board still shows and still runs after the element
 * is deleted out from under it — so a field to type over it here would be a
 * second copy, free to disagree with the library. See withElements in
 * api/boards/[id]/run.ts.
 */
export function ElementBody({ item }: { item: BoardItem }) {
  const config = item.config ?? {};
  const stored = typeof config.imageUrl === "string" ? config.imageUrl : null;
  // The same picture the wire hands over, so what is on the canvas and what is
  // sent are never two different things. See resolvedImageUrl in itemOutput.ts.
  const cover = stored || item.imageUrl;
  const name = typeof config.name === "string" ? config.name : null;
  const storedWords =
    typeof config.description === "string" ? config.description : null;
  const words = item.body ?? storedWords;

  return (
    <div className="media-body">
      {cover ? (
        <img
          alt=""
          className="media-body__image"
          decoding="async"
          draggable={false}
          height={item.height}
          loading="lazy"
          src={cover}
          width={item.width}
        />
      ) : (
        <div className="media-body__missing">No cover yet</div>
      )}
      <div className="media-body__caption">
        <p className="media-body__title">{name ?? "Element"}</p>
        {/* The description is the substance of an element — it rides the wire
            into the prompt — so it is shown rather than left to a side panel,
            but clamped: this is a node on a canvas, not the library. */}
        {words ? <p className="media-body__credit">{words}</p> : null}
      </div>
    </div>
  );
}

/**
 * A shader on the board: the effect running live, with its parameters behind a
 * toggle.
 *
 * The controls are hidden until asked for because a shader is something you
 * look at — 1,668 parameters across the library means the panel would otherwise
 * bury the thing it configures.
 */
export function ShaderItem({
  imageUrl,
  item,
  onConfigChange,
  readOnly,
}: {
  imageUrl?: string | null;
  item: BoardItem;
  onConfigChange?: (config: Record<string, unknown>) => void;
  readOnly: boolean;
}) {
  // Nothing to fold any more: the controls live in the floating panel beside
  // the board, so the item is only ever the picture. The collapse state and its
  // gear went with them.
  // A stack saved before layers carried identity gets one here, so the panel
  // has a stable key to work from without the server having to be involved.
  const config: ShaderConfig = isShaderConfig(item.config)
    ? {
        ...item.config,
        layers: item.config.layers.map((layer, index) => ({
          ...layer,
          id: layer.id ?? `legacy-${index}-${layer.name}`,
        })),
      }
    : { layers: [] };

  return (
    <div className="shader-body">
      <ShaderView
        config={config}
        imageUrl={imageUrl}
        onAddSource={
          readOnly
            ? undefined
            : (layerId) =>
                onConfigChange?.({
                  ...config,
                  layers: fillEmptyEffect(
                    normalizeLayers(config.layers),
                    layerId
                  ),
                } as unknown as Record<string, unknown>)
        }
      />

      {/* The settings used to render here, pinned to the bottom and up to 85%
          of the item's height — so adjusting a shader covered the shader. They
          are in the board's overlay stack now, beside the other
          selection-owned tools. See ShaderPanel. */}
    </div>
  );
}

/**
 * The box's own classes: what it is, and whether it is selected.
 *
 * Text and an unselected drawing wear no ring — their content is the whole of
 * them, and a border there reads as part of the picture rather than as chrome.
 * Appearance rather than behaviour, which is why it sits with the bodies.
 */
/** An AI node, or a kit's Note, Image or Drawing: both take Node styles. */
const isNode = (item: BoardItem): boolean => {
  if (item.kind === "op") {
    return true;
  }
  const instance = instanceOf(item);
  return Boolean(instance && nodeRoleOf(componentById(instance.component)));
};

export function itemBoxClassName(item: BoardItem, isSelected: boolean) {
  const isText = item.kind === "text";
  const isDrawing = item.kind === "drawing";
  // A social mock-up is its own picture: no outline round it until chosen.
  const isSocial = item.nodeType === "social";
  const bare = isText || ((isDrawing || isSocial) && !isSelected);
  return [
    "group",
    "board-item",
    isText ? "" : "board-item--fixed",
    isSelected ? "board-item--selected" : "",
    bare ? "board-item--bare" : "",
    // A browser is drawn as a window: its corners round like Safari's.
    item.nodeType === "browser" ? "board-item--window" : "",
    // A node takes the brand kit's node style (config/nodeStyle.ts).
    isNode(item) ? "board-item--node" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
