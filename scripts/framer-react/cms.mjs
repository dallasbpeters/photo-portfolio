/**
 * Framer pages read collections while they render. A plain component gets the
 * same rows as an `items` prop, with today's rows as its defaults.
 */
import {
  literal,
  objectMap,
  parseCode,
  print,
  returned,
  Unsupported,
} from "./ast.mjs";
import { camel, uniqueNames } from "./names.mjs";

const SAMPLE = 8;
const UNKNOWN = Symbol("depends on a prop");

const single = (name) =>
  camel(name)
    .replace(/ies$/, "y")
    .replace(/(?<!s)s$/, "") || "item";

/** The query's object literal, whichever way the compiled file wraps it. */
const queryObject = (fn) => {
  const body = returned(fn);
  return body.type === "CallExpression" ? body.arguments[0] : body;
};

const collectionOf = (from, model, project) => {
  const local = print(objectMap(from).get("data"));
  const id = model.imports.get(local)?.from.match(/([\w-]+)\.js$/)?.[1];
  const found = project.collections.get(id);
  if (!found) {
    throw new Unsupported(
      `the collection behind ${local} isn't in the project`
    );
  }
  return found;
};

/** Framer's API gives an item's slug on its own, without the slug field's id. */
const fieldValue = (row, id) => {
  if (id === "id") {
    return row.id;
  }
  return id in row.values ? row.values[id] : row.slug;
};

const fieldOf = (collection, id) =>
  collection.fields.find((field) => field.id === id) ??
  (id !== "id" && collection.items.some(({ slug }) => slug)
    ? { id, name: "Slug", type: "slug" }
    : undefined);

const createEvaluator = (rows, context) => {
  const evaluate = (node) => {
    const entries = objectMap(node);
    const type = literal(entries.get("type")).value;
    if (type === "LiteralValue") {
      const { ok, value } = literal(entries.get("value"));
      return ok ? value : UNKNOWN;
    }
    if (type === "Identifier") {
      const row = rows.get(literal(entries.get("collection")).value);
      return row && fieldValue(row, literal(entries.get("name")).value);
    }
    if (type === "BinaryOperation") {
      return binary(
        literal(entries.get("operator")).value,
        evaluate(entries.get("left")),
        evaluate(entries.get("right"))
      );
    }
    if (type === "FunctionCall") {
      const name = literal(entries.get("functionName")).value;
      const args = entries.get("arguments").elements.map(evaluate);
      return call(name, args);
    }
    if (type === "Select") {
      const inner = select(node, context, rows);
      const [first] = inner.entries.get("select").elements;
      return inner.rows.map((row) =>
        createEvaluator(inner.at(row), context)(first)
      );
    }
    if (type === "UnaryOperation") {
      const value = evaluate(entries.get("value") ?? entries.get("argument"));
      return value === UNKNOWN ? UNKNOWN : !value;
    }
    throw new Unsupported(`a ${type} in a collection filter`);
  };
  return evaluate;
};

const empty = (value) => (value === undefined || value === "" ? null : value);

const binary = (operator, left, right) => {
  const isUnknown = left === UNKNOWN || right === UNKNOWN;
  if (operator === "or" && (left === true || right === true)) {
    return true;
  }
  if (operator === "and" && (left === false || right === false)) {
    return false;
  }
  if (isUnknown) {
    return UNKNOWN;
  }
  switch (operator) {
    case "or":
      return Boolean(left || right);
    case "and":
      return Boolean(left && right);
    case "==":
      return empty(left) === empty(right);
    case "!=":
      return empty(left) !== empty(right);
    case "in":
      return (right ?? []).includes(left);
    case "<":
      return left < right;
    case ">":
      return left > right;
    case "<=":
      return left <= right;
    case ">=":
      return left >= right;
    default:
      throw new Unsupported(`"${operator}" in a collection filter`);
  }
};

const call = (name, args) => {
  if (args.includes(UNKNOWN)) {
    return UNKNOWN;
  }
  const [first, second] = args;
  if (name === "CONTAINS") {
    return String(first ?? "")
      .toLowerCase()
      .includes(String(second ?? "").toLowerCase());
  }
  if (name === "ARRAY" || name === "FLAT_ARRAY") {
    return args.flat(2);
  }
  if (name === "INDEX_OF") {
    return (first ?? []).indexOf(second);
  }
  throw new Unsupported(`${name} in a collection filter`);
};

const compare = (left, right) => {
  if (left === right) {
    return 0;
  }
  if (left === undefined || left === null) {
    return 1;
  }
  return left < right ? -1 : 1;
};

