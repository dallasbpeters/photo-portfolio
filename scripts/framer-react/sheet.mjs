/** Collects a component's styles while it is read, and prints its CSS file. */
import { printRule } from "./css.mjs";

const attribute = (variants) =>
  variants.length === 1
    ? `[data-variant="${variants[0]}"]`
    : `:is(${variants.map((name) => `[data-variant="${name}"]`).join(", ")})`;

export const createSheet = (block, variantCount) => {
  /** `class|variant|gesture|pseudo` to its declarations, in reading order. */
  const rules = new Map();

  const add = (target, name, value) => {
    const { element, gesture = "", pseudo = "", variant = "" } = target;
    const key = [element, variant, gesture, pseudo].join("|");
    if (!rules.has(key)) {
      rules.set(key, {
        declarations: new Map(),
        element,
        gesture,
        pseudo,
        variant,
      });
    }
    rules.get(key).declarations.set(name, value);
  };

  const read = (target, name) => {
    const { element, gesture = "", pseudo = "", variant = "" } = target;
    return rules
      .get([element, variant, gesture, pseudo].join("|"))
      ?.declarations.get(name);
  };

  const base = (element, name, pseudo = "") => read({ element, pseudo }, name);

  /** A rule that only repeats the one under it says nothing. */
  const prune = () => {
    for (const rule of rules.values()) {
      if (rule.variant || rule.gesture) {
        const under = [
          rule.gesture && rule.variant ? { variant: rule.variant } : null,
          {},
        ].filter(Boolean);
        for (const [name, value] of rule.declarations) {
          const below = under
            .map((state) =>
              read(
                { element: rule.element, pseudo: rule.pseudo, ...state },
                name
              )
            )
            .find((found) => found !== undefined);
          if (below === value) {
            rule.declarations.delete(name);
          }
        }
      }
    }
  };

  const selector = ({ element, gesture, pseudo }, variants) => {
    const all = variants.length === 0 || variants.length === variantCount;
    const state = `${all ? "" : attribute(variants)}${gesture ? `:${gesture}` : ""}`;
    const root = `.${block}${state}`;
    if (element === block) {
      return `${root}${pseudo}`;
    }
    return `${state ? `${root} ` : ""}.${element}${pseudo}`;
  };

  /** Variants whose rule is the same share one. */
  const grouped = () => {
    const groups = new Map();
    for (const rule of rules.values()) {
      if (rule.declarations.size === 0) {
        continue;
      }
      const body = [...rule.declarations]
        .map((entry) => entry.join(":"))
        .join(";");
      const key = rule.variant
        ? [rule.element, rule.gesture, rule.pseudo, body].join("|")
        : `${rule.element}|${rule.pseudo}|${rule.gesture}|base`;
      const found = groups.get(key);
      if (found) {
        found.variants.push(rule.variant);
      } else {
        groups.set(key, {
          ...rule,
          variants: rule.variant ? [rule.variant] : [],
        });
      }
    }
    return [...groups.values()];
  };

  /** Lines of a flex box only need aligning when it can have several. */
  const dropAlignContent = () => {
    const wrapping = new Set(
      [...rules.values()]
        .filter((rule) => rule.declarations.get("flex-wrap") === "wrap")
        .map((rule) => rule.element)
    );
    for (const rule of rules.values()) {
      const isBox = /flex|grid/.test(base(rule.element, "display") ?? "");
      if (isBox && !wrapping.has(rule.element)) {
        rule.declarations.delete("align-content");
      }
    }
  };

  const print = (extra = []) => {
    dropAlignContent();
    prune();
    const list = grouped();
    const bases = list.filter(
      (rule) => !(rule.variants.length || rule.gesture)
    );
    const variants = list.filter(
      (rule) => rule.variants.length && !rule.gesture
    );
    const gestures = list.filter((rule) => rule.gesture);
    const blocks = bases.map((rule) =>
      printRule(selector(rule, []), rule.declarations)
    );
    const byVariant = Map.groupBy(variants, (rule) => rule.variants.join(", "));
    for (const [names, group] of byVariant) {
      blocks.push(
        `/* ${names} */\n${group
          .map((rule) =>
            printRule(selector(rule, rule.variants), rule.declarations)
          )
          .join("\n")}`
      );
    }
    for (const gesture of ["hover", "active"]) {
      const group = gestures.filter((rule) => rule.gesture === gesture);
      const text = group
        .map((rule) =>
          printRule(
            selector(rule, rule.variants),
            rule.declarations,
            gesture === "hover" ? "  " : ""
          )
        )
        .join("\n");
      if (text) {
        blocks.push(
          gesture === "hover" ? `@media (hover: hover) {\n${text}}\n` : text
        );
      }
    }
    return [...blocks, ...extra].filter(Boolean).join("\n");
  };

  return { add, base, print, prune, read, rules };
};
