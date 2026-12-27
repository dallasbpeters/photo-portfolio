/** What every name inside a compiled canvas component stands for. */
import {
  literal,
  objectEntries,
  objectMap,
  parseCode,
  print,
  returned,
  Unsupported,
} from "./ast.mjs";
import { enumTitles } from "./canvas-props.mjs";
import { createRewriter } from "./expressions.mjs";
import { camel, pascal, uniqueNames } from "./names.mjs";
import { tokenVars } from "./tokens.mjs";

const RESERVED = [
  "chosen",
  "className",
  "current",
  "hovered",
  "index",
  "menu",
  "order",
  "pressed",
  "rest",
  "screenSize",
  "style",
  "variant",
];
const NOTHING = new Set(["activeLocaleCode", "contentLocale"]);

/** Readable, unique titles for a component's variants, id to title. */
export const variantTitles = (model) => {
  const unique = uniqueNames([], " ");
  const human = new Map(
    Object.entries(model.titles).map(([title, id]) => [id, title.trim()])
  );
  const root = findRoot(model.tree);
  return new Map(
    model.order.map((id, index) => [
      id,
      unique(
        human.get(id) ?? root?.variantLayers.get(id) ?? `Variant ${index + 1}`
      ),
    ])
  );
};

export const findRoot = (node) => {
  if (!node || node.isRoot) {
    return node;
  }
  for (const child of [...(node.children ?? []), node.child]) {
    const found = child && findRoot(child);
    if (found) {
      return found;
    }
  }
  return null;
};

/** Prop ids to the names the component is published with. */
export const propNames = (model) => {
  const unique = uniqueNames(RESERVED);
  return new Map(
    [...model.props.values()].map((prop) => [
      prop.id,
      prop.id === "variant" ? "variant" : unique(camel(prop.name)),
    ])
  );
};

/** True for a prop that Framer keeps as a bare number. */
export const isNumberProp = (node, model) => {
  const control =
    node.type === "Identifier" && model.props.get(node.name)?.control;
  return (
    Boolean(control) &&
    /Number/.test(print(objectMap(control).get("type") ?? node))
  );
};

/** Whether a variant can pass a test: true, false, or null for "it depends". */
const passes = (code, title) => {
  const check = (node) => {
    if (node.type === "ParenthesizedExpression") {
      return check(node.expression);
    }
    if (node.type === "BooleanLiteral") {
      return node.value;
    }
    if (node.type === "UnaryExpression" && node.operator === "!") {
      const inner = check(node.argument);
      return inner === null ? null : !inner;
    }
    if (node.type === "BinaryExpression" && print(node.left) === "$current") {
      const same = node.right.value === title;
      return node.operator === "===" ? same : !same;
    }
    if (node.type === "ConditionalExpression") {
      const test = check(node.test);
      return test === null
        ? null
        : check(test ? node.consequent : node.alternate);
    }
    if (node.type === "LogicalExpression") {
      const sides = [check(node.left), check(node.right)];
      const stop = node.operator === "||";
      if (sides.includes(stop)) {
        return stop;
      }
      return sides.includes(null) ? null : !stop;
    }
    return null;
  };
  return check(parseCode(`(${code})`));
};

