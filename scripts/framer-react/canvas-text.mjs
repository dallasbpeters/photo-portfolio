/** Text layers: Framer's rich text becomes one plain heading or paragraph. */
import { literal, print, Unsupported } from "./ast.mjs";
import {
  paragraphSpacing,
  TEXT_DEFAULTS,
  textDeclarations,
  textStyleRules,
  withoutNothing,
} from "./text.mjs";

const INLINE = new Set(["a", "br", "code", "em", "mark", "span", "strong"]);

export const plainTag = (tag) => tag.replace(/^motion\./, "");

const flat = (nodes) =>
  nodes.flatMap((node) =>
    node.kind === "fragment" ? flat(node.children) : [node]
  );

/** A paragraph that holds nothing but one styled span is just that paragraph. */
const joined = (block) => {
  const inside = flat(block.children ?? []);
  const [span] = inside;
  if (
    inside.length !== 1 ||
    span.tag !== "motion.span" ||
    span.classes.length > 0
  ) {
    return block;
  }
  return joined({
    ...block,
    children: span.children,
    style: new Map([...block.style, ...span.style]),
  });
};

export const createText = (context) => {
  const { emit, layers, project, scope, sheet } = context;

  const styleOf = (element) =>
    element.classes.map((name) => project.textStyles.get(name)).find(Boolean);

  /** `var(--extracted-…, x)` names a color kept on the text layer around it. */
  const resolver = (owner, key, helpers) => {
    const lookup = (name) =>
      owner.variants.get(key)?.get(name) ??
      owner.variants.get(key.replace(/-(hover|pressed)$/, ""))?.get(name) ??
      owner.style.get(name) ??
      context.model.rootStyle?.get(name);
    const resolve = (node, name) => {
      const text = literal(node).value;
      const found =
        typeof text === "string" &&
        text.match(
          /^var\((--(?:extracted|variable-reference)[\w-]+)(?:,\s*(.*))?\)$/s
        );
      if (
        !found &&
        typeof text === "string" &&
        text.includes("--variable-reference-")
      ) {
        return text.replace(
          /var\(--variable-reference-(.{9})-[\w-]{9}\)/g,
          (_, id) => helpers.bare(id, name)
        );
      }
      if (!found) {
        return helpers.value(node, name);
      }
      const kept = lookup(found[1]);
      if (kept) {
        return resolve(kept, name);
      }
      const prop = found[1].match(/^--variable-reference-(.{9})-/)?.[1];
      if (prop && context.model.props.has(prop)) {
        return helpers.value({ name: prop, type: "Identifier" }, name);
      }
      return found[2]
        ? resolve({ type: "StringLiteral", value: found[2] }, name)
        : "inherit";
    };
    return resolve;
  };

  /** The declarations one piece of text has in one state. */
  const declarationsOf = (element, owner, key, helpers, isBlock) => {
    const resolve = resolver(owner, key, helpers);
    const entries = [...element.style].map(([name, node]) => [
      name,
      resolve(node, name),
    ]);
    const own = [...textDeclarations(entries)].filter(
      ([name]) => name !== "--font-selector"
    );
    const style = styleOf(element);
    const defaults = isBlock && !style ? [...TEXT_DEFAULTS] : [];
    return new Map([...defaults, ...own]);
  };

  const presetValue = (style, name) =>
    style
      ? (textStyleRules(style, "", context.color).rules[0].declarations.get(
          name
        ) ?? (name === "font-weight" ? "inherit" : "initial"))
      : (TEXT_DEFAULTS.get(name) ?? "initial");

  const signature = (node) =>
    node.kind === "text"
      ? `"${print(node.value)}"`
      : `${node.tag}(${(node.children ?? []).map(signature).join()})`;

  /** Base plus every state in which this text looks different. */
  const paintText = (element, owner, className, versions, isBlock, inline) => {
    const helpers = layers.helpersFor(className, inline);
    const base = declarationsOf(element, owner, "", helpers, isBlock);
    for (const [name, value] of withoutNothing(base)) {
      sheet.add({ element: className }, name, value);
    }
    const keys = new Set([...owner.variants.keys(), ...versions.keys()]);
    for (const key of keys) {
      const version =
        versions.get(key) ??
        versions.get(key.replace(/-(hover|pressed)$/, "")) ??
        element;
      const changed = declarationsOf(version, owner, key, helpers, isBlock);
      const target = { element: className, ...layers.stateOf(key) };
      for (const name of base.keys()) {
        if (!changed.has(name)) {
          changed.set(name, presetValue(styleOf(version), name));
        }
      }
      for (const [name, value] of changed) {
        sheet.add(target, name, value);
      }
    }
  };

  /** `className={…}`, with the text style that each variant uses. */
  const classCode = (names, element, versions) => {
    const own = styleOf(element)?.className ?? "";
    const base = [own, ...names].filter(Boolean).join(" ");
    const changes = [...versions].map(([id, version]) => [
      id,
      JSON.stringify(
        [styleOf(version)?.className ?? "", ...names].filter(Boolean).join(" ")
      ),
    ]);
    const code = scope.pick(JSON.stringify(base), changes);
    return code === JSON.stringify(base)
      ? `className=${code}`
      : `className={${code}}`;
  };

  const childVersions = (versions, index) =>
    new Map(
      [...versions]
        .map(([id, version]) => [id, flat(version.children)[index]])
        .filter(([, child]) => child)
    );

  const words = (node) => {
    const { ok, value } = literal(node);
    if (!ok || typeof value !== "string") {
      return `{${scope.run(node)}}`;
    }
    return /[{}<>]|^\s|\s$/.test(value) ? `{${JSON.stringify(value)}}` : value;
  };

  /** A prop's words take the place of all the words and line breaks here. */
  const wordsOnly = (nodes, content) => {
    const first = nodes.find((node) => node.kind === "text");
    return content && first ? [first] : nodes;
  };

  /** The words and inline tags inside a paragraph or heading. */
  const emitInline = (nodes, owner, versions, content, parentClass, inline) =>
    wordsOnly(flat(nodes), content)
      .map((node, index) => {
        if (node.kind === "text") {
          if (content) {
            return `{${content}}`;
          }
          const base = words(node.value);
          const changes = [...childVersions(versions, index)]
            .filter(([, other]) => other.kind === "text")
            .map(([id, other]) => [id, scope.run(other.value)]);
          const code = scope.pick(scope.run(node.value), changes);
          return code === scope.run(node.value) ? base : `{${code}}`;
        }
        if (context.isLink(node)) {
          const [anchor] = flat(node.children);
          return emitTag(
            anchor,
            owner,
            childVersions(versions, index),
            content,
            parentClass,
            inline,
            context.linkAttributes(node)
          );
        }
        return emitTag(
          node,
          owner,
          childVersions(versions, index),
          content,
          parentClass,
          inline
        );
      })
      .join("");

  const emitTag = (
    node,
    owner,
    versions,
    content,
    parentClass,
    inline,
    extra = ""
  ) => {
    const tag = plainTag(node.tag);
    if (tag === "br") {
      return "<br />";
    }
    const hasLook =
      [...node.style.keys()].some((name) => /^--framer/.test(name)) ||
      styleOf(node);
    let attributes = extra;
    if (hasLook) {
      const className = `${parentClass}-${tag === "a" ? "link" : tag}`;
      if (tag === "mark") {
        // A browser's own yellow marker has no place here.
        sheet.add({ element: className }, "background-color", "transparent");
        sheet.add({ element: className }, "color", "inherit");
      }
      paintText(node, owner, className, versions, false, inline);
      attributes += ` ${classCode([className], node, versions)}`;
    }
    const inner = emitInline(
      node.children,
      owner,
      versions,
      content,
      parentClass,
      inline
    );
    return `<${tag}${attributes}>${inner}</${tag}>`;
  };

  /** Rules for text whose tags only exist once the content is there. */
  const paintContent = (owner, className) => {
    const key = "stylesPresetsClassNames";
    const read = (node) => (node ? (literal(node).value ?? {}) : {});
    const base = read(owner.attributes.get(key));
    paintTags(base, `.${className}`);
    for (const [id, changed] of owner.overrides) {
      const other = read(changed.get(key));
      const different = Object.entries(other).filter(
        ([tag, framerClass]) => framerClass !== base[tag]
      );
      paintTags(
        Object.fromEntries(different),
        `.${context.block}[data-variant="${scope.titles.get(id)}"] .${className}`,
        base
      );
    }
  };

  const paintTags = (found, parent, below = {}) => {
    for (const [tag, framerClass] of Object.entries(found)) {
      const style = project.textStyles.get(framerClass);
      if (!style) {
        continue;
      }
      const selector = `${parent} ${tag}`;
      const { rules, spacing } = textStyleRules(style, selector, context.color);
      const under = project.textStyles.get(below[tag]);
      const reset = under
        ? [
            ...textStyleRules(
              under,
              "",
              context.color
            ).rules[0].declarations.keys(),
          ].map((name) => [name, presetValue(style, name)])
        : [];
      if (!["a", "code"].includes(tag)) {
        reset.push(["margin", "0"]);
      }
      rules[0].declarations = new Map([...reset, ...rules[0].declarations]);
      context.extraRules.push(...rules);
      if (spacing) {
        context.extraRules.push({
          declarations: new Map([["margin-top", spacing]]),
          media: "",
          selector: `${selector}:not(:first-child)`,
        });
      }
    }
  };

  /** A text layer inside an override gets its words as the \`text\` prop. */
  const withOverrides = (tag, inner, overrides) => {
    const component = overrides.reduce(
      (name, override) => context.wrapText(override, name, tag),
      ""
    );
    const text = inner.startsWith("<")
      ? `<>${inner}</>`
      : (inner.match(/^\{(.*)\}$/s)?.[1] ?? JSON.stringify(inner));
    return { component, text };
  };

  /** Text in a box taller than itself sits in the middle or at the bottom. */
  const alignText = (owner, className) => {
    const side = literal(owner.attributes.get("verticalAlignment")).value;
    const height = sheet.base(className, "height") ?? "auto";
    if (["center", "bottom"].includes(side) && height !== "auto") {
      sheet.add(
        { element: className },
        "align-content",
        side === "center" ? "center" : "end"
      );
    }
  };

  const emitText = (owner, attributes = "", overrides = []) => {
    const content = owner.attributes.get("text");
    // Words from a prop fill one paragraph, however many the design has.
    const shown = (nodes) => (content ? nodes.slice(0, 1) : nodes);
    const blocks = shown(flat(owner.children).map(joined));
    const versions = new Map(
      [...owner.overrides]
        .filter(([, changed]) => changed.has("children"))
        .map(([id, changed]) => [
          id,
          shown(flat(changed.get("children").nodes).map(joined)),
        ])
    );
    const texts = [...owner.overrides].filter(([, changed]) =>
      changed.has("text")
    );
    const written =
      content || texts.length > 0
        ? scope.pick(
            content ? scope.run(content) : JSON.stringify(literalText(blocks)),
            texts.map(([id, changed]) => [id, scope.run(changed.get("text"))])
          )
        : "";
    const inline = new Map();
    const isContent = blocks.some((block) => block.kind !== "element");
    if (isContent) {
      const className = layers.nameOf(owner, "text");
      layers.paint(plainOwner(owner), className, inline);
      alignText(owner, className);
      paintContent(owner, className);
      const code = scope.pick(
        scope.run(blocks[0].value),
        [...versions].map(([id, nodes]) => [
          id,
          nodes[0]?.kind === "element"
            ? `(${emit.jsxOf(nodes)})`
            : scope.run(nodes[0].value),
        ])
      );
      return `<div className="${className}"${context.inlineStyle(inline)}${attributes}>{${code}}</div>`;
    }
    const [first] = blocks;
    const tag = plainTag(first.tag);
    const className = layers.nameOf(
      owner,
      /^h\d/.test(tag) ? "heading" : "text"
    );
    const sameShape = [...versions.values()].every(
      (nodes) =>
        nodes.length === blocks.length &&
        nodes.every((node) => node.kind === "element")
    );
    if (!sameShape) {
      throw new Unsupported(
        "text with more paragraphs in one variant than another"
      );
    }
    if (blocks.length === 1 && !INLINE.has(tag)) {
      const byState = new Map(
        [...versions].map(([id, nodes]) => [id, nodes[0]])
      );
      layers.paint(plainOwner(owner), className, inline);
      alignText(owner, className);
      paintText(first, owner, className, byState, true, inline);
      if (!styleOf(first)) {
        sheet.add({ element: className }, "margin", "0");
      }
      const inner = emitInline(
        first.children,
        owner,
        byState,
        written,
        className,
        inline
      );
      const same = new Set([
        signature(first),
        ...[...byState.values()].map(signature),
      ]);
      context.used.textVersions ||= same.size > 1;
      const open = `${classCode([className], first, byState)}${context.inlineStyle(inline)}${attributes}`;
      if (overrides.length > 0) {
        const { component, text } = withOverrides(tag, inner, overrides);
        return `<${component} ${open} text={${text}} />`;
      }
      return `<${tag} ${open}>${inner}</${tag}>`;
    }
    if (overrides.length > 0) {
      throw new Unsupported("an override on text with several paragraphs");
    }
    layers.paint(plainOwner(owner), className, inline);
    alignText(owner, className);
    const spacingOf = (block) =>
      paragraphSpacing(
        [...block.style].map(([name, node]) => [name, literal(node).value])
      ) ||
      (styleOf(block)
        ? textStyleRules(styleOf(block), "", context.color).spacing
        : "");
    const inner = blocks
      .map((block, index) => {
        const blockTag = plainTag(block.tag);
        const blockClass = `${className}-${blockTag}${index || ""}`;
        const byState = new Map(
          [...versions].map(([id, nodes]) => [id, nodes[index]])
        );
        paintText(block, owner, blockClass, byState, true, inline);
        if (!styleOf(block)) {
          sheet.add({ element: blockClass }, "margin", "0");
        }
        if (index > 0 && spacingOf(block)) {
          sheet.add({ element: blockClass }, "margin-top", spacingOf(block));
        }
        const text = emitInline(
          block.children,
          owner,
          byState,
          written,
          blockClass,
          inline
        );
        return `<${blockTag} ${classCode([blockClass], block, byState)}>${text}</${blockTag}>`;
      })
      .join("");
    return `<div className="${className}"${context.inlineStyle(inline)}${attributes}>${inner}</div>`;
  };

  /** The layer without the text variables it only keeps for the text inside. */
  const plainOwner = (owner) => {
    const keep = (style) =>
      new Map([...style].filter(([name]) => !name.startsWith("--")));
    return {
      ...owner,
      style: keep(owner.style),
      variants: new Map(
        [...owner.variants].map(([key, style]) => [key, keep(style)])
      ),
    };
  };

  const literalText = (blocks) =>
    flat(blocks)
      .map((node) =>
        node.kind === "text"
          ? (literal(node.value).value ?? "")
          : literalText(node.children)
      )
      .join("");

  /** Formatted text used as a prop's default: just its tags and words. */
  const plainJsx = (node) => {
    if (node.kind === "text") {
      return words(node.value);
    }
    const inner = node.children.map(plainJsx).join("");
    if (node.kind === "fragment") {
      return node.children.length === 1 && node.children[0].kind === "element"
        ? inner
        : `<>${inner}</>`;
    }
    const tag = plainTag(node.tag);
    if (tag === "Link") {
      return inner.replace(/^<a/, `<a${context.linkAttributes(node)}`);
    }
    return inner ? `<${tag}>${inner}</${tag}>` : `<${tag} />`;
  };

  return { emitText, plainJsx };
};
