/** The handful of Framer layers and effects that need a hand-made plain version. */
import { literal, objectMap, print, Unsupported } from "./ast.mjs";
import { cssTransition, printRule } from "./css.mjs";

/** Marketplace effects that a few lines of plain CSS can stand in for. */
const PLAIN_EFFECTS = {
  withMenuLinkHoverEffect: (selector) => [
    [`${selector} > *`, [["transition", "opacity 0.2s ease-out"]]],
    [`${selector}:has(> :hover) > :not(:hover)`, [["opacity", "0.5"]]],
  ],
};
/** Marketplace pieces that a component works without, and what goes missing. */
const LEFT_OUT = {
  BYQCardInvert:
    "the card hover that inverts its colors (from the BYQ Genesis kit)",
  BYQTextScrub:
    "the headline that fills in word by word while you scroll (from the BYQ Genesis kit)",
  Rv_op2: "the fade-in while you scroll (from the BYQ Genesis kit)",
  Search: "the search button, which is Framer's own site search",
};

/** True when the component can do without a marketplace piece; notes it. */
export const leaveOut = (context, name) => {
  if (!(name in LEFT_OUT)) {
    return false;
  }
  context.notes.add(LEFT_OUT[name]);
  return true;
};

export const plainEffect = (context, name, selector) => {
  const rules = PLAIN_EFFECTS[name]?.(selector);
  for (const [target, declarations] of rules ?? []) {
    context.extraRules.push({
      declarations: new Map(declarations),
      media: "",
      selector: target,
    });
  }
  return Boolean(rules);
};

const kebabId = (name) => name.replace(/[^\w-]/g, "");

/** A vector set's drawing: its SVG, with the colors handed in from outside. */
const emitInstance = (node, context, { inlineStyle }) => {
  const { layers, model, project } = context;
  const component = print(node.attributes.get("Component"));
  const { imported } = model.props.get(component) ?? {};
  const source = imported && project.module(model.imports.get(imported).from);
  let svg = source?.match(/const svg='(<svg.*?<\/svg>)'/s)?.[1];
  if (!svg) {
    throw new Unsupported("a drawing it can't find");
  }
  const className = layers.nameOf(node, "drawing");
  const inline = new Map();
  layers.paint(node, className, inline);
  const helpers = layers.helpersFor(className, inline);
  for (const [name, value] of node.style) {
    if (name.startsWith("--")) {
      const color = helpers.value(value, name.slice(2));
      svg = svg.replaceAll(
        new RegExp(
          `var\\(${name}, (?:var\\([^()]*(?:\\([^()]*\\))?[^()]*\\)|[^()]+)\\)`,
          "g"
        ),
        color
      );
    }
  }
  svg = svg
    .replace(/ id="[^"]*"/g, "")
    .replace("<svg ", '<svg width="100%" height="100%" ');
  const constant = `${className
    .split("__")
    .at(-1)
    .replace(/-(\w)/g, (_, letter) => letter.toUpperCase())}Svg`;
  context.wrapped.set(constant, `const ${constant} = ${JSON.stringify(svg)};`);
  return `<div className="${className}"${inlineStyle(inline)} dangerouslySetInnerHTML={{ __html: ${constant} }} />`;
};

const flat = (nodes) =>
  nodes.flatMap((node) =>
    node.kind === "fragment" ? flat(node.children) : [node]
  );

const PLACES = {
  center: [
    ["left", "50%"],
    ["right", "auto"],
    ["transform", "translateX(-50%)"],
  ],
  end: [
    ["left", "auto"],
    ["right", "0"],
    ["transform", "none"],
  ],
  start: [
    ["left", "0"],
    ["right", "auto"],
    ["transform", "none"],
  ],
};

const placeOf = (attributes) => {
  const read = (name, fallback) =>
    literal(attributes.get(name)).value ?? fallback;
  const x = read("offsetX", 0);
  const y = read("offsetY", 0);
  const place = PLACES[read("alignment", "center")] ?? PLACES.center;
  return [
    ["top", y < 0 ? `calc(100% + ${y}px)` : "100%"],
    // The gap is part of the menu, so the pointer can cross it.
    ["padding-top", y > 0 ? `${y}px` : "0"],
    ...place,
    ["margin-left", x ? `${x}px` : "0"],
  ];
};

