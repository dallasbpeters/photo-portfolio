import {
  ALargeSmall,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Bold,
  CaseUpper,
  Copy,
  Italic,
  LetterText,
  ListChevronsUpDown,
  LogOut,
  Maximize,
  Moon,
  Palette,
  PenTool,
  RotateCw,
  Scan,
  Space,
  Sparkle,
  Spline,
  Sun,
  Trash2,
  Type,
  Ungroup,
  UserPen,
} from "lucide-react";
import type { ReactNode } from "react";
import { MAX_FONT_SIZE, MIN_FONT_SIZE } from "../../../config/canvas";
import { browserConfigOf } from "../../../config/nodes/browser.js";
import {
  normalizeTextStyle,
  type TextStyle,
  textStyleCss,
  WEIGHT_CHOICES,
} from "../../../config/textStyle";
import { isVisitorText, withVisitorText } from "../../../config/visitorText";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { BoardItem } from "../../types";
import { BoardFontPicker } from "../BoardFontPicker";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ColorWell } from "../ColorWell";
import { isDrawingConfig } from "../drawing/drawing";
import { isVectorShape } from "../drawing/vectorEdit";
import { LayerFilterTool } from "../filters/LayerFilterTool";
import { isStack } from "../stack/stackCommands";
import { Field, num } from "./barFields";
import { isBrowserLayer } from "./browserWindow";
import { type Box, layerKind, type Reorder } from "./creativeModel";
import { ImageControls } from "./ImageControls";
import { LayerBoxControls } from "./LayerBoxControls";
import { opacityOf, withOpacity } from "./layerOpacity";
import { OpacityField } from "./OpacityField";
import { normalizeAngle, rotationOf } from "./rotate";
import { ShadowTool } from "./ShadowTool";
import { ShapeControls } from "./ShapeControls";
import { TemplateRole } from "./TemplateRole";
import { TextEffects } from "./TextEffects";
import { TextFitControl } from "./TextFitControl";

/**
 * The controls for whatever layer is selected: type for text, paint for
 * shapes, and for every layer its place in the stack and on the artboard.
 */

interface ContextBarProps {
  frame: Box;
  item: BoardItem;
  onDelete: () => void;
  onDuplicate: () => void;
  /** Opens a picture made in the Studio there again, to change it. */
  onEditInStudio?: () => void;
  /** Opens the SVG editor over this layer. Only for an SVG picture. */
  onEditSvg?: () => void;
  /** Opens the Studio to fill the selected shape. */
  onFillFromStudio?: () => void;
  /** Turns the text into vector outlines (⇧⌘O). */
  onOutline?: () => void;
  onPatch: (patch: Partial<BoardItem>) => void;
  onReorder: (how: Reorder) => void;
  /** Opens the Studio's Shader Builder on this layer (⇧H). */
  onShader?: () => void;
  /** Off the frame and back onto the board. */
  onToBoard: () => void;
  /** A vector shape's box fitted to it, or the shape split into letters. */
  onVector?: { fit: () => void; group: () => void; ungroup: () => void };
}

