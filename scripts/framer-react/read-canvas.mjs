/**
 * Reads one of Framer's compiled canvas components into a small tree: tags,
 * attributes, styles and what each variant changes. Everything Framer adds
 * around it for its own editor and animations is peeled off here.
 */
import {
  importsOf,
  keyOf,
  literal,
  objectEntries,
  objectMap,
  parse,
  print,
  returned,
  topLevel,
  Unsupported,
} from "./ast.mjs";
import { parseCss } from "./css.mjs";

const JSX = new Set(["_jsx", "_jsxs"]);
const FRAGMENTS = new Set(["React.Fragment", "_Fragment", "Fragment"]);
/** Wrappers that only matter inside Framer; their children stay. */
const PEELED = new Set([
  "AnimatePresence",
  "ChildrenCanSuspend",
  "ComponentViewportProvider",
  "LayoutGroup",
  "PathVariablesContext.Provider",
  "Transition",
  "Variants",
]);
/** Attributes that mean something to Framer's runtime and nothing to React. */
const DROPPED = new Set([
  "__fromCanvasComponent",
  "__link",
  "__perspectiveFX",
  "__smartComponentFX",
  "__targetOpacity",
  "animated",
  "data-code-component-plugin-id",
  "data-framer-appear-id",
  "data-framer-portal-id",
  "data-framer-root",
  "data-highlight",
  "data-styles-preset",
  "dir",
  "fonts",
  "inComponentSlot",
  "isAuthoredByUser",
  "isModuleExternal",
  "layoutDependency",
  "layoutId",
  "nodeId",
  "optimized",
  "ref",
  "rendersWithMotion",
  "scopeId",
  "withExternalLayout",
]);

const callee = (node) =>
  node?.type === "CallExpression" ? node.callee.name : "";

/** `addPropertyOverrides({ID: {attr: …}}, …)` as ID to its attributes. */
const readOverrides = (call) =>
  new Map(
    objectEntries(call.arguments[0]).map(([id, attributes]) => [
      id,
      objectMap(attributes),
    ])
  );

/** Every class written on a layer; `cx(…, className, …)` marks the root. */
const classesOf = (node, root) => {
  if (!node) {
    return [];
  }
  if (node.type === "StringLiteral") {
    return node.value.split(/\s+/).filter(Boolean);
  }
  if (node.type === "TemplateLiteral") {
    return [
      ...node.quasis.flatMap((part) =>
        part.value.cooked.split(/\s+/).filter(Boolean)
      ),
      ...node.expressions.flatMap((part) => classesOf(part, root)),
    ];
  }
  if (node.type === "CallExpression") {
    root.found ||= node.arguments.some(({ name }) => name === "className");
    return node.arguments.flatMap((part) => classesOf(part, root));
  }
  return [];
};

const readStyle = (node) => {
  const entries = new Map();
  for (const [name, value] of objectEntries(node)) {
    entries.set(name, value);
  }
  return entries;
};

const readVariantStyles = (node) =>
  new Map(objectEntries(node).map(([id, style]) => [id, readStyle(style)]));

const statementsOf = (fn) =>
  fn.body.type === "BlockStatement"
    ? fn.body.body.filter((statement) => statement.type !== "ReturnStatement")
    : [];

