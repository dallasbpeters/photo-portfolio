/**
 * Rewrites the expressions inside a compiled canvas component: Framer's ids
 * become readable names, its small helpers become plain JavaScript, and its
 * color styles become CSS variables.
 */
import { cloneNode, VISITOR_KEYS } from "@babel/types";
import {
  literal,
  objectEntries,
  parseCode,
  print,
  returned,
  Unsupported,
} from "./ast.mjs";

const HELPERS = {
  addImageAlt: (image, alt) => `{ ...${image}, alt: ${alt} }`,
  arrayToArray: (list) => list,
  contains: (list, value) =>
    `(${list} ?? "").includes(${/^"/.test(value) ? value : `${value} ?? ""`})`,
  convertFromEnum: (value) => value,
  equals: (left, right) => `(${left} === ${right})`,
  greaterThan: (left, right) => `(${left} > ${right})`,
  isSet: (value) => `Boolean(${value})`,
  lessThan: (left, right) => `(${left} < ${right})`,
  negate: (value) => `!${value}`,
  prefix: (value, before) => `${before} + ${value}`,
  suffix: (value, after) => `${value} + ${after}`,
  toImageSrc: (image) => `${image}?.src`,
  toNumber: (value) => value,
  toResponsiveImage: (image) => image,
  toString: (value) => value,
};

/** Shape of `numberToString(value, { minimumIntegerDigits })`. */
const paddedNumber = (value, options) => {
  const digits = literal(options).value?.minimumIntegerDigits;
  return digits
    ? `String(${value}).padStart(${digits}, "0")`
    : `String(${value})`;
};

const children = (node) => VISITOR_KEYS[node.type] ?? [];

/** Walks a copy of the tree; `change` returns a replacement or nothing. */
export const rewrite = (node, change) => {
  const replaced = change(node);
  if (replaced) {
    return replaced;
  }
  const copy = cloneNode(node, false);
  for (const key of children(node)) {
    const value = node[key];
    copy[key] = Array.isArray(value)
      ? value.map((entry) => entry && rewrite(entry, change))
      : value && rewrite(value, change);
  }
  return copy;
};

const conditional = (test, yes, no) => {
  const values = [print(yes), print(no)];
  if (values[0] === "true" && values[1] === "false") {
    return test;
  }
  if (values[0] === "false" && values[1] === "true") {
    return parseCode(`!(${print(test)})`);
  }
  if (values[0] === "true") {
    return parseCode(`(${print(test)}) || (${values[1]})`);
  }
  if (values[0] === "false") {
    return parseCode(`!(${print(test)}) && (${values[1]})`);
  }
  return parseCode(`(${print(test)}) ? (${values[0]}) : (${values[1]})`);
};

/** A helper made only of `if (…) return …` lines or a `switch`, as one value. */
const helperValue = (statements) => {
  const [first, ...rest] = statements;
  if (first.type === "ReturnStatement") {
    return first.argument;
  }
  if (first.type === "IfStatement") {
    const inner =
      first.consequent.type === "BlockStatement"
        ? first.consequent.body
        : [first.consequent];
    return conditional(first.test, helperValue(inner), helperValue(rest));
  }
  if (first.type === "SwitchStatement") {
    const last = first.cases.find((entry) => !entry.test);
    let value = last ? helperValue(last.consequent) : parseCode("undefined");
    for (const entry of first.cases.toReversed()) {
      if (entry.test) {
        const test = parseCode(
          `${print(first.discriminant)} === ${print(entry.test)}`
        );
        value = conditional(test, helperValue(entry.consequent), value);
      }
    }
    return value;
  }
  throw new Unsupported(`a helper made of ${first.type}`);
};

const inlineHelper = (fn, args) => {
  const byName = new Map(
    fn.params.map((param, index) => [
      param.name,
      args[index] ?? parseCode("undefined"),
    ])
  );
  const body =
    fn.body.type === "BlockStatement"
      ? helperValue(fn.body.body)
      : returned(fn);
  return rewrite(body, (node) =>
    node.type === "Identifier" && byName.has(node.name)
      ? byName.get(node.name)
      : null
  );
};