function IconButton({
  children,
  label,
  onClick,
  pressed,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  pressed?: boolean;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={pressed}
      className="creative__icon"
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

const ALIGN_ICON = {
  center: <AlignCenterVertical size={15} />,
  left: <AlignStartVertical size={15} />,
  right: <AlignEndVertical size={15} />,
};

export function TextControls({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const style = item.textStyle ?? null;
  const css = textStyleCss(item);
  const set = (next: Partial<TextStyle>) =>
    onPatch({ textStyle: normalizeTextStyle({ ...(style ?? {}), ...next }) });
  const kit = useActiveBrand()?.kit?.resolvedDoc;
  const accent = kit?.palette[0]?.value ?? "#111111";
  return (
    <>
      <Field icon={<Type size={14} />} label="Font">
        <BoardFontPicker
          onChange={(family) => set({ family })}
          value={style?.family ?? null}
        />
      </Field>
      <Field icon={<ALargeSmall size={15} />} label="Size">
        <input
          className="creative__input creative__input--num"
          max={MAX_FONT_SIZE}
          min={MIN_FONT_SIZE}
          onChange={(e) =>
            onPatch({
              fontSize: Math.min(
                MAX_FONT_SIZE,
                Math.round(num(e.target.value, css.fontSize))
              ),
            })
          }
          type="number"
          value={css.fontSize}
        />
      </Field>
      <Field icon={<Bold size={14} />} label="Weight">
        <Select
          items={WEIGHT_CHOICES}
          onValueChange={(value) => {
            if (value !== null) {
              set({ weight: Number(value) });
            }
          }}
          value={Math.round(css.fontWeight / 100) * 100}
        >
          <SelectTrigger aria-label="Weight" size="sm" tone="board">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {WEIGHT_CHOICES.map((w) => (
              <SelectItem key={w.value} value={w.value}>
                {w.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <ColorWell
        bindPalette
        label="Text color"
        onChange={(color) => set({ color })}
        value={style?.color ?? "#ffffff"}
      />
      <div className="creative__group">
        {(["left", "center", "right"] as const).map((align) => (
          <IconButton
            key={align}
            label={`Align text ${align}`}
            onClick={() => set({ align })}
            pressed={(style?.align ?? "left") === align}
          >
            {ALIGN_ICON[align]}
          </IconButton>
        ))}
        <IconButton
          label="Italic"
          onClick={() => set({ italic: style?.italic ? null : true })}
          pressed={Boolean(style?.italic)}
        >
          <Italic size={15} />
        </IconButton>
        <IconButton
          label="Uppercase"
          onClick={() =>
            set({
              transform: style?.transform === "uppercase" ? null : "uppercase",
            })
          }
          pressed={style?.transform === "uppercase"}
        >
          <CaseUpper size={15} />
        </IconButton>
      </div>
      <Field icon={<ListChevronsUpDown size={15} />} label="Line height">
        <input
          className="creative__input creative__input--num"
          max={3}
          min={0.7}
          onChange={(e) => set({ lineHeight: num(e.target.value, 1.25) })}
          step={0.05}
          type="number"
          value={css.lineHeight}
        />
      </Field>
      {/* Tracking in thousandths of an em, as type tools count it. */}
      <Field icon={<Space size={15} />} label="Tracking">
        <input
          aria-label="Tracking slider"
          className="creative__range"
          max={400}
          min={-150}
          onChange={(e) =>
            set({ letterSpacing: num(e.target.value, 0) / 1000 })
          }
          step={5}
          type="range"
          value={Math.round((style?.letterSpacing ?? 0) * 1000)}
        />
        <input
          aria-label="Tracking"
          className="creative__input creative__input--num"
          max={400}
          min={-150}
          onChange={(e) =>
            set({ letterSpacing: num(e.target.value, 0) / 1000 })
          }
          step={5}
          type="number"
          value={Math.round((style?.letterSpacing ?? 0) * 1000)}
        />
      </Field>
      <IconButton
        label={
          style?.kerning === "none"
            ? "Kerning off: turn the font's kerning on"
            : "Kerning on: turn it off"
        }
        onClick={() =>
          set({ kerning: style?.kerning === "none" ? null : "none" })
        }
        pressed={style?.kerning !== "none"}
      >
        <LetterText size={15} />
      </IconButton>
      <TextEffects accent={accent} onSet={set} style={style} />
    </>
  );
}

/** A browser window in a frame: its bar light or dark (browserWindow.ts). */
function WindowTheme({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const dark = browserConfigOf(item.config).windowTheme === "dark";
  return (
    <IconButton
      label={
        dark ? "Window: dark. Make it light" : "Window: light. Make it dark"
      }
      onClick={() =>
        onPatch({
          config: {
            ...(item.config ?? {}),
            windowTheme: dark ? "light" : "dark",
          },
        })
      }
      pressed={dark}
    >
      {dark ? <Moon size={15} /> : <Sun size={15} />}
    </IconButton>
  );
}

export function ContextBar({
  frame,
  item,
  onDelete,
  onDuplicate,
  onEditInStudio,
  onEditSvg,
  onFillFromStudio,
  onOutline,
  onPatch,
  onReorder,
  onShader,
  onToBoard,
  onVector,
}: ContextBarProps) {
  const kind = layerKind(item);
  const place = (patch: Partial<Box>) => onPatch(patch);
  return (
    <div className="creative__bar">
      {kind === "text" ? (
        <>
          <IconButton
            label="Visitors with the board's edit password can change these words"
            onClick={() =>
              onPatch({
                config: withVisitorText(item, !isVisitorText(item)),
              })
            }
            pressed={isVisitorText(item)}
          >
            <UserPen size={15} />
          </IconButton>
          <TextControls item={item} onPatch={onPatch} />
          <TextFitControl item={item} onPatch={onPatch} />
          {onOutline ? (
            <IconButton
              label="Convert text to a vector shape (⇧⌘O)"
              onClick={onOutline}
            >
              <PenTool size={15} />
            </IconButton>
          ) : null}
        </>
      ) : null}
      <TemplateRole item={item} onPatch={onPatch} />
      {isBrowserLayer(item) ? (
        <WindowTheme item={item} onPatch={onPatch} />
      ) : null}
      {kind === "shape" && isDrawingConfig(item.config) && !isStack(item) ? (
        <ShapeControls
          config={item.config}
          onFillFromStudio={onFillFromStudio}
          onPatch={onPatch}
        />
      ) : null}
      {onVector && isVectorShape(item) ? (
        <>
          <IconButton label="Fit the box to the shape" onClick={onVector.fit}>
            <Scan size={15} />
          </IconButton>
          <IconButton
            label="Ungroup into letters (⇧⌘G)"
            onClick={onVector.ungroup}
          >
            <Ungroup size={15} />
          </IconButton>
        </>
      ) : null}
      {onEditInStudio && kind !== "shape" ? (
        <IconButton
          label="Edit in the Studio: open it with its settings, change it, and update it here"
          onClick={onEditInStudio}
        >
          <Palette size={15} />
        </IconButton>
      ) : null}
      {onShader ? (
        <IconButton
          label="Run this layer through a shader in the Studio (⇧H)"
          onClick={onShader}
        >
          <Sparkle size={15} />
        </IconButton>
      ) : null}
      {onEditSvg ? (
        <IconButton
          label="Edit this SVG here: points, curves, paint, clip, mask, combine"
          onClick={onEditSvg}
        >
          <Spline size={15} />
        </IconButton>
      ) : null}
      {kind === "image" ? (
        <>
          <ImageControls item={item} onPatch={onPatch} />
          <LayerFilterTool item={item} onPatch={onPatch} />
        </>
      ) : null}
      {kind && kind !== "shape" ? (
        <LayerBoxControls item={item} onPatch={onPatch} />
      ) : null}
      <ShadowTool item={item} onPatch={onPatch} variant="layer" />
      {kind ? (
        <OpacityField
          onChange={(v) => onPatch(withOpacity(item, v))}
          value={opacityOf(item)}
        />
      ) : null}
      <span className="creative__divider" />
      <div className="creative__group">
        <IconButton
          label="Align to left edge"
          onClick={() => place({ x: frame.x })}
        >
          <AlignStartVertical size={15} />
        </IconButton>
        <IconButton
          label="Centre horizontally"
          onClick={() =>
            place({ x: Math.round(frame.x + (frame.width - item.width) / 2) })
          }
        >
          <AlignCenterVertical size={15} />
        </IconButton>
        <IconButton
          label="Align to right edge"
          onClick={() => place({ x: frame.x + frame.width - item.width })}
        >
          <AlignEndVertical size={15} />
        </IconButton>
        <IconButton label="Align to top" onClick={() => place({ y: frame.y })}>
          <AlignStartHorizontal size={15} />
        </IconButton>
        <IconButton
          label="Centre vertically"
          onClick={() =>
            place({ y: Math.round(frame.y + (frame.height - item.height) / 2) })
          }
        >
          <AlignCenterHorizontal size={15} />
        </IconButton>
        <IconButton
          label="Align to bottom"
          onClick={() => place({ y: frame.y + frame.height - item.height })}
        >
          <AlignEndHorizontal size={15} />
        </IconButton>
        <IconButton
          label="Fill the artboard"
          onClick={() =>
            place({
              height: frame.height,
              width: frame.width,
              x: frame.x,
              y: frame.y,
            })
          }
        >
          <Maximize size={15} />
        </IconButton>
      </div>
      <Field icon={<RotateCw size={14} />} label="Rotate">
        <input
          aria-label="Rotate slider"
          className="creative__range creative__range--angle"
          max={180}
          min={-180}
          onChange={(e) =>
            onPatch({ rotation: normalizeAngle(num(e.target.value, 0)) })
          }
          step={1}
          type="range"
          value={rotationOf(item)}
        />
        <input
          aria-label="Rotate degrees"
          className="creative__input creative__input--num"
          max={180}
          min={-180}
          onChange={(e) =>
            onPatch({ rotation: normalizeAngle(num(e.target.value, 0)) })
          }
          step={1}
          type="number"
          value={rotationOf(item)}
        />
      </Field>
      <span className="creative__divider" />
      <div className="creative__group">
        <IconButton
          label="Bring to front (⇧⌘])"
          onClick={() => onReorder("front")}
        >
          <ArrowUpToLine size={15} />
        </IconButton>
        <IconButton
          label="Bring forward (⌘])"
          onClick={() => onReorder("forward")}
        >
          <ArrowUp size={15} />
        </IconButton>
        <IconButton
          label="Send backward (⌘[)"
          onClick={() => onReorder("backward")}
        >
          <ArrowDown size={15} />
        </IconButton>
        <IconButton
          label="Send to back (⇧⌘[)"
          onClick={() => onReorder("back")}
        >
          <ArrowDownToLine size={15} />
        </IconButton>
        <IconButton label="Duplicate (⌘D)" onClick={onDuplicate}>
          <Copy size={15} />
        </IconButton>
        <IconButton label="Eject from the frame (⇧B)" onClick={onToBoard}>
          <LogOut size={15} />
        </IconButton>
        <IconButton label="Delete" onClick={onDelete}>
          <Trash2 size={15} />
        </IconButton>
      </div>
    </div>
  );
}
