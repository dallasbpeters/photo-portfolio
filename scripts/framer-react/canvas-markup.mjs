/** Writes a layer tree as JSX with plain tags and plain attributes. */
import {
  literal,
  objectEntries,
  objectMap,
  print,
  Unsupported,
} from "./ast.mjs";
import { callbackOf, handlerStatements } from "./canvas-scope.mjs";
import { leaveOut, plainEffect } from "./canvas-special.mjs";
import { plainTag } from "./canvas-text.mjs";
import { camel, kebab } from "./names.mjs";
import { readJsx } from "./read-canvas.mjs";

const EVENTS = {
  onAppear: null,
  onClick: "onClick",
  onMouseEnter: "onMouseEnter",
  onMouseLeave: "onMouseLeave",
  onTap: "onClick",
  onTapStart: "onPointerDown",
};
const TEXT = new Set(["RichText"]);
const IGNORED = new Set([
  "data-border",
  "data-hide-scrollbars",
  "data-reset",
  "name",
  "transformTemplate",
  "verticalAlignment",
  "stylesPresetsClassNames",
  "text",
  "rel",
  "motionChild",
]);
const EFFECTS = new Set(["animate", "exit", "initial", "whileHover"]);
const FIT = { fill: "cover", fit: "contain", stretch: "fill" };

