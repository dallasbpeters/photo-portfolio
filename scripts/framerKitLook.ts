/**
 * The look controls a kit component has in Framer's panel: a button's link,
 * fill, text color, radius, padding and font. Each starts at the kit's own
 * value, so the component is the kit style until a control is changed, and
 * each is written onto the root element's inline style by the wrapper.
 */

type Look =
  | "border"
  | "color"
  | "disabled"
  | "fill"
  | "font"
  | "fullWidth"
  | "hoverColor"
  | "hoverFill"
  | "indicator"
  | "link"
  | "padding"
  | "radius";

interface Style {
  [property: string]: string | undefined;
}

export interface LookCode {
  /** Property controls, one per line. */
  controls: string[];
  /** Statements in the wrapper that set style, hover, attrs and as. */
  lines: string[];
  /** The component's own props these controls set: they get no other control. */
  props: string[];
}

type LookPart = Omit<LookCode, "props"> & { props?: string[] };

/** The arrow an accordion starts with: Hugeicons' arrow-down-01. */
const ARROW =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" color="currentColor" fill="none"><path d="M6 9L12 15L18 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>';

/**
 * The wrapper's lines for a pasted SVG: scripts and event attributes taken
 * out, its own size dropped so it fills the box the size control sets.
 */
const INDICATOR_LINES = [
  String.raw`const iconSvg = String(props.iconSvg || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "").replace(/<svg\b([^>]*)>/i, (_all: string, attrs: string) => "<svg" + attrs.replace(/\s(width|height)="[^"]*"/gi, "") + ' width="100%" height="100%">')`,
  'if (iconSvg) inner.icon = <span aria-hidden="true" style={{ display: "inline-flex", width: props.iconSize, height: props.iconSize, color: props.iconColor || undefined }} dangerouslySetInnerHTML={{ __html: iconSvg }} />',
];

const LOOKS: Record<string, Look[]> = {
  accordion: ["indicator"],
  badge: ["fill", "color", "border", "radius", "padding", "font"],
  button: [
    "link",
    "disabled",
    "fullWidth",
    "fill",
    "color",
    "border",
    "hoverFill",
    "hoverColor",
    "radius",
    "padding",
    "font",
  ],
  label: ["color", "font"],
  link: ["link", "color", "hoverColor", "font"],
  tag: ["fill", "color", "border", "radius", "padding", "font"],
  text: ["color", "font"],
  tooltip: ["fill", "color", "radius", "padding", "font"],
};

