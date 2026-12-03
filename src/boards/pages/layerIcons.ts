import {
  AlignLeft,
  AppWindow,
  BadgeCheck,
  Blend,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleUser,
  Columns2,
  Component,
  Frame,
  Gauge,
  Hexagon,
  ImageIcon,
  Link,
  ListOrdered,
  LoaderCircle,
  type LucideIcon,
  Menu,
  MessageSquare,
  MessageSquareText,
  Minus,
  Navigation,
  Palette,
  PanelRight,
  PanelsTopLeft,
  PanelTop,
  RectangleHorizontal,
  Shapes,
  Square,
  SquareCheck,
  SquareDashed,
  Table,
  Tag,
  Tags,
  TextCursorInput,
  TriangleAlert,
  Type,
  Upload,
} from "lucide-react";
import { layerText } from "../../../config/conceptKinds.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { kindLabel } from "../../components/admin/ConceptControls";

/** One glyph per layer kind for the Layers panel, as Framer's tree has. */
const KIND_ICONS: Partial<Record<ReviewConceptElement["kind"], LucideIcon>> = {
  accordion: ChevronsDownUp,
  alert: TriangleAlert,
  avatar: CircleUser,
  badge: BadgeCheck,
  button: RectangleHorizontal,
  buttonGroup: Columns2,
  canvas: Palette,
  card: PanelTop,
  checkbox: SquareCheck,
  dialog: AppWindow,
  divider: Minus,
  framer: Frame,
  group: SquareDashed,
  icon: Shapes,
  image: ImageIcon,
  input: TextCursorInput,
  label: Tag,
  link: Link,
  logo: Hexagon,
  menu: Menu,
  navbar: Navigation,
  orderedList: ListOrdered,
  panel: PanelRight,
  progress: Gauge,
  select: ChevronsUpDown,
  shader: Blend,
  skeleton: LoaderCircle,
  table: Table,
  tabs: PanelsTopLeft,
  tag: Tags,
  text: Type,
  textarea: AlignLeft,
  toast: MessageSquare,
  tooltip: MessageSquareText,
  upload: Upload,
};

/** A stateful group is a component, and draws as one. */
export const layerIcon = (el: ReviewConceptElement): LucideIcon =>
  el.group?.stateful ? Component : (KIND_ICONS[el.kind] ?? Square);

/** What an unnamed layer is called in the tree: its kind, as Framer names
 * an empty Stack "Stack". */
export const layerKindName = (kind: ReviewConceptElement["kind"]): string =>
  kind === "group" ? "Layout group" : kindLabel(kind);

/** A layer's name in the tree: its own words, else its kind. */
export const layerLabel = (el: ReviewConceptElement): string =>
  el.stateName?.trim() || layerText(el) || layerKindName(el.kind);
