/** One canvas component, start to finish: compiled module in, React and CSS out. */
import { format } from "prettier";
import { literal, objectMap, parseCode, print, Unsupported } from "./ast.mjs";
import { createLayers } from "./canvas-layers.mjs";
import { createMarkup } from "./canvas-markup.mjs";
import {
  arrayFields,
  clashing,
  plainBorder,
  plainImage,
  propType,
} from "./canvas-props.mjs";
import {
  callbackOf,
  createScope,
  findRoot,
  handlerStatements,
} from "./canvas-scope.mjs";
import { emitSpecial, paintEffects } from "./canvas-special.mjs";
import { createText } from "./canvas-text.mjs";
import { rowsCode, runQuery, shapeTypes } from "./cms.mjs";
import { HELPER_CODE } from "./helpers.mjs";
import { camel, kebab, pascal, uniqueNames } from "./names.mjs";
import { readCanvas, readJsx } from "./read-canvas.mjs";
import { createSheet } from "./sheet.mjs";
import { printRules } from "./text.mjs";
import { tokenVars } from "./tokens.mjs";

const PHONE = /^(phone|mobile)$/i;
const TABLET = /^tablet$/i;
const LONG = 160;

/** Borders, images and page links in props, as ordinary values. */
const adapt = (node, known, scope) => {
  const constant = literal(node);
  if (known.kind === "border" && constant.ok && constant.value) {
    return scope.run(parseCode(JSON.stringify(plainBorder(constant.value))));
  }
  if (known.kind === "image" && constant.ok) {
    const image = plainImage(constant.value);
    return image ? JSON.stringify(image) : "undefined";
  }
  return scope.run(node);
};

/** The variant to show when none is asked for: by screen width, if it has them. */
const responsive = (titles, fallback) => {
  const phone = titles.find((title) => PHONE.test(title));
  const tablet = titles.find((title) => TABLET.test(title));
  if (!(phone || tablet) || PHONE.test(fallback) || TABLET.test(fallback)) {
    return null;
  }
  return { base: fallback, phone: phone ?? tablet, tablet: tablet ?? fallback };
};

const createContext = (model, project, name) => {
  const block = kebab(name);
  const scope = createScope(model, project);
  const sheet = createSheet(block, scope.titles.size);
  model.rootStyle = findRoot(model.tree)?.style;
  const context = {
    adapt: (node, known) => adapt(node, known, scope),
    block,
    color: (text) => tokenVars(String(text), project.tokens),
    consts: [],
    deps: new Map(),
    effects: [],
    extraRules: [],
    fieldNames: new Map(
      [...model.props.values()].flatMap(({ control }) =>
        control ? [...arrayFields(control)] : []
      )
    ),
    keyframes: [],
    layers: null,
    model,
    moving: new Map(),
    name,
    namesLayers: [...model.imports.values()].some(({ from }) =>
      project.readsLayers(from)
    ),
    notes: new Set(),
    project,
    queries: [],
    rootCode: null,
    scope,
    shapes: new Map(),
    sheet,
    used: scope.used,
    wrapped: new Map(),
  };
  context.layers = createLayers(context);
  return context;
};

const addDependencies = (context) => {
  context.use = (target) => {
    context.deps.set(target.name, target);
    return target.name;
  };
  context.wrap = (made, inner) => {
    const base = /^[a-z]/.test(inner) ? `"${inner}" as any` : inner;
    const wanted = `${pascal(made.name.replace(/^with/, ""))}${pascal(inner)}`;
    context.deps.set(made.name, made);
    context.wrapped.set(
      wanted,
      `const ${wanted}: React.ComponentType<any> = ${made.name}(${base});`
    );
    return wanted;
  };
};

const defaultRows = (name) => `default${pascal(name)}`;