/** Rows and their shape for one `Select`. `outer` holds the rows around it. */
const select = (query, context, outer = new Map()) => {
  const { model, project } = context;
  const entries = objectMap(query);
  const from = entries.get("from");
  const alias = literal(objectMap(from).get("alias")).value;
  const collection = collectionOf(from, model, project);
  const at = (row) => new Map([...outer, [alias, row]]);
  const where = entries.get("where");
  let live = false;
  let rows = collection.items.filter((row) => {
    if (!where) {
      return true;
    }
    const found = createEvaluator(at(row), context)(where);
    live ||= found === UNKNOWN;
    return found === UNKNOWN || Boolean(found);
  });
  for (const order of (entries.get("orderBy")?.elements ?? []).toReversed()) {
    const direction =
      literal(objectMap(order).get("direction")).value === "desc" ? -1 : 1;
    rows = rows.toSorted(
      (left, right) =>
        direction *
        compare(
          createEvaluator(at(left), context)(order),
          createEvaluator(at(right), context)(order)
        )
    );
  }
  const number = (name) =>
    entries.has(name)
      ? (literal(objectMap(entries.get(name)).get("value")).value ?? 0)
      : null;
  const offset = number("offset") ?? 0;
  rows = rows.slice(offset, offset + (number("limit") ?? rows.length));
  const total = rows.length;
  if (outer.size === 0) {
    rows = rows.slice(0, SAMPLE);
  }
  return { alias, at, collection, entries, live, rows, total, where };
};

/** Field ids to readable names, unique within the collection. */
const fieldNames = (collection) => {
  const unique = uniqueNames(["id", "key"]);
  const slug = collection.items.some((item) => item.slug)
    ? [["slug", unique("slug")]]
    : [];
  const names = new Map([
    ...slug,
    ...collection.fields.map((field) => [
      field.id,
      unique(camel(field.name) || "field"),
    ]),
  ]);
  return {
    get: (id) =>
      id === "id" ? undefined : (names.get(id) ?? names.get("slug")),
  };
};

const TYPES = {
  boolean: "boolean",
  color: "string",
  formattedText: "richtext",
  image: "image",
  link: "string",
  number: "number",
  richtext: "richtext",
};

const EMPTY = { boolean: false, number: 0 };
const VOID = /^(br|hr|img)$/;
const KEPT = /^(alt|href|rel|src|target)$/;

/** Formatted text, which Framer keeps as HTML, as JSX for the default rows. */
const htmlJsx = (html) => {
  const jsx = html
    .replace(/[{}]/g, (brace) => `{"${brace}"}`)
    .replace(/<([a-z]\w*)((?:\s[^<>]*?)?)\s*\/?>/g, (_, tag, attributes) => {
      const kept = [...attributes.matchAll(/\s([\w-]+)="([^"]*)"/g)]
        .filter(([, name]) => KEPT.test(name))
        .map(([text]) => text)
        .join("");
      return `<${tag}${kept}${VOID.test(tag) ? " /" : ""}>`;
    });
  const code = `<>${jsx}</>`;
  parseCode(code);
  return code;
};

/** Default rows as code: like JSON, with JSX where the text has formatting. */
export const rowsCode = (value) => {
  if (Array.isArray(value)) {
    return `[${value.map(rowsCode).join(", ")}]`;
  }
  if (value && typeof value === "object") {
    return (
      value.jsx ??
      `{ ${Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([name, entry]) => `${JSON.stringify(name)}: ${rowsCode(entry)}`)
        .join(", ")} }`
    );
  }
  return JSON.stringify(value);
};

const jsWhere = (node, list, scope) => {
  const entries = objectMap(node);
  const type = literal(entries.get("type")).value;
  const inner = (name) => jsWhere(entries.get(name), list, scope);
  if (type === "LiteralValue") {
    const { ok, value } = literal(entries.get("value"));
    return ok && list.choices.has(value)
      ? JSON.stringify(list.choices.get(value))
      : scope.run(entries.get("value"));
  }
  if (type === "Identifier") {
    return `${list.item}.${list.names.get(literal(entries.get("name")).value) ?? "id"}`;
  }
  if (type === "BinaryOperation") {
    const operator = literal(entries.get("operator")).value;
    const symbol =
      { "!=": "!==", "==": "===", and: "&&", or: "||" }[operator] ?? operator;
    const right = inner("right");
    return right === "null" && operator === "=="
      ? `!${inner("left")}`
      : `(${inner("left")} ${symbol} ${right})`;
  }
  const [first, second] = entries
    .get("arguments")
    .elements.map((entry) => jsWhere(entry, list, scope));
  return `${first}.includes(${second} ?? "")`;
};