/** `variant === "A" || variant === "B"`, for Framer's variant ids. */
const variantTest = (node, scope) => {
  const text = print(node);
  const single = text.match(/^(baseVariant|gestureVariant) === "([^"]+)"$/);
  const many = text.match(
    /^(\[.*\])\.includes\((baseVariant|gestureVariant)\)$/s
  );
  if (!(single || many)) {
    return null;
  }
  const ids = single ? [single[2]] : JSON.parse(many[1]);
  return parseCode(scope.isVariant(ids));
};

export const createRewriter = (scope) => {
  const call = (node) => {
    const { name } = node.callee;
    const args = node.arguments;
    if (name === "matchVariant") {
      const inner = { ...scope, inVariant: true };
      return parseCode(
        args.map((argument) => `(${run(argument, inner)})`).join(" ?? ")
      );
    }
    const local = scope.function(name);
    if (local) {
      return convert(inlineHelper(local, args));
    }
    if (name === "numberToString") {
      return parseCode(paddedNumber(run(args[0]), args[1]));
    }
    if (name === "numberToPixelString") {
      const code = run(args[0]);
      return parseCode(scope.isNumber(args[0]) ? `\`\${${code}}px\`` : code);
    }
    if (HELPERS[name]) {
      return parseCode(HELPERS[name](...args.map((entry) => run(entry))));
    }
    return null;
  };

  const change = (node) => {
    const test = variantTest(node, scope);
    if (test) {
      return test;
    }
    switch (node.type) {
      case "StringLiteral":
        return parseCode(JSON.stringify(scope.string(node.value)));
      case "Identifier": {
        const replacement = scope.name(node.name);
        return typeof replacement === "string"
          ? parseCode(replacement)
          : replacement && convert(replacement);
      }
      case "MemberExpression":
      case "OptionalMemberExpression": {
        if (node.computed) {
          const link = scope.link(print(node.object), node.property.value);
          return link ? parseCode(link) : null;
        }
        const member = scope.member(print(node));
        if (member) {
          return parseCode(member);
        }
        return Object.assign(cloneNode(node, false), {
          object: convert(node.object),
        });
      }
      case "ObjectExpression": {
        const path = scope.page(node);
        return path ? parseCode(path) : null;
      }
      case "ObjectProperty":
        return Object.assign(cloneNode(node, false), {
          shorthand: false,
          value: convert(node.value),
        });
      case "CallExpression":
        return scope.jsx(node) ?? call(node);
      default:
        return null;
    }
  };

  const convert = (node) => rewrite(node, change);
  const run = (node, inner) =>
    inner && inner !== scope
      ? createRewriter(inner).run(node)
      : simplify(print(convert(node)));
  return { convert, run };
};

/** Drops the noise that is left once the helpers are gone. */
export const simplify = (code) => {
  const node = parseCode(`(${code})`);
  const tidy = rewrite(node, (entry) => {
    if (
      entry.type === "UnaryExpression" &&
      entry.operator === "!" &&
      entry.argument.type === "BinaryExpression" &&
      ["===", "!=="].includes(entry.argument.operator)
    ) {
      const { left, operator, right } = entry.argument;
      return parseCode(
        `${print(left)} ${operator === "===" ? "!==" : "==="} ${print(right)}`
      );
    }
    if (
      entry.type === "BinaryExpression" &&
      entry.operator === "!==" &&
      print(entry.right) === "false"
    ) {
      return parseCode(simplify(print(entry.left)));
    }
    return null;
  });
  return print(tidy).replace(/^\((.*)\)$/s, (whole, inner) => {
    try {
      parseCode(inner);
      return inner;
    } catch {
      return whole;
    }
  });
};

export const pathVariables = (node) =>
  new Map(objectEntries(node).map(([id, value]) => [id, value]));