const element = (call, context) => {
  const [tagNode, attributesNode, key] = call.arguments;
  const tag = print(tagNode).replace(/^["']|["']$/g, "");
  const attributes = objectMap(attributesNode);
  const overrides = new Map();
  for (const property of attributesNode.properties) {
    if (
      property.type === "SpreadElement" &&
      callee(property.argument) === "addPropertyOverrides"
    ) {
      for (const [id, changed] of readOverrides(property.argument)) {
        overrides.set(id, changed);
      }
    }
  }
  const children = attributes.get("children");
  attributes.delete("children");
  if (FRAGMENTS.has(tag)) {
    return { children: readChildren(children, context), kind: "fragment" };
  }
  if (PEELED.has(tag)) {
    const inside =
      tag === "Transition" && attributes.has("value")
        ? { ...context, transition: attributes.get("value") }
        : context;
    const inner = readChildren(children, inside);
    return inner.length === 1
      ? inner[0]
      : { children: inner, kind: "fragment" };
  }
  if (tag === "ResolveLinks") {
    return readLinks(attributes, children, overrides, context);
  }
  if (tag === "QueryData") {
    return readQuery(attributes, children, overrides, context);
  }
  const root = { found: false };
  const node = {
    attributes: new Map(),
    children: readChildren(children, context),
    classes: classesOf(attributes.get("className"), root),
    isRoot: root.found,
    key: key ? print(key) : "",
    kind: "element",
    layer: literal(attributes.get("data-framer-name")).value ?? "",
    overrides,
    style: readStyle(attributes.get("style")),
    tag,
    transition: context.transition,
    variantLayers: new Map(),
    variants: readVariantStyles(attributes.get("variants")),
  };
  for (const [name, value] of attributes) {
    if (!(DROPPED.has(name) || SEPARATE.has(name))) {
      node.attributes.set(name, value);
    }
  }
  for (const [id, changed] of overrides) {
    node.variantLayers.set(id, literal(changed.get("data-framer-name")).value);
    for (const name of [...changed.keys()]) {
      if (DROPPED.has(name) || name === "data-framer-name") {
        changed.delete(name);
      }
      if (name === "children") {
        changed.set("children", {
          nodes: readChildren(changed.get("children"), context),
          type: "Children",
        });
      }
    }
  }
  return node;
};

const SEPARATE = new Set([
  "className",
  "data-framer-name",
  "style",
  "transition",
  "variants",
]);

/** `ResolveLinks` turns page ids into addresses: the links are kept by index. */
const readLinks = (attributes, children, overrides, context) => {
  const links = (node) =>
    (node?.elements ?? []).map((entry) => objectMap(entry));
  const [{ name }] = children.params;
  const inner = { ...context, links: new Map(context.links) };
  inner.links.set(name, {
    base: links(attributes.get("links")),
    overrides: new Map(
      [...overrides].map(([id, changed]) => [id, links(changed.get("links"))])
    ),
  });
  context.shared.links.set(name, inner.links.get(name));
  return {
    children: readChildren(returned(children), inner),
    kind: "fragment",
  };
};

const queryName = (node) => print(node).replace(/\(.*$/s, "");

const readQuery = (attributes, children, overrides, context) => {
  const call = attributes.get("query");
  return {
    children: readChildren(returned(children), context),
    items: children.params[0]?.name,
    kind: "query",
    overrides: new Map(
      [...overrides].map(([id, changed]) => [
        id,
        queryName(changed.get("query")),
      ])
    ),
    query: queryName(call),
    statements: statementsOf(children),
  };
};

const isMap = (node) =>
  (node.type === "OptionalCallExpression" || node.type === "CallExpression") &&
  node.callee.property?.name === "map";

const readList = (node, context) => {
  const [fn] = node.arguments;
  const [item, index] = fn.params;
  return {
    child: readNode(returned(fn), context),
    fields: new Map(
      objectEntries(item).map(([field, local]) => [
        local.name ?? local.left?.name,
        field,
      ])
    ),
    index: index?.name,
    items: node.callee.object,
    kind: "list",
    statements: statementsOf(fn),
  };
};

const readNode = (node, context) => {
  if (!node || literal(node).value === null) {
    return null;
  }
  if (JSX.has(callee(node))) {
    return element(node, context);
  }
  if (node.type === "ParenthesizedExpression") {
    return readNode(node.expression, context);
  }
  if (node.type === "LogicalExpression" && node.operator === "&&") {
    return {
      child: readNode(node.right, context),
      kind: "when",
      test: node.left,
    };
  }
  if (isMap(node)) {
    return readList(node, context);
  }
  if (node.type === "ArrowFunctionExpression") {
    return {
      child: readNode(returned(node), context),
      kind: "function",
      param: node.params[0]?.name,
    };
  }
  return { kind: "text", value: node };
};

const readChildren = (node, context) => {
  if (!node) {
    return [];
  }
  const list = node.type === "ArrayExpression" ? node.elements : [node];
  return list.map((entry) => readNode(entry, context)).filter(Boolean);
};

/** `getProps` maps each prop's name to its id and holds its default. */
const readProps = (fn, controls) => {
  const result = returned(fn);
  const byId = new Map();
  for (const property of result.properties) {
    if (property.type !== "ObjectProperty") {
      continue;
    }
    const id = keyOf(property);
    const parts = [];
    let rest = property.value;
    while (rest.type === "LogicalExpression" && rest.operator === "??") {
      parts.unshift(rest.right);
      rest = rest.left;
    }
    parts.unshift(rest);
    const fallback = parts.findLast(
      (part) => !/^props\.|^\w+$|^\w+\[\w+\]$|^\w+\(\w+\)$/.test(print(part))
    );
    const names = parts
      .map((part) => print(part))
      .filter((part) => /^[A-Za-z_$][\w$]*$/.test(part));
    byId.set(id, {
      control: controls.get(id),
      enumMap: parts
        .map((part) => print(part).match(/^(humanReadableEnumMap\d*)\[/)?.[1])
        .find(Boolean),
      fallback:
        fallback ??
        parts
          .slice(1)
          .find((part) => /^(true|false|-?[\d.]+)$/.test(print(part))),
      id,
      imported:
        parts.length > 1 && /^[A-Z]\w*$/.test(print(parts.at(-1)))
          ? print(parts.at(-1))
          : "",
      name: names[0] ?? id,
    });
  }
  return byId;
};

const readControls = (ast) => {
  for (const { expression } of ast.program.body) {
    if (callee(expression) === "addPropertyControls") {
      return objectMap(expression.arguments[1]);
    }
  }
  return new Map();
};

const readStyleSheet = (node) => {
  const strings = node.elements.filter(
    (entry) => entry.type === "StringLiteral"
  );
  return strings.flatMap((entry) => parseCss(entry.value));
};

const bodyOf = (component) => component.arguments[0].body.body;

/** The component's own props that are state: `[value, setValue]` by id. */
const readState = (body) => {
  const states = new Map();
  for (const statement of body) {
    const [declaration] = statement.declarations ?? [];
    if (callee(declaration?.init) === "useStateVariable") {
      const [value, setter] = declaration.id.elements;
      states.set(value.name, setter.name);
    }
  }
  return states;
};

const defaultVariantOf = (body) => {
  for (const statement of body) {
    const [declaration] = statement.declarations ?? [];
    if (callee(declaration?.init) === "useVariantState") {
      return literal(
        objectMap(declaration.init.arguments[0]).get("defaultVariant")
      ).value;
    }
  }
  return "";
};

/** A stray bit of JSX, such as the default of a formatted text prop. */
export const readJsx = (node) =>
  readNode(node, { links: new Map(), shared: { links: new Map() } });

export const readCanvas = (source, id) => {
  const ast = parse(source);
  const constants = topLevel(ast);
  const component = constants.get("Component");
  if (!component) {
    throw new Unsupported(`${id} has no component in its compiled file`);
  }
  const body = bodyOf(component);
  const context = { links: new Map(), shared: { links: new Map() } };
  const tree = readNode(returned(component.arguments[0]), context);
  const plain = (name) => literal(constants.get(name)).value;
  const defaultVariant = defaultVariantOf(body);
  const classNames = plain("variantClassNames") ?? {};
  return {
    ast,
    classNames,
    constants,
    css: readStyleSheet(constants.get("css")),
    defaultVariant,
    gestures: plain("enabledGestures") ?? {},
    id,
    imports: importsOf(ast),
    links: context.shared.links,
    locals: body.filter((statement) => statement.type !== "ReturnStatement"),
    order: plain("cycleOrder") ?? [defaultVariant],
    props: readProps(constants.get("getProps"), readControls(ast)),
    states: readState(body),
    titles: plain("humanReadableVariantMap") ?? {},
    tree,
  };
};
