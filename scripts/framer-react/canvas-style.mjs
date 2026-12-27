/** Turns one layer's Framer styles into plain declarations on a sheet. */
import { literal, print } from "./ast.mjs";
import { cssName, cssNumber, four } from "./css.mjs";

const TRANSFORMS = [
  "transformPerspective",
  "x",
  "y",
  "z",
  "scale",
  "scaleX",
  "scaleY",
  "rotate",
  "rotateX",
  "rotateY",
  "skewX",
  "skewY",
];
const TRANSFORM_CSS = {
  transformPerspective: ["perspective", "px"],
  x: ["translateX", "px"],
  y: ["translateY", "px"],
  z: ["translateZ", "px"],
};
const REST = { scale: 1, scaleX: 1, scaleY: 1 };
const CORNERS = [
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
];
const SIDES = ["top", "right", "bottom", "left"];

/** Layout lines that only spell out what a browser does anyway. */
const DEFAULTS = new Set([
  "align-content: center",
  "align-content: flex-end",
  "align-content: flex-start",
  "flex-direction: row",
  "flex-wrap: nowrap",
  "gap: 0px",
  "height: auto",
  "order: 0",
  "overflow: visible",
  "padding: 0px",
  "padding: 0px 0px 0px 0px",
  "justify-content: flex-start",
]);

/** One layout declaration from Framer's CSS, or nothing when it is noise. */
export const layoutDeclaration = (name, value, isBase) => {
  if (
    name.startsWith("--") ||
    name === "" ||
    ["-webkit-box-orient", "corner-shape", "will-change", "word-wrap"].includes(
      name
    )
  ) {
    return name === "-webkit-box-orient" ? [[name, value]] : [];
  }
  const plain = value
    .replace("var(--overflow-clip-fallback, clip)", "clip")
    .replace("calc(var(--framer-viewport-height, 100vh) * 1)", "100vh")
    .replace("var(--framer-viewport-height, 100vh)", "100vh");
  if (isBase && DEFAULTS.has(`${name}: ${plain}`)) {
    return [];
  }
  return [[name, plain]];
};

const transformText = (parts, value, before) => {
  const pieces = before ? [before] : [];
  for (const name of TRANSFORMS) {
    if (parts.has(name)) {
      const node = parts.get(name);
      const constant = literal(node);
      if (constant.ok && constant.value === (REST[name] ?? 0)) {
        continue;
      }
      const [fn, unit] = TRANSFORM_CSS[name] ?? [
        name,
        /^(rotate|skew)/.test(name) ? "deg" : "",
      ];
      const amount = constant.ok
        ? `${constant.value}${typeof constant.value === "number" ? unit : ""}`
        : value(node, name, unit);
      pieces.push(`${fn}(${amount})`);
    }
  }
  return pieces.join(" ") || "none";
};

/** `translate(-50%, -50%) ${t}` puts a fixed move in front of the rest. */
export const fixedTransform = (template) =>
  template
    ? (print(template)
        .match(/`([^`$]*)\$/)?.[1]
        .trim() ?? "")
    : "";

const cornersOf = (style, below, value) => {
  const found = CORNERS.filter((name) => style.has(name));
  if (found.length === 0) {
    return [];
  }
  if (found.length === 4 || below) {
    const corners = CORNERS.map((name) => style.get(name) ?? below?.get(name));
    if (corners.every(Boolean)) {
      return [
        ["border-radius", four(corners.map((node) => radius(node, value)))],
      ];
    }
  }
  return found.map((name) => [cssName(name), radius(style.get(name), value)]);
};

const radius = (node, value) => {
  // `radiusForCorner(radius, 0)`: the prop is already a CSS radius.
  if (
    node.type === "CallExpression" &&
    node.callee.name === "radiusForCorner"
  ) {
    return value(node.arguments[0], "radius");
  }
  return value(node, "borderRadius");
};

const isWidth = (name) => /^--border-(top|right|bottom|left)-width$/.test(name);

/** `(border?.borderTopWidth ?? border?.borderWidth) + "px"` */
const borderProp = (node) =>
  print(node).match(/(\w+)\?\.border(?:Top|Right|Bottom|Left)?Width/)?.[1];

const borderOf = (style, below, helpers) => {
  const { propValue, value } = helpers;
  const out = [];
  const widths = SIDES.map((side) => {
    const name = `--border-${side}-width`;
    return style.get(name) ?? below?.get(name);
  });
  if ([...style.keys()].some(isWidth) && widths.every(Boolean)) {
    const prop = borderProp(widths[0]);
    out.push([
      "border-width",
      prop
        ? propValue(prop, "borderWidth")
        : four(
            widths.map((node) =>
              value(node, "borderWidth").replace(/^0px$/, "0")
            )
          ),
    ]);
  }
  for (const part of ["style", "color"]) {
    const node = style.get(`--border-${part}`);
    if (node) {
      const name = part === "style" ? "borderStyle" : "borderColor";
      const prop = print(node).match(/^(\w+)\?\.border(Style|Color)$/)?.[1];
      out.push([
        `border-${part}`,
        prop ? propValue(prop, name) : value(node, name),
      ]);
    }
  }
  return out;
};

/**
 * Declarations for one state of a layer: its own box and its border line.
 * `below` is the state it builds on, for values that only work as a whole.
 */
export const styleDeclarations = (style, below, helpers) => {
  const { fixed = "", value } = helpers;
  const box = [];
  const transforms = new Map(
    [...(below ?? []), ...style].filter(([name]) => TRANSFORMS.includes(name))
  );
  if (
    [...style.keys()].some((name) => TRANSFORMS.includes(name)) ||
    (fixed && !below)
  ) {
    const text = transformText(transforms, value, fixed);
    if (text !== "none" || below) {
      box.push(["transform", text]);
    }
  }
  if (["originX", "originY"].some((name) => style.has(name))) {
    const side = (name) => {
      const found = literal(style.get(name) ?? below?.get(name));
      return found.ok && found.value !== undefined
        ? `${found.value * 100}%`
        : "50%";
    };
    box.push(["transform-origin", `${side("originX")} ${side("originY")}`]);
  }
  box.push(...cornersOf(style, below, value));
  for (const [name, node] of style) {
    if (
      TRANSFORMS.includes(name) ||
      CORNERS.includes(name) ||
      name.startsWith("origin") ||
      name.startsWith("--") ||
      name === "willChange"
    ) {
      continue;
    }
    const text = value(node, name);
    if (text !== "none" || below || !/filter/i.test(name)) {
      box.push([cssName(name), text]);
    }
  }
  return { border: borderOf(style, below, helpers), box };
};

export const cssLiteral = (name, constant) =>
  typeof constant === "string" ? constant : cssNumber(name, constant);
