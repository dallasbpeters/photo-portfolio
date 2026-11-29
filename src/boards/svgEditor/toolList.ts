import type { IconSvgElement } from "@hugeicons/react";
import {
  AlignSelectionIcon,
  EaseCurveControlPointsIcon,
  OvalIcon,
  PenTool01Icon,
  SquareIcon,
  TextFontIcon,
} from "@hugeicons-pro/core-stroke-sharp";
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
    icon: TextFontIcon,
    key: "t",
    label: "Text",
    name: "text",
    title: "Text: click to type (T)",
  },
];