const addTextOverrides = (context) => {
  context.wrapText = (made, inner, tag) => {
    const base =
      inner ||
      `({ text, ...rest }: { text?: React.ReactNode }) => <${tag} {...rest}>{text}</${tag}>`;
    const wanted = `${pascal(made.name.replace(/^with/, ""))}${inner || pascal(tag)}`;
    context.deps.set(made.name, made);
    context.wrapped.set(
      wanted,
      `const ${wanted}: React.ComponentType<any> = ${made.name}(${base});`
    );
    return wanted;
  };
};

const addQueries = (context) => {
  const { model, project, scope } = context;
  const itemNames = uniqueNames([
    ...scope.names.values(),
    "items",
    "index",
    "style",
    "current",
  ]);
  const freeName = uniqueNames([...scope.names.values()]);
  context.shapeOf = (node) => {
    const local = node.type === "Identifier" ? node.name : "";
    return context.shapes.get(local) ?? null;
  };
  context.query = (node, emitChildren) => {
    const run = (wanted) =>
      runQuery(wanted, { itemName: itemNames, model, project });
    const base = run(node.query);
    const name = freeName(
      context.queries.length === 0 ? "items" : camel(base.shape.collection)
    );
    const query = { base, name, versions: [] };
    for (const [id, other] of node.overrides) {
      const found = run(other);
      if (JSON.stringify(found.rows) !== JSON.stringify(base.rows)) {
        query.versions.push([id, found]);
      }
    }
    context.queries.push(query);
    context.shapes.set(node.items, base.shape);
    // Variants that show fewer rows of the same list simply cut it short.
    const cuts = query.versions
      .filter(
        ([, found]) =>
          JSON.stringify(found.rows) ===
          JSON.stringify(base.rows.slice(0, found.rows.length))
      )
      .map(([id, found]) => [id, `${name}.slice(0, ${found.rows.length})`]);
    query.byVariant = cuts.length < query.versions.length;
    let code = query.byVariant
      ? `(${name} ?? ${defaultRows(name)}[$current])`
      : scope.pick(name, cuts);
    if (base.filter) {
      code = `${code}.filter((${base.shape.item}) => ${base.filter(scope)})`;
    }
    scope.lists.push({
      item: "\u0000",
      names: new Map([[node.items, /[?.]/.test(code) ? `(${code})` : code]]),
    });
    for (const statement of node.statements) {
      for (const { id, init } of statement.declarations ?? []) {
        scope.lists.at(-1).names.set(id.name, init);
      }
    }
    const out = emitChildren(node.children);
    scope.lists.pop();
    return out;
  };
};

const rootWriter = (context) => {
  context.root = ({ attributes, children, inline, tag }) => {
    context.rootParts = { attributes, children, inline, tag };
    return "$root";
  };
};

/** Every prop that ends up in the code, with its type and default. */
const publishedProps = (context, code) => {
  const { model, scope } = context;
  const out = [];
  for (const prop of model.props.values()) {
    const name = scope.names.get(prop.id);
    if (
      prop.id === "variant" ||
      !new RegExp(`(?<![.\\w"-])${name}\\b`).test(code)
    ) {
      continue;
    }
    const known = propType(prop, model);
    let fallback = "";
    if (prop.imported) {
      throw new Unsupported(`the ${name} prop, which holds a Framer layer`);
    }
    if (prop.fallback) {
      const value = context.adapt(prop.fallback, known);
      fallback = value === "undefined" ? "" : value;
    }
    if (known.kind === "array") {
      fallback = arrayFallback(prop, context) ?? fallback;
    }
    out.push({
      fallback,
      id: prop.id,
      name,
      setter: model.states.has(prop.id),
      ...known,
    });
  }
  return out;
};

const arrayFallback = (prop, context) => {
  const { ok, value } = prop.fallback ? literal(prop.fallback) : { ok: false };
  if (!ok) {
    return null;
  }
  const rename = (entry) =>
    entry && typeof entry === "object"
      ? Object.fromEntries(
          Object.entries(entry).map(([key, inner]) => [
            context.fieldNames.get(key) ?? key,
            inner,
          ])
        )
      : entry;
  return context.color(JSON.stringify(value.map(rename)));
};