export const createScope = (model, project) => {
  const titles = variantTitles(model);
  const names = propNames(model);
  const used = { hover: false, press: false, pressed: false, state: false };
  const lists = [];
  /** The variants a stretch of markup can show up in, innermost last. */
  const allowed = [];
  const options = new Map(
    [...model.props.values()].flatMap((prop) => [...enumTitles(prop, model)])
  );
  const locals = new Map();
  for (const statement of model.locals) {
    for (const { id, init } of statement.declarations ?? []) {
      if (id.type === "Identifier" && init) {
        locals.set(id.name, init);
      }
    }
  }
  const setters = new Map(
    [...model.states].map(([id, setter]) => [
      setter,
      `set${pascal(names.get(id) ?? id)}`,
    ])
  );
  // biome-ignore lint/suspicious/noUnnecessaryConditions: set while the markup is written
  const current = () => (used.state ? "current" : "variant");

  const isVariant = (ids) => {
    const tests = ids.map((key) => {
      const [, id, gesture] = key.match(/^(.*?)(?:-(hover|pressed))?$/);
      const title = titles.get(id);
      const same =
        titles.size === 1 ? "" : `$current === ${JSON.stringify(title)}`;
      if (!gesture) {
        return same || "true";
      }
      used[gesture === "hover" ? "hover" : "pressed"] = true;
      const flag = gesture === "hover" ? "hovered" : "pressed";
      return same ? `(${flag} && ${same})` : flag;
    });
    return tests.length === 1 ? tests[0] : `(${tests.join(" || ")})`;
  };

  const page = (node) => {
    const entries = new Map(objectEntries(node));
    if (!entries.has("webPageId")) {
      return null;
    }
    const id = literal(entries.get("webPageId")).value;
    const path = project.pages.get(id);
    if (path === undefined) {
      return '"#"';
    }
    const hash = literal(entries.get("hash")).value;
    const suffix = hash ? `#${String(hash).replace(/^:/, "")}` : "";
    if (!path.includes(":")) {
      return JSON.stringify(`${path}${suffix}`);
    }
    const variables = entries.get("pathVariables");
    const [value] = variables
      ? objectEntries(variables).map(([, entry]) => entry)
      : [];
    const slug = value ? rewriter.run(value) : lists.at(-1)?.slug;
    return slug
      ? `\`${path.replace(/:[\w-]+/, `\${${slug}}`)}${suffix}\``
      : JSON.stringify(path.replace(/\/:.*$/, ""));
  };

  const linkValue = (entry) =>
    entry?.get("href") ? rewriter.run(entry.get("href")) : "undefined";

  const link = (list, index) => {
    const found = model.links.get(list);
    if (!found) {
      return null;
    }
    const base = linkValue(found.base[index]);
    const changes = [...found.overrides]
      .map(([id, links]) => [id, links[index] ? linkValue(links[index]) : base])
      .filter(([, value]) => value !== base);
    return pick(base, changes);
  };

  /** One value that some variants change, as a short conditional. */
  const pick = (first, all) => {
    const shown = allowed.at(-1);
    let changes = all;
    let base = first;
    if (shown) {
      changes = all.filter(([id]) =>
        shown.has(id.replace(/-(hover|pressed)$/, ""))
      );
      const plain = changes.filter(([id]) => !/-(hover|pressed)$/.test(id));
      const [common] = plain;
      if (
        plain.length === shown.size &&
        plain.every(([, value]) => value === common[1])
      ) {
        [, base] = common;
      }
    }
    const byValue = Map.groupBy(changes, ([, value]) => value);
    let code = base;
    for (const [value, group] of [...byValue].reverse()) {
      if (value !== base) {
        code = `${isVariant(group.map(([id]) => id))} ? ${value} : (${code})`;
      }
    }
    return code;
  };

  /** Runs `write` knowing that only variants passing the test show it. */
  const within = (test, write) => {
    const before = allowed.at(-1) ?? new Set(titles.keys());
    const after = new Set(
      [...before].filter((id) => passes(test, titles.get(id)) !== false)
    );
    allowed.push(after);
    const out = write();
    allowed.pop();
    return out;
  };

  const name = (local) => {
    for (const list of lists.toReversed()) {
      if (list.names.has(local)) {
        return list.names.get(local);
      }
    }
    if (setters.has(local)) {
      return setters.get(local);
    }
    if (model.props.has(local)) {
      return names.get(local);
    }
    if (NOTHING.has(local)) {
      return "undefined";
    }
    if (locals.has(local)) {
      return locals.get(local);
    }
    const constant = model.constants.get(local);
    return constant && literal(constant).ok ? constant : null;
  };

  const scope = {
    function: (local) => {
      const fn = locals.get(local) ?? model.constants.get(local);
      const isFunction = /Function/.test(fn?.type ?? "");
      return isFunction && /^(isDisplayed|convertFrom|matches)/.test(local)
        ? fn
        : null;
    },
    isNumber: (node) => isNumberProp(node, model),
    isVariant,
    jsx: () => null,
    link,
    member: (code) => {
      const menu = code.match(/^(overlay\d*)\.visible$/)?.[1];
      return menu ? `menu === "${menu}"` : null;
    },
    name,
    page,
    string(text) {
      if (this.inVariant && this.target?.has(text)) {
        return this.target.get(text);
      }
      return options.get(text) ?? tokenVars(text, project.tokens);
    },
  };
  const rewriter = createRewriter(scope);
  return {
    current,
    isVariant,
    lists,
    locals,
    names,
    pick,
    rewriter,
    run: (node) => rewriter.run(node),
    runVariant: (node, target) =>
      createRewriter({ ...scope, target }).run(node),
    scope,
    setters,
    titles,
    used,
    within,
  };
};

