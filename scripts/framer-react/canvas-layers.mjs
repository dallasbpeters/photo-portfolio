/** Names each layer and puts its layout, colors, borders and states on a sheet. */
import { literal } from "./ast.mjs";
import { isNumberProp } from "./canvas-scope.mjs";
import {
  cssLiteral,
  fixedTransform,
  layoutDeclaration,
  styleDeclarations,
} from "./canvas-style.mjs";
import { cssName, cssTransition } from "./css.mjs";
import { kebab, uniqueNames } from "./names.mjs";

const ANIMATED =
  /^(background(-color|-position|-size)?|border-(color|radius|width)|.*-radius|bottom|box-shadow|color|filter|-webkit-filter|(-webkit-)?backdrop-filter|gap|height|left|letter-spacing|max-(height|width)|min-(height|width)|opacity|padding|right|top|transform|width)$/;

/** Which layer, variant and gesture each compiled CSS rule is about. */
export const indexCss = (model) => {
  const byClass = new Map();
  let order = 0;
  const variants = new Map(
    Object.entries(model.classNames).map(([id, name]) => [name, id])
  );
  for (const rule of model.css) {
    for (const selector of rule.selectors) {
      if (/\[data-|::?(before|after|-webkit)/.test(selector)) {
        continue;
      }
      const classes = [...selector.matchAll(/\.([\w-]+)/g)].map(
        ([, name]) => name
      );
      const pressed = classes.includes("pressed") ? "active" : "";
      const gesture = classes.includes("hover") ? "hover" : pressed;
      const variant = classes.find((name) => variants.has(name));
      const target = classes.findLast(
        (name) =>
          !(variants.has(name) || name === "hover" || name === "pressed")
      );
      const list = byClass.get(target) ?? [];
      list.push({
        declarations: rule.declarations,
        gesture,
        order,
        variant: variant ? variants.get(variant) : "",
      });
      order += 1;
      byClass.set(target, list);
    }
  }
  return byClass;
};

const HASHED = /var\(--([\da-z]{5,7})\)/g;

export const createLayers = (context) => {
  const { block, model, scope, sheet } = context;
  const css = indexCss(model);
  const unique = uniqueNames([], "-");
  const rootVars = new Map();
  const varNames = uniqueNames([], "-");
  const seen = new Map();

  const stateOf = (key) => {
    const [, id, gesture] = key.match(/^(.*?)(?:-(hover|pressed))?$/);
    return {
      gesture: gesture === "pressed" ? "active" : (gesture ?? ""),
      variant: scope.titles.get(id) ?? "",
    };
  };

  /** A prop-driven value becomes one CSS variable, set on the component. */
  const variable = (code, wanted, inline) => {
    const store = scope.lists.some(({ item }) =>
      new RegExp(`\\b${item}\\b`).test(code)
    )
      ? inline
      : rootVars;
    const found = [...store].find(([, value]) => value === code);
    if (found) {
      return `var(${found[0]})`;
    }
    const simple = code.match(/^(?:`\$\{)?([\w.]+)(?:\}(?:px|deg)`)?$/)?.[1];
    const name = `--${block}-${varNames(kebab(simple ? simple.replace(/^\w+\.(?=\w+$)/, (part) => (scope.lists.length > 0 ? "" : part)) : wanted))}`;
    store.set(name, code);
    return `var(${name})`;
  };

  const helpersFor = (className, inline, element) => {
    /** `var(--9hujrq)`: a prop that Framer keeps in a variable of its own. */
    const named = (text, name) =>
      text.replace(HASHED, (whole, id) => {
        const node =
          element?.style.get(`--${id}`) ?? model.rootStyle?.get(`--${id}`);
        return node ? value(node, name) : whole;
      });
    const value = (node, name, unit = "px") => {
      const code = scope.run(node);
      const constant = literal(scope.rewriter.convert(node));
      if (constant.ok) {
        const text = cssLiteral(name, constant.value);
        return typeof text === "string" ? named(text, name) : text;
      }
      const suffix = cssLiteral(name, 1) === "1" ? "" : unit;
      const withUnit =
        isNumberProp(node, model) && suffix ? `\`\${${code}}${suffix}\`` : code;
      const part =
        className === block
          ? name
          : `${className.replace(`${block}__`, "")}-${name}`;
      return variable(withUnit, part, inline);
    };
    return {
      /** A number prop, for use inside a CSS `calc()`. */
      bare: (id, name) => variable(scope.names.get(id) ?? id, name, inline),
      named,
      propValue: (id, part) =>
        variable(
          `${scope.names.get(id) ?? id}?.${part}`,
          `${scope.names.get(id) ?? id}-${part}`,
          inline
        ),
      value,
    };
  };

  const layoutOf = (element, className) => {
    const helpers = helpersFor(className, new Map(), element);
    // Later rules win, whichever of the layer's classes they are for.
    const found = [...new Set(element.classes)]
      .flatMap((name) => css.get(name) ?? [])
      .toSorted((left, right) => left.order - right.order);
    for (const { declarations, gesture, variant } of found) {
      const isBase = !(gesture || variant);
      const target = {
        element: className,
        gesture,
        variant: scope.titles.get(variant) ?? "",
      };
      for (const [property, value] of declarations) {
        const named = helpers.named(value, property);
        for (const entry of layoutDeclaration(property, named, isBase)) {
          sheet.add(target, ...entry);
        }
      }
    }
  };

  const put = (target, { border, box }) => {
    for (const [name, value] of box) {
      sheet.add(target, name, value);
    }
    for (const [name, value] of border) {
      sheet.add({ ...target, pseudo: "::after" }, name, value);
    }
  };

  /** All the states of a layer: base, each variant, hover and pressed. */
  const paint = (element, className, inline) => {
    layoutOf(element, className);
    const template = (node) => (node ? fixedTransform(resolve(node)) : "");
    const helpers = {
      ...helpersFor(className, inline, element),
      fixed: template(element.attributes.get("transformTemplate")),
    };
    for (const [id, changed] of element.overrides) {
      if (changed.has("transformTemplate")) {
        const move = template(changed.get("transformTemplate"));
        sheet.add(
          { element: className, variant: scope.titles.get(id) },
          "transform",
          move || "none"
        );
      }
    }
    put(
      { element: className },
      styleDeclarations(element.style, null, helpers)
    );
    for (const [key, style] of element.variants) {
      const state = stateOf(key);
      const parent = state.gesture
        ? new Map([
            ...element.style,
            ...(element.variants.get(key.replace(/-(hover|pressed)$/, "")) ??
              []),
          ])
        : element.style;
      put(
        { element: className, ...state },
        styleDeclarations(style, parent, helpers)
      );
    }
    const hidden = "data-hide-scrollbars";
    const scrolls =
      element.attributes.has(hidden) ||
      [...element.overrides.values()].some((changed) => changed.has(hidden));
    if (scrolls) {
      sheet.add({ element: className }, "scrollbar-width", "none");
    }
    if (
      sheet.base(className, "border-width", "::after") !== undefined ||
      hasLine(className)
    ) {
      lineBase(className);
    }
    seen.set(className, element);
    const moving = context.moving.get(element.classes);
    if (moving) {
      context.effects.push({ className, element: moving });
    }
  };

  const hasLine = (className) =>
    [...sheet.rules.values()].some(
      (rule) => rule.element === className && rule.pseudo === "::after"
    );

  /** Framer draws a border over the layer, so it never moves what's inside. */
  const lineBase = (className) => {
    const rule = [...sheet.rules.values()].find(
      (entry) =>
        entry.element === className &&
        entry.pseudo === "::after" &&
        !(entry.variant || entry.gesture)
    );
    const own = rule?.declarations ?? new Map();
    const base = [
      ["content", '""'],
      ["position", "absolute"],
      ["inset", "0"],
      ["box-sizing", "border-box"],
      ["border-width", own.get("border-width") ?? "0"],
      ["border-style", own.get("border-style") ?? "solid"],
      ["border-color", own.get("border-color") ?? "currentColor"],
      ["border-radius", "inherit"],
      ["pointer-events", "none"],
    ];
    if (rule) {
      rule.declarations = new Map(base);
    } else {
      for (const [name, value] of base) {
        sheet.add({ element: className, pseudo: "::after" }, name, value);
      }
    }
    if (!sheet.base(className, "position")) {
      sheet.add({ element: className }, "position", "relative");
    }
  };

  const nameOf = (element, fallback) => {
    const wanted = element.isRoot ? "" : kebab(element.layer) || fallback;
    return wanted ? `${block}__${unique(wanted)}` : block;
  };

  /** Smooth changes: the properties that hover, press or a click changes. */
  const addTransitions = (includeVariants) => {
    const moving = new Map();
    for (const rule of sheet.rules.values()) {
      if (rule.gesture || (rule.variant && includeVariants)) {
        const key = `${rule.element}|${rule.pseudo}`;
        const names = moving.get(key) ?? new Set();
        for (const name of rule.declarations.keys()) {
          if (ANIMATED.test(name)) {
            names.add(name);
          }
        }
        moving.set(key, names);
      }
    }
    for (const [key, names] of moving) {
      const [className, pseudo] = key.split("|");
      const source = seen.get(className)?.transition ?? model.transition;
      const move = cssTransition(source && literal(resolve(source)).value);
      if (names.size === 0 || !move || move.duration === "0s") {
        continue;
      }
      const isSpring = move.easing.startsWith("linear(");
      const easing = isSpring ? `var(--${block}-spring)` : move.easing;
      if (isSpring) {
        sheet.add({ element: block }, `--${block}-spring`, move.easing);
      }
      const target = { element: className, pseudo };
      sheet.add(
        target,
        "transition",
        [...names]
          .map((name) =>
            [cssName(name), move.duration, easing, move.delay]
              .filter(Boolean)
              .join(" ")
          )
          .join(", ")
      );
    }
  };

  const resolve = (node) =>
    node.type === "Identifier" ? model.constants.get(node.name) : node;

  return { addTransitions, helpersFor, nameOf, paint, rootVars, stateOf };
};