const identifiers = (node, found = new Set()) => {
  const entries = objectMap(node);
  if (literal(entries.get("type")).value === "Identifier") {
    found.add(literal(entries.get("name")).value);
  }
  for (const [, value] of entries) {
    if (value.type === "ObjectExpression") {
      identifiers(value, found);
    }
    if (value.type === "ArrayExpression") {
      for (const element of value.elements) {
        identifiers(element, found);
      }
    }
  }
  return found;
};

const shapeAndRows = (query, context, outer) => {
  const result = select(query, context, outer);
  const names = fieldNames(result.collection);
  const fields = new Map();
  const item = context.itemName(single(result.collection.name));
  const readers = [];
  const addField = (id) => {
    const field = fieldOf(result.collection, id);
    if (id === "id" || !field || fields.has(id)) {
      return;
    }
    fields.set(id, {
      name: names.get(id),
      type: TYPES[field.type] ?? "string",
    });
    readers.push((row, out) => {
      const type = TYPES[field.type];
      const given = fieldValue(row, id);
      const value = context.project.choices.get(given) ?? given;
      out[names.get(id)] =
        type === "richtext"
          ? value && { jsx: htmlJsx(value) }
          : (value ?? EMPTY[type] ?? "");
      if (type === "image" && !value) {
        delete out[names.get(id)];
      }
    });
  };
  for (const entry of result.entries.get("select").elements) {
    const parts = objectMap(entry);
    if (literal(parts.get("type")).value === "Identifier") {
      addField(literal(parts.get("name")).value);
      continue;
    }
    const alias = literal(parts.get("alias")).value;
    const [inner] = parts.get("arguments").elements;
    const field = result.collection.fields.find(({ id }) => id === alias);
    const isFlat = literal(parts.get("functionName")).value === "FLAT_ARRAY";
    const nestedName = camel(
      field?.name ??
        collectionOf(
          objectMap(inner).get("from"),
          context.model,
          context.project
        ).name
    );
    readers.push((row, out) => {
      const nested = shapeAndRows(
        inner,
        { ...context, itemName: context.keepName(alias) },
        result.at(row)
      );
      out[nestedName] = isFlat
        ? nested.rows.map((entryRow) => entryRow.id)
        : nested.rows;
    });
    const sample = shapeAndRows(
      inner,
      { ...context, itemName: context.keepName(alias) },
      result.at({ id: "", values: {} })
    );
    fields.set(
      alias,
      isFlat
        ? { name: nestedName, type: "ids" }
        : { name: nestedName, shape: sample.shape, type: "list" }
    );
  }
  if (result.live) {
    for (const id of identifiers(result.where)) {
      addField(id);
    }
  }
  const rows = result.rows.map((row) => {
    const out = { id: row.id };
    for (const read of readers) {
      read(row, out);
    }
    return out;
  });
  const slugField = [...fields].find(
    ([id]) => fieldOf(result.collection, id)?.type === "slug"
  );
  return {
    filter: result.live
      ? (scope) =>
          jsWhere(
            result.where,
            { choices: context.project.choices, item, names },
            scope
          )
      : null,
    rows,
    shape: {
      collection: result.collection.name,
      fields,
      item,
      slug: slugField?.[1].name,
    },
    total: result.total,
  };
};

export const runQuery = (name, context) => {
  const fn = context.model.constants.get(name);
  if (!fn) {
    throw new Unsupported(`the query ${name}`);
  }
  const kept = new Map();
  return shapeAndRows(
    queryObject(fn),
    {
      ...context,
      keepName: (alias) => (wanted) => {
        if (!kept.has(alias)) {
          kept.set(alias, context.itemName(wanted));
        }
        return kept.get(alias);
      },
    },
    new Map()
  );
};

/** The TypeScript type for a row, and for the rows inside it. */
export const shapeTypes = (shape, typeName, out = []) => {
  const lines = ["id: string;"];
  for (const field of shape.fields.values()) {
    if (field.type === "list") {
      const inner = `${typeName}${field.name[0].toUpperCase()}${field.name.slice(1)}`;
      shapeTypes(field.shape, inner, out);
      lines.push(`${field.name}: ${inner}[];`);
    } else if (field.type === "ids") {
      lines.push(`${field.name}: string[];`);
    } else if (field.type === "image") {
      lines.push(`${field.name}?: ImageSource;`);
    } else {
      lines.push(
        field.type === "richtext"
          ? `${field.name}?: React.ReactNode;`
          : `${field.name}: ${field.type};`
      );
    }
  }
  out.push(`export interface ${typeName} { ${lines.join(" ")} }`);
  return out;
};