/** `await onX(...)`, `setVariant(…)` and friends, as plain statements. */
export const handlerStatements = (fn, scope) => {
  const lines = [];
  const visit = (statement) => {
    const code = print(statement);
    if (/^setGestureState\(/.test(code)) {
      return;
    }
    const passed = code.match(/^if \((\w+)\) \{\s*const res = await \1\(/);
    if (passed) {
      lines.push(`${scope.names.get(passed[1]) ?? passed[1]}?.();`);
      return;
    }
    const jump = code.match(/^setVariant\((?:"([^"]+)"|(CycleVariantState))/);
    if (jump) {
      scope.used.state = true;
      lines.push(
        jump[2]
          ? "setCurrent(nextVariant);"
          : `setCurrent(${JSON.stringify(scope.titles.get(jump[1]))});`
      );
      scope.used.cycle ||= Boolean(jump[2]);
      return;
    }
    const later = code.match(/^await delay\(\(\) => (.*), ([\de.]+)\);$/s);
    if (later) {
      const inner = handlerStatements(
        {
          body: {
            body: [statement.expression.argument.arguments[0].body],
            type: "BlockStatement",
          },
        },
        scope
      );
      lines.push(`delay(() => { ${inner.join(" ")} }, ${Number(later[2])});`);
      return;
    }
    const setter = code.match(/^(set\w+)\?\.\(/);
    if (setter && scope.setters.has(setter[1])) {
      const [value] = statement.expression.arguments;
      lines.push(`${scope.setters.get(setter[1])}(${scope.run(value)});`);
      return;
    }
    if (/^overlay\.(show|hide)\(\)/.test(code)) {
      lines.push(code.includes("show") ? "setMenu($menu);" : 'setMenu("");');
      return;
    }
    if (/^return\b/.test(code)) {
      return;
    }
    throw new Unsupported(`an interaction it can't read: ${code.slice(0, 80)}`);
  };
  const body = fn.body.type === "BlockStatement" ? fn.body.body : [fn.body];
  for (const statement of body) {
    visit(
      /Expression$/.test(statement.type)
        ? { expression: statement, type: "ExpressionStatement" }
        : statement
    );
  }
  return lines;
};

/** The function inside `activeVariantCallback(async (…) => {…})`. */
export const callbackOf = (node, scope) => {
  if (node.type === "Identifier") {
    const local = scope.locals.get(node.name);
    return local ? callbackOf(local, scope) : null;
  }
  if (node.type === "ArrowFunctionExpression") {
    return callbackOf(returned(node), scope);
  }
  if (node.type === "CallExpression") {
    return node.callee.name === "activeVariantCallback"
      ? node.arguments[0]
      : callbackOf(node.callee, scope);
  }
  return null;
};