/** A menu that opens under a layer, next to it in the page instead of on top of it. */
const emitOverlay = (node, context, { emitChildren }) => {
  const { block, scope, sheet } = context;
  const [render] = node.children;
  const isMenu = (part) =>
    part.kind === "when" && print(part.test) === `${render.param}.visible`;
  let parts = flat([render.child]);
  let open = parts.find(isMenu);
  let triggers = parts.filter((part) => part !== open);
  if (!open && triggers.length === 1) {
    // The menu sits inside the layer that opens it.
    const [holder] = triggers;
    parts = flat(holder.children);
    open = parts.find(isMenu);
    triggers = [{ ...holder, children: parts.filter((part) => part !== open) }];
  }
  if (!open) {
    throw new Unsupported("an overlay that isn't a menu");
  }
  const [menu] = flat([open.child]);
  if (menu.tag !== "Floating" || triggers.length !== 1) {
    throw new Unsupported("an overlay that isn't a menu");
  }
  scope.used.menu = true;
  const name = render.param;
  const className = `${block}__${kebabId(name).replace(/^overlay/, "menu")}`;
  const add = (target, entries) => {
    for (const [property, value] of entries) {
      sheet.add(target, property, value);
    }
  };
  add({ element: className }, [
    ["position", "absolute"],
    ["z-index", String(literal(menu.attributes.get("zIndex")).value ?? 1)],
    ...placeOf(menu.attributes),
  ]);
  for (const [id, changed] of menu.overrides) {
    add(
      { element: className, ...context.layers.stateOf(id) },
      placeOf(new Map([...menu.attributes, ...changed]))
    );
  }
  const trigger = emitChildren(triggers);
  const popover = `{menu === "${name}" && <div className="${className}">${emitChildren(menu.children)}</div>}`;
  const close = ' onMouseLeave={() => setMenu("")}';
  if (/^<div\b/.test(trigger) && trigger.endsWith("</div>")) {
    return `${trigger.replace(/^<div/, `<div${close}`).slice(0, -6)}${popover}</div>`;
  }
  const anchor = `${className}-anchor`;
  add({ element: anchor }, [
    ["flex", "none"],
    ["position", "relative"],
  ]);
  return `<div className="${anchor}"${close}>${trigger}${popover}</div>`;
};

export const emitSpecial = (node, context, tools) => {
  if (node.tag === "Overlay") {
    return emitOverlay(node, context, tools);
  }
  if (node.tag === "Instance") {
    return emitInstance(node, context, tools);
  }
  throw new Unsupported(`a ${node.tag} layer`);
};

const IDLE = {
  opacity: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  scale: 1,
  skewX: 0,
  skewY: 0,
  x: 0,
  y: 0,
};

const moves = (state) =>
  Object.entries(state ?? {}).filter(
    ([name, value]) => name in IDLE && IDLE[name] !== value
  );

const frame = (state) => {
  const out = [];
  const parts = [];
  for (const [name, value] of moves(state)) {
    if (name === "opacity") {
      out.push(["opacity", String(value < 0.01 ? 0 : value)]);
    } else if (name === "scale") {
      parts.push(`scale(${value})`);
    } else {
      parts.push(
        name === "x" || name === "y"
          ? `translate${name.toUpperCase()}(${value}px)`
          : `${name}(${value}deg)`
      );
    }
  }
  if (parts.length > 0) {
    out.push(["transform", parts.join(" ")]);
  }
  return out;
};

/** Framer's appear, hover and loop effects as keyframes and `:hover` rules. */
export const paintEffects = (context) => {
  const { block, layers, model } = context;
  const read = (node) => {
    const real =
      node?.type === "Identifier" ? model.constants.get(node.name) : node;
    if (!real) {
      return null;
    }
    const entries = objectMap(real);
    const state = {};
    for (const [name, value] of entries) {
      const inner = name === "transition" ? read(value) : literal(value).value;
      state[name] = inner;
    }
    return state;
  };
  for (const [index, { className, element }] of context.effects.entries()) {
    const { attributes } = element;
    if (
      attributes.has("__framer__loop") &&
      moves(read(attributes.get("__framer__loop"))).length > 0
    ) {
      throw new Unsupported("a looping animation");
    }
    const hover = read(attributes.get("whileHover"));
    if (hover) {
      const move = cssTransition(hover.transition);
      context.extraRules.push(
        {
          declarations: new Map([
            [
              "transition",
              `transform ${move?.duration ?? "0.2s"} ${move?.easing ?? "ease"}`,
            ],
          ]),
          media: "",
          selector: `.${className}`,
        },
        {
          declarations: new Map(frame(hover)),
          media: "",
          selector: `.${className}:hover`,
        }
      );
    }
    const from = read(attributes.get("initial"));
    const to = read(attributes.get("animate"));
    if (from && to && moves(from).length > 0) {
      const move = cssTransition(to.transition);
      const name = `${block}-appear${index > 0 ? `-${index + 1}` : ""}`;
      context.extraRules.push({
        declarations: new Map([
          [
            "animation",
            [name, move.duration, move.easing, move.delay, "both"]
              .filter(Boolean)
              .join(" "),
          ],
        ]),
        media: "",
        selector: `.${className}`,
      });
      context.keyframes.push(
        `@keyframes ${name} {\n${printRule("from", frame(from), "  ")}}\n`
      );
    }
  }
  layers.done = true;
};