const interfaceCode = (context, props) => {
  const { name, queries, scope } = context;
  const titles = [...scope.titles.values()];
  const lines = props.flatMap((prop) => [
    `${prop.name}?: ${prop.type};`,
    ...(prop.setter
      ? [`on${pascal(prop.name)}Change?: (value: ${prop.type}) => void;`]
      : []),
  ]);
  for (const query of queries) {
    lines.push(
      `/** Rows to show. The defaults are from the ${query.base.shape.collection} collection. */`,
      `${query.name}?: ${query.typeName}[];`
    );
  }
  if (titles.length > 1) {
    lines.unshift(
      `variant?: ${titles.map((title) => JSON.stringify(title)).join(" | ")};`
    );
  }
  const clash = clashing([...props, ...queries].map((entry) => entry.name));
  const base = "React.HTMLAttributes<HTMLElement>";
  const extended =
    clash.length > 0
      ? `Omit<${base}, ${clash.map((entry) => `"${entry}"`).join(" | ")}>`
      : base;
  return `export interface ${name}Props extends ${extended} {\n${lines.join("\n")}\n}`;
};

const stateLines = (context, props) => {
  const { scope, used } = context;
  const titles = [...scope.titles.values()];
  const fallback = scope.titles.get(context.model.defaultVariant);
  const auto = responsive(titles, fallback);
  const lines = [];
  for (const prop of props.filter((entry) => entry.setter)) {
    const setter = `set${pascal(prop.name)}`;
    lines.push(
      `const [${prop.name}, ${setter}] = useControlled(${prop.name}Prop, on${pascal(prop.name)}Change);`
    );
    used.controlled = true;
  }
  if (auto) {
    used.breakpoint = true;
    lines.push("const screenSize = useScreenSize();");
    lines.push(
      `const ${used.state ? "chosen" : "variant"} = variantProp ?? ({ desktop: ${JSON.stringify(auto.base)}, phone: ${JSON.stringify(auto.phone)}, tablet: ${JSON.stringify(auto.tablet)} } as const)[screenSize];`
    );
  }
  if (used.state) {
    lines.push(
      `const [current, setCurrent] = useVariant<NonNullable<${context.name}Props["variant"]>>(${auto ? "chosen" : "variant"});`
    );
  }
  if (used.cycle) {
    const all = JSON.stringify(titles);
    lines.push(
      `const order = ${all} as const;`,
      "const nextVariant = order[(order.indexOf(current) + 1) % order.length];"
    );
  }
  if (used.hover) {
    lines.push("const [hovered, setHovered] = React.useState(false);");
  }
  if (used.pressed) {
    lines.push("const [pressed, setPressed] = React.useState(false);");
  }
  if (used.menu) {
    lines.push('const [menu, setMenu] = React.useState("");');
  }
  return { auto: Boolean(auto), fallback, lines };
};

