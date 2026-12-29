/** Reads the CSS that Framer compiles, and writes tidy CSS back. */

const splitTop = (text, separator) => {
  const parts = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (const char of text) {
    if (quote) {
      quote = char === quote ? "" : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === "[") {
      depth += 1;
    } else if (char === ")" || char === "]") {
      depth -= 1;
    }
    if (char === separator && depth === 0 && !quote) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
};

export const parseDeclarations = (text) =>
  splitTop(text, ";").map((line) => {
    const colon = line.indexOf(":");
    return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
  });

const closing = (text, open) => {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === "{") {
      depth += 1;
    } else if (text[index] === "}") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return text.length;
};

/** `[{ media, selectors, declarations }]` for a stretch of CSS. */
export const parseCss = (text, media = "") => {
  const rules = [];
  let rest = text.trim();
  while (rest) {
    const open = rest.indexOf("{");
    if (open < 0) {
      break;
    }
    const close = closing(rest, open);
    const head = rest.slice(0, open).trim();
    const body = rest.slice(open + 1, close);
    if (head.startsWith("@media")) {
      rules.push(...parseCss(body, head));
    } else if (!head.startsWith("@")) {
      rules.push({
        declarations: parseDeclarations(body),
        media,
        selectors: splitTop(head, ","),
      });
    }
    rest = rest.slice(close + 1).trim();
  }
  return rules;
};

const UNITLESS = new Set([
  "aspectRatio",
  "flex",
  "flexGrow",
  "flexShrink",
  "fontWeight",
  "lineHeight",
  "opacity",
  "order",
  "scale",
  "zIndex",
  "zoom",
]);

export const cssName = (name) =>
  name.startsWith("--")
    ? name
    : name
        .replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
        .replace(/^webkit-/, "-webkit-");

export const cssNumber = (name, value) =>
  typeof value === "number" && value !== 0 && !UNITLESS.has(name)
    ? `${value}px`
    : String(value);

const same = (list) => list.every((item) => item === list[0]);

/** The shortest `top right bottom left` for four values. */
export const four = ([top, right, bottom, left]) => {
  if (same([top, right, bottom, left])) {
    return top;
  }
  if (top === bottom && right === left) {
    return `${top} ${right}`;
  }
  return right === left
    ? `${top} ${right} ${bottom}`
    : `${top} ${right} ${bottom} ${left}`;
};

/** How far a spring swings in one duration, so it has settled at the end. */
const settling = (damping) => {
  if (damping >= 1) {
    return 9.23;
  }
  const ratio = damping / Math.sqrt(1 - damping ** 2);
  return Math.log(ratio / 0.001) / damping;
};

/** The points of a spring, as a CSS `linear()` easing over its duration. */
const springEasing = (damping) => {
  const angular = settling(damping);
  const steps = 24;
  const at = (time) => {
    if (damping >= 1) {
      return 1 - Math.exp(-angular * time) * (1 + angular * time);
    }
    const damped = angular * Math.sqrt(1 - damping ** 2);
    const decay = Math.exp(-damping * angular * time);
    const swing = ((damping * angular) / damped) * Math.sin(damped * time);
    return 1 - decay * (Math.cos(damped * time) + swing);
  };
  const points = Array.from({ length: steps + 1 }, (_, index) =>
    index === steps ? 1 : Number(at(index / steps).toFixed(3))
  );
  return `linear(${points.join(", ")})`;
};

const springTransition = ({ bounce = 0.2, duration = 0.4, ...physics }) => {
  if (!physics.stiffness) {
    return {
      easing: springEasing(Math.max(1 - bounce, 0.05)),
      length: duration,
    };
  }
  const { damping, mass = 1, stiffness } = physics;
  const ratio = Math.min(1, damping / (2 * Math.sqrt(stiffness * mass)));
  const angular = Math.sqrt(stiffness / mass);
  return { easing: springEasing(ratio), length: settling(ratio) / angular };
};

/** A Framer transition as `{ duration, easing, delay }` in CSS terms. */
export const cssTransition = (transition) => {
  if (!transition) {
    return null;
  }
  const seconds = (value) => `${Number(value.toFixed(3))}s`;
  const delay = transition.delay ? seconds(transition.delay) : "";
  if (transition.type === "spring") {
    const { easing, length } = springTransition(transition);
    return { delay, duration: seconds(length), easing };
  }
  const ease = transition.ease ?? [0.44, 0, 0.56, 1];
  const linear = Array.isArray(ease) && ease.join() === "0,0,1,1";
  const curve = Array.isArray(ease) ? `cubic-bezier(${ease.join(", ")})` : ease;
  return {
    delay,
    duration: seconds(transition.duration ?? 0),
    easing: linear ? "linear" : curve,
  };
};

export const printRule = (selector, declarations, indent = "") => {
  const lines = [...declarations].map(
    ([name, value]) => `${indent}  ${name}: ${value};`
  );
  return lines.length === 0
    ? ""
    : `${indent}${selector} {\n${lines.join("\n")}\n${indent}}\n`;
};
