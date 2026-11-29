import type { IconSvgElement } from "@hugeicons/react";
import {
  AlignSelectionIcon,
  EaseCurveControlPointsIcon,
  OvalIcon,
  PenTool01Icon,
  SquareIcon,
  TextFontIcon,
} from "@hugeicons-pro/core-stroke-sharp";
import ColorPickerIcon from "@hugeicons-pro/core-stroke-sharp/ColorPickerIcon";
import HexagonIcon from "@hugeicons-pro/core-stroke-sharp/HexagonIcon";
import LinerIcon from "@hugeicons-pro/core-stroke-sharp/LinerIcon";
import PenLineIcon from "@hugeicons-pro/core-stroke-sharp/PenLineIcon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import TriangleIcon from "@hugeicons-pro/core-stroke-sharp/TriangleIcon";
import type { ToolName } from "./tools";

/** The SVG editor's drawing tools, in the order the tool bar shows them. */

interface ToolItem {
  icon: IconSvgElement;
  key: string;
  label: string;
  name: ToolName;
  title: string;
}

export const TOOLS: ToolItem[] = [
  {
    icon: AlignSelectionIcon,
    key: "v",
    label: "Select",
    name: "select",
    title: "Select and move (V)",
  },
  {
    icon: EaseCurveControlPointsIcon,
    key: "a",
    label: "Points",
    name: "direct",
    title: "Edit points and curves (A)",
  },
  {
    icon: PenTool01Icon,
    key: "p",
    label: "Pen",
    name: "pen",
    title: "Draw Bézier paths (P)",
  },
  {
    icon: PenLineIcon,
    key: "n",
    label: "Pencil",
    name: "pencil",
    title: "Pencil: draw freehand (N)",
  },
  {
    icon: SquareIcon,
    key: "r",
    label: "Rect",
    name: "rect",
    title: "Rectangle (R)",
  },
  {
    icon: OvalIcon,
    key: "e",
    label: "Ellipse",
    name: "ellipse",
    title: "Ellipse (E)",
  },
  {
    icon: LinerIcon,
    key: "l",
    label: "Line",
    name: "line",
    title: "Line: Shift holds it to 45° (L)",
  },
  {
    icon: TriangleIcon,
    key: "y",
    label: "Triangle",
    name: "triangle",
    title: "Triangle (Y)",
  },
  {
    icon: HexagonIcon,
    key: "o",
    label: "Polygon",
    name: "polygon",
    title: "Polygon (O)",
  },
  {
    icon: StarIcon,
    key: "s",
    label: "Star",
    name: "star",
    title: "Star (S)",
  },
  {
    icon: TextFontIcon,
    key: "t",
    label: "Text",
    name: "text",
    title: "Text: click to type (T)",
  },
  {
    icon: ColorPickerIcon,
    key: "i",
    label: "Eyedropper",
    name: "eyedropper",
    title: "Eyedropper: click a shape to take its paint (I)",
  },
];