/** A color Framer's color control can start at. */
const PLAIN_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([^()]*\)|hsla?\([^()]*\))$/i;
const LAST_COLOR = /(#[0-9a-f]{3,8}|rgba?\([^()]*\)|hsla?\([^()]*\))\s*$/i;
const LENGTHS = /^\d+(\.\d+)?px( \d+(\.\d+)?px){0,3}$/;

const text = (value: unknown): string => JSON.stringify(value);

const color = (title: string, start: string | undefined, about: string) =>
  `{ type: ControlType.Color, title: ${text(title)}, ${
    start && PLAIN_COLOR.test(start)
      ? `defaultValue: ${text(start)}`
      : "optional: true"
  }, description: ${text(about)} }`;

/**
 * A CSS shorthand of one to four lengths as one length or all four.
 *
 * Framer's padding and radius controls take one value or four. Given two
 * ("4px 6px") they start at 0px, and the component loses its padding.
 */
const fourSides = (value: string): string => {
  const [top, right = top, bottom = top, left = right] = value.split(" ");
  return top === right && top === bottom && top === left
    ? top
    : `${top} ${right} ${bottom} ${left}`;
};

const lengths = (
  kind: string,
  title: string,
  start: string | undefined,
  about: string
) =>
  `{ type: ControlType.${kind}, title: ${text(title)}${
    start && LENGTHS.test(start)
      ? `, defaultValue: ${text(fourSides(start))}`
      : ""
  }, description: ${text(about)} }`;

const borderColor = (style: Style): string | undefined =>
  style.borderColor ?? LAST_COLOR.exec(style.border ?? "")?.[1];

const BORDER_WIDTH = /^(\d+(?:\.\d+)?)px/;
const NO_COLOR = new Set(["transparent", "none", ""]);

/**
 * A border control with a width, a style and a color, starting at the kit's.
 *
 * A color alone was not enough: most badges and tags have a border 0px wide,
 * so a new color changed nothing that could be seen. A kit border with no
 * color starts at the text color, so a width set in the panel shows at once.
 */
const borderControl = (rest: Style): string => {
  const width = Number(
    BORDER_WIDTH.exec(rest.borderTopWidth ?? rest.border ?? "")?.[1] ?? 0
  );
  const kitColor = borderColor(rest) ?? "";
  const start = {
    borderColor: NO_COLOR.has(kitColor) ? (rest.color ?? "#000000") : kitColor,
    borderStyle: "solid",
    borderWidth: width,
  };
  return `{ type: ControlType.Border, title: "Border", defaultValue: ${JSON.stringify(start)}, description: "Its border: the width, the style and the color. A width of 0 shows no border." }`;
};

/** The controls and wrapper lines for one look, from the kit's own values. */
const one = (look: Look, kind: string, rest: Style, hover: Style): LookPart => {
  switch (look) {
    case "link": {
      const tag = kind === "button" ? ' as = "a"; attrs.type = undefined;' : "";
      const display = rest.display ? "" : ' style.display = "inline-block";';
      return {
        controls: [
          '    link: { type: ControlType.Link, title: "Link", description: "Where it goes when it is clicked." },',
          '    newTab: { type: ControlType.Boolean, title: "New Tab", defaultValue: false, hidden: (props: any) => !props.link, description: "Opens the link in a new tab." },',
        ],
        lines: [
          `if (props.link) {${tag} attrs.href = props.link; style.textDecoration = "none";${display} }`,
          'if (props.link && props.newTab) { attrs.target = "_blank"; attrs.rel = "noopener" }',
        ],
      };
    }
    case "indicator":
      return {
        controls: [
          `    iconSvg: { type: ControlType.String, title: "Icon SVG", displayTextArea: true, defaultValue: ${text(ARROW)}, description: "The open and close icon, as SVG code. Paste any icon's SVG here. It turns when the accordion opens." },`,
          '    iconSize: { type: ControlType.Number, title: "Icon Size", defaultValue: 24, min: 8, max: 96, step: 1, unit: "px", displayStepper: true, description: "The icon\'s width and height." },',
          '    iconColor: { type: ControlType.Color, title: "Icon Color", optional: true, description: "The icon\'s color. With none, it has the text color." },',
        ],
        lines: INDICATOR_LINES,
        // The pasted SVG is the icon: a second "Icon" box of words did nothing.
        props: ["icon"],
      };
    case "disabled":
      return {
        controls: [
          '    disabled: { type: ControlType.Boolean, title: "Disabled", defaultValue: false, description: "It cannot be clicked, and shows it." },',
        ],
        lines: [
          'if (props.disabled) { attrs.disabled = true; attrs["aria-disabled"] = true; style.opacity = 0.5; style.cursor = "not-allowed"; style.pointerEvents = "none" }',
        ],
      };
    case "fullWidth":
      return {
        controls: [
          '    fullWidth: { type: ControlType.Boolean, title: "Full Width", defaultValue: false, description: "It takes the whole width it is given." },',
        ],
        lines: [
          'if (props.fullWidth) { style.width = "100%"; style.textAlign = "center" }',
        ],
      };
    case "fill":
      return {
        controls: [
          `    fill: ${color("Fill", rest.background ?? rest.backgroundColor, "Its background color.")},`,
        ],
        lines: ["if (props.fill) style.background = props.fill"],
      };
    case "color":
      return {
        controls: [
          `    color: ${color("Text Color", rest.color, "The color of its words.")},`,
        ],
        lines: ["if (props.color) style.color = props.color"],
      };
    case "border":
      return {
        controls: [`    border: ${borderControl(rest)},`],
        lines: [
          // A color alone is what this control gave before it had a width.
          'if (typeof props.border === "string") style.borderColor = props.border',
          'if (props.border && typeof props.border === "object") { style.borderStyle = props.border.borderStyle; style.borderColor = props.border.borderColor; for (const side of ["Top", "Right", "Bottom", "Left"]) style["border" + side + "Width"] = props.border["border" + side + "Width"] ?? props.border.borderWidth }',
        ],
      };
    case "hoverFill":
      return {
        controls: [
          `    hoverFill: ${color("Hover Fill", hover.background ?? hover.backgroundColor, "Its background while pointed at.")},`,
        ],
        lines: ["if (props.hoverFill) hover.background = props.hoverFill"],
      };
    case "hoverColor":
      return {
        controls: [
          `    hoverColor: ${color("Hover Text", hover.color, "The color of its words while pointed at.")},`,
        ],
        lines: ["if (props.hoverColor) hover.color = props.hoverColor"],
      };
    case "radius":
      return {
        controls: [
          `    radius: ${lengths("BorderRadius", "Radius", rest.borderRadius, "How round its corners are.")},`,
        ],
        lines: ["if (props.radius) style.borderRadius = props.radius"],
      };
    case "padding":
      return {
        controls: [
          `    padding: ${lengths("Padding", "Padding", rest.padding, "The room around its words.")},`,
        ],
        lines: ["if (props.padding) style.padding = props.padding"],
      };
    default:
      return {
        controls: [
          '    customFont: { type: ControlType.Boolean, title: "Custom Font", defaultValue: false, description: "Use a font chosen here, not the kit\'s." },',
          '    font: { type: ControlType.Font, title: "Font", controls: "extended", defaultFontType: "sans-serif", hidden: (props: any) => !props.customFont, description: "The font, size and spacing of its words." },',
        ],
        lines: [
          "if (props.customFont && props.font) Object.assign(style, props.font)",
        ],
      };
  }
};

/** The look controls of a component of this kind, started at its kit values. */
export const lookOf = (kind: string, rest: Style, hover: Style): LookCode => {
  const parts = (LOOKS[kind] ?? []).map((look) => one(look, kind, rest, hover));
  return {
    controls: parts.flatMap((part) => part.controls),
    lines: parts.flatMap((part) => part.lines),
    props: parts.flatMap((part) => part.props ?? []),
  };
};