export const createMarkup = (context) => {
  const { layers, model, project, scope, sheet } = context;

  const attribute = (name, code) => {
    const text = code.match(/^"([^"\\{}<>]*)"$/)?.[1];
    if (text !== undefined) {
      return ` ${name}="${text}"`;
    }
    return code === "true" && !name.startsWith("aria")
      ? ` ${name}`
      : ` ${name}={${code}}`;
  };

  const inlineStyle = (inline, extra = []) => {
    const entries = [
      ...[...inline].map(([name, code]) => `"${name}": ${code}`),
      ...extra,
    ];
    if (entries.length === 0) {
      return "";
    }
    const cast = inline.size > 0 ? " as React.CSSProperties" : "";
    return ` style={{ ${entries.join(", ")} }${cast}}`;
  };

  /** Follows `withFX(motion.div)` and override wrappers to the real thing. */
  const unwrap = (tag) => {
    const made = model.constants.get(tag);
    if (made?.type !== "CallExpression") {
      return { overrides: [], tag };
    }
    const wrapper = made.callee.name;
    const inner = unwrap(print(made.arguments[0]));
    if (wrapper === "withCodeBoundaryForOverrides") {
      const override = objectMap(made.arguments[1]).get("override");
      inner.overrides.push(print(override));
    } else if (/^with(FX|OptimizedAppearEffect)$/.test(wrapper)) {
      return inner;
    }
    return inner;
  };

  const handler = (node) => {
    const fn = callbackOf(node, scope);
    if (!fn) {
      return scope.run(node);
    }
    const menu =
      node.type === "CallExpression"
        ? print(node.arguments[0]).match(/overlay\d*(?=\s*\}$)/)?.[0]
        : "";
    const lines = handlerStatements(fn, scope).map((line) =>
      line.replace("$menu", JSON.stringify(menu))
    );
    const single = lines.length === 1 && lines[0].match(/^(\w+)\?\.\(\);$/);
    return single ? single[1] : `() => { ${lines.join(" ")} }`;
  };

  const isLink = ({ tag }) => {
    const imported = model.imports.get(tag);
    return imported?.from === "framer" && imported.name === "Link";
  };

  const linkAttributes = (node) => {
    const href = scope.pick(
      scope.run(
        node.attributes.get("href") ?? { name: "undefined", type: "Identifier" }
      ),
      [...node.overrides]
        .filter(([, changed]) => changed.has("href"))
        .map(([id, changed]) => [id, scope.run(changed.get("href"))])
    );
    const tab = node.attributes.get("openInNewTab");
    const newTab = tab ? scope.run(tab) : "false";
    let out = href === "undefined" ? "" : attribute("href", href);
    if (newTab === "true") {
      out += ' rel="noopener" target="_blank"';
    } else if (newTab !== "false") {
      out += ` rel={${newTab} ? "noopener" : undefined} target={${newTab} ? "_blank" : undefined}`;
    }
    return out;
  };

  const attributesOf = (element) => {
    let out = "";
    const names = new Set([
      ...element.attributes.keys(),
      ...[...element.overrides.values()].flatMap((changed) => [
        ...changed.keys(),
      ]),
    ]);
    for (const name of names) {
      if (IGNORED.has(name) || name === "children" || name === "style") {
        continue;
      }
      if (name in EVENTS) {
        out += eventAttribute(element, name);
        continue;
      }
      if (/^(aria-|role$|id$|tabIndex$|draggable$|data-)/.test(name)) {
        const node = element.attributes.get(name);
        if (node && name !== "id") {
          out += attribute(name, scope.run(node));
        }
        continue;
      }
      if (EFFECTS.has(name) || name.startsWith("__framer__")) {
        continue;
      }
      throw new Unsupported(`the "${name}" setting on a ${element.tag} layer`);
    }
    return out;
  };

  const eventAttribute = (element, name) => {
    const base = element.attributes.get(name);
    const code = scope.pick(
      base ? handler(base) : "undefined",
      [...element.overrides]
        .filter(([, changed]) => changed.has(name))
        .map(([id, changed]) => [id, handler(changed.get(name))])
    );
    if (EVENTS[name] !== "onClick") {
      return attribute(EVENTS[name], code);
    }
    if (plainTag(element.tag) === "a" || element.isLink) {
      return attribute("onClick", code);
    }
    context.used.press = true;
    return ` {...press(${code})}`;
  };

  /** A list prop handed on; its fields are renamed only when they differ. */
  const passedList = (node, known) => {
    const fn = model.constants.get("arrayToArray");
    const text = print(fn);
    const pairs = [
      ...text.matchAll(/["']?([\w-]+)["']?: item\?\.\["([\w-]+)"\]/g),
    ]
      .map(([, to, from]) => [
        known.fields?.get(to) ?? to,
        context.fieldNames.get(from) ?? from,
      ])
      .filter(([to]) => to !== "id");
    const list = scope.run(node.arguments[0]);
    return pairs.every(([to, from]) => to === from)
      ? list
      : `${list}?.map((entry) => ({ ${pairs.map(([to, from]) => `${to}: entry.${from}`).join(", ")} }))`;
  };

  /** Layers handed to a component as a prop, such as the slides of a slider. */
  const slot = (node) => {
    if (node.type !== "ArrayExpression") {
      return jsxOf([readJsx(node)]);
    }
    // The key goes on the layer itself, since a slider or table resizes what it's given.
    const items = node.elements.map((entry, index) => {
      const code = emit(readJsx(entry)).trim();
      return /^<[A-Za-z]/.test(code)
        ? code.replace(/^<[\w.]+/, (tag) => `${tag} key="${index}"`)
        : `<React.Fragment key="${index}">${code}</React.Fragment>`;
    });
    return `[${items.join(", ")}]`;
  };

  /** Props for one of our own components, by the names it was published with. */
  const ownProps = (element, target, extraStyle) => {
    const names = new Set([
      ...element.attributes.keys(),
      ...[...element.overrides.values()].flatMap((changed) => [
        ...changed.keys(),
      ]),
    ]);
    let out = "";
    for (const id of names) {
      const known = target.propFor(id);
      if (!known) {
        continue;
      }
      const run = (node) => {
        if (node === undefined) {
          return "undefined";
        }
        if (known.kind === "variant") {
          return scope.runVariant(node, target.titles);
        }
        if (known.kind === "event") {
          return handler(node);
        }
        if (
          node.type === "CallExpression" &&
          node.callee.name === "arrayToArray"
        ) {
          return passedList(node, known);
        }
        if (/_jsxs?\(/.test(print(node)) && known.kind !== "richtext") {
          return slot(node);
        }
        return context.adapt(node, known, scope);
      };
      const code = scope.pick(
        run(element.attributes.get(id)),
        [...element.overrides]
          .filter(([, changed]) => changed.has(id))
          .map(([variant, changed]) => [variant, run(changed.get(id))])
      );
      if (code !== "undefined" && code !== known.fallback) {
        out += attribute(known.name, code);
      }
    }
    return out + extraStyle;
  };

  const passedStyle = (element) => {
    const code = (style) => {
      const entries = [...style].filter(([name]) => !name.startsWith("--"));
      return entries.length > 0
        ? `{ ${entries.map(([name, node]) => `${name}: ${scope.run(node)}`).join(", ")} }`
        : "undefined";
    };
    const out = scope.pick(
      code(element.style),
      [...element.overrides]
        .filter(([, changed]) => changed.has("style"))
        .map(([id, changed]) => [id, code(objectMap(changed.get("style")))])
    );
    return out === "undefined" ? "" : ` style={${out}}`;
  };

  const findOverride = (override, className) => {
    const from = model.imports.get(override);
    const made = project.override(from.from, from.name);
    if (
      !made &&
      (leaveOut(context, from.name) ||
        (className && plainEffect(context, from.name, `.${className}`)))
    ) {
      return null;
    }
    if (!made) {
      throw new Unsupported(`it uses the marketplace override ${override}`);
    }
    return made;
  };

  /** Some of the project's own code finds a layer by its name. */
  const layerName = ({ layer }) =>
    context.namesLayers && layer ? ` data-layer=${JSON.stringify(layer)}` : "";

  const emitComponent = (element, overrides) => {
    const imported = model.imports.get(element.tag);
    const target = project.component(imported.from, imported.name);
    if (
      !target &&
      leaveOut(
        context,
        imported.name === "default" ? element.tag : imported.name
      )
    ) {
      return "";
    }
    if (!target) {
      throw new Unsupported(
        `it uses ${element.tag}, a marketplace component that isn't yours to republish`
      );
    }
    let name = context.use(target);
    for (const override of overrides) {
      const made = findOverride(override);
      name = made ? context.wrap(made, name) : name;
    }
    return `<${name}${ownProps(element, target, passedStyle(element))} />`;
  };

  const emitImage = (element, attributes) => {
    const className = layers.nameOf(element, "picture");
    const inline = new Map();
    layers.paint(element, className, inline);
    const read = (node) => {
      const entries = objectMap(node);
      const spread = node.properties.find(
        (property) =>
          property.type === "SpreadElement" &&
          property.argument.type === "CallExpression"
      );
      const position = [];
      for (const axis of ["positionX", "positionY"]) {
        const nested = node.properties
          .filter(
            (property) =>
              property.type === "SpreadElement" &&
              property.argument.type === "ObjectExpression"
          )
          .flatMap((property) => objectEntries(property.argument))
          .find(([key]) => key === axis);
        position.push(
          literal(nested?.[1] ?? entries.get(axis)).value ?? "center"
        );
      }
      const fit = FIT[literal(entries.get("fit")).value] ?? "cover";
      const image = spread ? scope.run(spread.argument) : "";
      const alt = entries.get("alt") ? scope.run(entries.get("alt")) : '""';
      return {
        alt: image ? `${image}?.alt ?? ${alt}` : alt,
        fit,
        position: position.join(" "),
        src: image ? `${image}?.src` : scope.run(entries.get("src")),
      };
    };
    const base = read(element.attributes.get("background"));
    const changes = [...element.overrides]
      .filter(([, changed]) => changed.has("background"))
      .map(([id, changed]) => [id, read(changed.get("background"))]);
    const image = `${className}-image`;
    for (const [name, value] of [
      ["position", "absolute"],
      ["inset", "0"],
      ["display", "block"],
      ["width", "100%"],
      ["height", "100%"],
      ["border-radius", "inherit"],
      ["object-fit", base.fit],
      ["object-position", base.position],
    ]) {
      sheet.add({ element: image }, name, value);
    }
    for (const [id, other] of changes) {
      const target = { element: image, ...layers.stateOf(id) };
      sheet.add(target, "object-fit", other.fit);
      sheet.add(target, "object-position", other.position);
    }
    const pickPart = (part) =>
      scope.pick(
        base[part],
        changes.map(([id, other]) => [id, other[part]])
      );
    const src = pickPart("src");
    const tag = `<img alt={${pickPart("alt")}} className="${image}" src={${src}} />`;
    const shown = /^"/.test(src) ? tag : `{${src} && ${tag}}`;
    const inner = `${shown}${emitChildren(element.children)}`;
    return `<div className="${className}"${layerName(element)}${inlineStyle(inline)}${attributes}>${inner}</div>`;
  };

  const emitElement = (element, extra = "") => {
    const real = unwrap(element.tag);
    const plain = { ...element, tag: real.tag };
    if (isLink(plain)) {
      const [child] = element.children;
      return emitElement({ ...child, isLink: true }, linkAttributes(element));
    }
    if (
      [...element.attributes.keys()].some(
        (name) => EFFECTS.has(name) || name === "__framer__loop"
      )
    ) {
      context.moving.set(element.classes, element);
    }
    if (TEXT.has(plain.tag)) {
      const { attributes } = plain;
      return context.text.emitText(
        plain,
        attributesOf({
          ...plain,
          attributes: new Map(
            [...attributes].filter(([name]) => name !== "text")
          ),
          overrides: withoutText(plain.overrides),
        }) +
          extra +
          layerName(plain),
        real.overrides.map((override) => findOverride(override)).filter(Boolean)
      );
    }
    if (plain.tag === "Image1") {
      const attributes = new Map(
        [...plain.attributes].filter(([name]) => name !== "background")
      );
      const overrides = new Map(
        [...plain.overrides].map(([id, changed]) => [
          id,
          new Map([...changed].filter(([name]) => name !== "background")),
        ])
      );
      return emitImage(
        plain,
        attributesOf({ ...plain, attributes, overrides }) + extra
      );
    }
    if (model.imports.get(plain.tag)?.from.startsWith("http")) {
      return emitComponent(plain, real.overrides);
    }
    if (["Floating", "Instance", "Overlay"].includes(plain.tag)) {
      return context.special(plain, { attribute, emitChildren, inlineStyle });
    }
    if (
      !/^(motion\.[a-z]+\d?|[a-z]+\d?|SmartComponentScopedContainer)$/.test(
        plain.tag
      )
    ) {
      throw new Unsupported(`a ${plain.tag} layer`);
    }
    return emitBox(plain, real.overrides, extra);
  };

  const withoutText = (overrides) =>
    new Map(
      [...overrides].map(([id, changed]) => [
        id,
        new Map(
          [...changed].filter(([name]) => !["children", "text"].includes(name))
        ),
      ])
    );

  const isLeftOut = (element) => {
    const imported =
      element?.kind === "element" && model.imports.get(unwrap(element.tag).tag);
    return (
      Boolean(imported) &&
      /^http/.test(imported.from) &&
      !project.component(imported.from, imported.name) &&
      leaveOut(
        context,
        imported.name === "default" ? element.tag : imported.name
      )
    );
  };

  const containerName = (inner) =>
    kebab(
      inner?.kind === "element"
        ? unwrap(inner.tag).tag.replace(/Framer\d*$/, "")
        : "slot"
    );

  const emitBox = (element, overrides, extra) => {
    const isContainer = element.tag === "SmartComponentScopedContainer";
    if (isContainer && isLeftOut(element.children[0])) {
      return "";
    }
    let tag = isContainer ? "div" : plainTag(element.tag);
    const fallback = tag === "a" ? "link" : "box";
    const className = layers.nameOf(
      element,
      isContainer ? containerName(element.children[0]) : fallback
    );
    const inline = new Map();
    layers.paint(element, className, inline);
    if (tag === "a") {
      sheet.add(
        { element: className },
        "color",
        sheet.base(className, "color") ?? "inherit"
      );
      sheet.add(
        { element: className },
        "text-decoration",
        sheet.base(className, "text-decoration") ?? "none"
      );
    }
    const attributes = attributesOf(element);
    const children = emitChildren(element.children);
    for (const override of overrides) {
      const made = findOverride(override, className);
      tag = made ? context.wrap(made, tag) : tag;
    }
    if (element.isRoot) {
      return context.root({
        attributes: attributes + extra + layerName(element),
        children,
        inline,
        tag,
      });
    }
    const open = `<${tag} className="${className}"${layerName(element)}${inlineStyle(inline)}${extra}${attributes}`;
    return children ? `${open}>${children}</${tag}>` : `${open} />`;
  };

  const emitList = (node) => {
    const query = scope.lists.at(-1);
    const items = scope.run(node.items);
    const shape = context.shapeOf(node.items, query);
    if (!shape) {
      throw new Unsupported("a list whose items it can't trace");
    }
    const { item } = shape;
    const names = new Map();
    for (const [local, field] of node.fields) {
      const known = shape.fields.get(field);
      names.set(
        local,
        field === "id" ? `${item}.id` : `${item}.${known?.name ?? camel(field)}`
      );
      if (known?.shape) {
        context.shapes.set(local, known.shape);
      }
    }
    const frame = {
      index: node.index,
      item,
      names,
      slug: shape.slug ? `${item}.${shape.slug}` : "",
    };
    if (node.index) {
      names.set(node.index, "index");
    }
    scope.lists.push(frame);
    for (const statement of node.statements) {
      for (const { id, init } of statement.declarations ?? []) {
        if (
          id.type === "Identifier" &&
          !/^(simdom|repeater_item_count)/.test(id.name)
        ) {
          names.set(id.name, init);
        }
      }
    }
    const child = expressionOf(node.child);
    scope.lists.pop();
    const keyed = child.replace(/<([\w.]+)/, `<$1 key={${item}.id}`);
    const usesIndex = /\bindex\b/.test(keyed);
    const list = /[?:]/.test(items) ? `(${items})` : items;
    return `{${list}.map((${item}${usesIndex ? ", index" : ""}) => (${keyed}))}`;
  };

  const emit = (node) => {
    switch (node.kind) {
      case "element":
        return emitElement(node);
      case "fragment":
        return node.children.length === 1
          ? emit(node.children[0])
          : `<>${emitChildren(node.children)}</>`;
      case "when": {
        const code = expressionOf(node);
        if (code === "null") {
          return "";
        }
        return code.startsWith("<") ? code : `{${code}}`;
      }
      case "list":
        return emitList(node);
      case "query":
        return context.query(node, emitChildren);
      case "text": {
        const code = scope.run(node.value);
        return code === "undefined" ? "" : `{${code}}`;
      }
      default:
        throw new Unsupported(`a ${node.kind} it can't place`);
    }
  };

  /** The node as something to put after `&&` or `=>`. */
  const expressionOf = (node) => {
    if (node.kind === "when") {
      const only =
        node.child.kind === "element" &&
        node.child.tag === "SmartComponentScopedContainer" &&
        isLeftOut(node.child.children[0]);
      if (only) {
        return "null";
      }
      const test = scope.run(node.test);
      const inner = scope.within(test, () => expressionOf(node.child));
      return test === "true" ? inner : `(${test}) && ${inner}`;
    }
    const code = emit(node);
    return code.startsWith("{") ? `<>${code}</>` : code;
  };

  const emitChildren = (nodes) =>
    nodes
      .flatMap((node) => (node.kind === "fragment" ? node.children : [node]))
      .map(emit)
      .join("");

  const jsxOf = (nodes) => {
    const code = emitChildren(nodes);
    return nodes.length === 1 && code.startsWith("<") ? code : `<>${code}</>`;
  };

  return { emit, emitChildren, inlineStyle, isLink, jsxOf, linkAttributes };
};