/** `useOnVariantChange`: what a variant does by itself once it is showing. */
const variantEffect = (context) => {
  const { model, scope } = context;
  const statement = model.locals.find((entry) =>
    /^useOnVariantChange\(/.test(print(entry))
  );
  if (!statement) {
    return "";
  }
  const cases = [...objectMap(statement.expression.arguments[1])].map(
    ([id, node]) => {
      const lines = handlerStatements(callbackOf(node, scope), scope).join(" ");
      return id === "default"
        ? [scope.titles.get(model.defaultVariant), lines]
        : [scope.titles.get(id), lines];
    }
  );
  scope.used.state = true;
  const body = cases.map(([title, lines]) => {
    const later = lines.match(/^delay\(\(\) => \{ (.*) \}, (\d+)\);$/s);
    return later
      ? `if (current === ${JSON.stringify(title)}) { const timer = setTimeout(() => { ${later[1]} }, ${later[2]}); return () => clearTimeout(timer); }`
      : `if (current === ${JSON.stringify(title)}) { ${lines} }`;
  });
  return `React.useEffect(() => { ${body.join(" ")} return undefined; }, [current]);`;
};

const rootCode = (context) => {
  const { block, layers, rootParts, scope, used } = context;
  const { attributes, children, inline, tag } = rootParts;
  const vars = [...layers.rootVars, ...inline].map(
    ([name, code]) => `"${name}": ${code},`
  );
  const style =
    vars.length > 0
      ? `style={{ ${vars.join(" ")} ...style } as React.CSSProperties}`
      : "style={style}";
  const variant = scope.titles.size > 1 ? " data-variant={$current}" : "";
  const hover = used.hover
    ? " onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}"
    : "";
  const down = used.pressed
    ? " onPointerDown={() => setPressed(true)} onPointerUp={() => setPressed(false)}"
    : "";
  const open = `<${tag} {...rest}${attributes}${hover}${down} className={["${block}", className].filter(Boolean).join(" ")}${variant} ${style}`;
  return children ? `${open}>${children}</${tag}>` : `${open} />`;
};

const helpersCode = (used) => {
  const wanted = [
    used.press && "press",
    used.controlled && "useControlled",
    used.state && "useVariant",
    used.breakpoint && "useScreenSize",
  ].filter(Boolean);
  return wanted.map((name) => HELPER_CODE[name]).join("\n\n");
};

const typesCode = (code) =>
  [
    /\bBorderStyle\b/.test(code) &&
      "export interface BorderStyle { borderWidth?: string; borderStyle?: string; borderColor?: string }",
    /\bImageSource\b/.test(code) &&
      "export interface ImageSource { src: string; alt?: string }",
  ]
    .filter(Boolean)
    .join("\n");

const queryConsts = (context) =>
  context.queries.map((query) => {
    const { base, name } = query;
    query.typeName = `${context.name}${pascal(name === "items" ? "item" : name)}`;
    query.constant = defaultRows(name);
    const note =
      base.total > base.rows.length
        ? `/** The first ${base.rows.length} of ${base.total} rows. */\n`
        : "";
    const rows = context.color(rowsCode(base.rows));
    if (query.byVariant) {
      const other = new Map(query.versions);
      const sets = [...context.scope.titles].map(([id, title]) => [
        title,
        (other.get(id) ?? base).rows,
      ]);
      return `${shapeTypes(base.shape, query.typeName).join("\n")}\n\n/** Each variant shows its own rows until you pass some. */\nconst ${query.constant}: Record<string, ${query.typeName}[]> = ${context.color(rowsCode(Object.fromEntries(sets)))};`;
    }
    return `${shapeTypes(base.shape, query.typeName).join("\n")}\n\n${note}const ${query.constant}: ${query.typeName}[] = ${rows};`;
  });

const importLines = (context) => [
  'import * as React from "react";',
  ...[...context.deps.values()].map((target) =>
    target.isDefault
      ? `import ${target.name} from "./${target.file}";`
      : `import { ${target.name} } from "./${target.file}";`
  ),
  'import "./tokens.css";',
  `import "./${context.name}.css";`,
];

const assemble = (context, tree) => {
  const { model, name, queries, scope, used } = context;
  const effect = variantEffect(context);
  let body =
    tree === "$root"
      ? rootCode(context)
      : tree.replace("$root", rootCode(context));
  const props = publishedProps(context, `${body} ${effect}`);
  const queryCode = queryConsts(context);
  const state = stateLines(context, props);
  const consts = [];
  const params = [];
  if (scope.titles.size > 1) {
    params.push(
      state.auto
        ? "variant: variantProp"
        : `variant = ${JSON.stringify(state.fallback)}`
    );
  }
  for (const prop of props) {
    const local = prop.setter ? `${prop.name}: ${prop.name}Prop` : prop.name;
    let { fallback } = prop;
    if (fallback.length > LONG || (prop.kind === "array" && fallback)) {
      const constant = `default${pascal(prop.name)}`;
      consts.push(
        `const ${constant}${prop.kind === "richtext" ? "" : `: NonNullable<${name}Props["${prop.name}"]>`} = ${fallback};`
      );
      fallback = constant;
    }
    params.push(fallback ? `${local} = ${fallback}` : local);
    if (prop.setter) {
      params.push(`on${pascal(prop.name)}Change`);
    }
  }
  for (const query of queries) {
    params.push(
      query.byVariant ? query.name : `${query.name} = ${query.constant}`
    );
  }
  params.push("className", "style", "...rest");
  const current = used.state ? "current" : "variant";
  // Without a link it is a plain box, so it can sit inside another link.
  const link = body.match(/^<a\b[\s\S]*?\shref=\{(\w+)\}/)?.[1];
  const isOptional = props.some((prop) => prop.name === link && !prop.fallback);
  if (isOptional) {
    body = body.replace(/^<a\b/, "<Root").replace(/<\/a>$/, "</Root>");
  }
  const root = isOptional
    ? `const Root: React.ElementType = ${link} ? "a" : "div";`
    : "";
  const lines = [...state.lines, root, effect].filter(Boolean).join("\n");
  body = body.startsWith("{") ? `<>${body}</>` : body;
  const main = `${interfaceCode(context, props)}

${[...queryCode, ...consts, ...context.wrapped.values()].join("\n\n")}

export function ${name}({ ${params.join(", ")} }: ${name}Props) {
${lines}
return (${body});
}`;
  const helpers = helpersCode(used);
  const code = [importLines(context).join("\n"), typesCode(main), main, helpers]
    .filter(Boolean)
    .join("\n\n")
    .replaceAll("$current", current)
    .replace(
      /calc\(var\(--framer-root-font-size, 1rem\) \* ([\d.]+)\)/g,
      "$1rem"
    );
  return { code, props, title: model.id };
};

export const convertCanvas = async ({ id, name, project, source }) => {
  const model = readCanvas(source, id);
  const context = createContext(model, project, name);
  addDependencies(context);
  addTextOverrides(context);
  addQueries(context);
  rootWriter(context);
  context.special = (node, tools) => emitSpecial(node, context, tools);
  context.isLink = (node) => markup.isLink(node);
  context.linkAttributes = (node) => markup.linkAttributes(node);
  const emit = Object.assign((node) => markup.emit(node), {
    jsxOf: (nodes) => markup.jsxOf(nodes),
  });
  context.scope.scope.jsx = (node) =>
    /^_jsxs?$/.test(node.callee.name ?? "")
      ? parseCode(context.text.plainJsx(readJsx(node)))
      : null;
  context.emit = emit;
  const markup = createMarkup(context);
  context.inlineStyle = markup.inlineStyle;
  context.text = createText(context);
  const tree = emit(model.tree);
  paintEffects(context);
  context.layers.addTransitions(
    /setCurrent\(/.test(
      tree + JSON.stringify(context.rootParts?.children ?? "")
    ) || context.used.state
  );
  const { code, props } = assemble(context, tree);
  const css = `:where(.${context.block}, .${context.block} *) {\n  box-sizing: border-box;\n}\n\n${context.sheet.print([printRules(context.extraRules), ...context.keyframes])}`;
  const byId = new Map(props.map((prop) => [prop.id, prop]));
  for (const query of context.queries) {
    byId.set(query.name, { kind: "list", name: query.name });
  }
  const known = (key) => {
    if (key === "variant") {
      return context.scope.titles.size > 1
        ? { fallback: "", kind: "variant", name: "variant" }
        : null;
    }
    const change = key.match(/^on(.{9})Change$/)?.[1];
    if (change && byId.get(change)?.setter) {
      return {
        kind: "change",
        name: `on${pascal(byId.get(change).name)}Change`,
      };
    }
    return byId.get(key) ?? null;
  };
  return {
    deps: [...context.deps.values()],
    file: name,
    files: [
      {
        name: `${name}.tsx`,
        src: await format(code, { parser: "typescript" }),
      },
      { name: `${name}.css`, src: await format(css, { parser: "css" }) },
    ],
    name,
    notes: [...context.notes],
    propFor: known,
    titles: context.scope.titles,
  };
};
