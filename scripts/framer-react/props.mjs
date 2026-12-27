/** Lists a converted component's props, for the table on its docs page. */
import { objectEntries, parse, print } from "./ast.mjs";

const STANDARD = new Set(["className", "style"]);
const LONG_TYPE = 70;
const LONG_DEFAULT = 40;

const isObject = (node) => node?.type === "ObjectExpression";

const typeText = (node) => {
  const text = print(node).replace(/\s+/g, " ");
  if (text.length <= LONG_TYPE && !text.startsWith("{")) {
    return text;
  }
  if (node.type === "TSUnionType") {
    const [first, second] = node.types.map((part) => print(part));
    return `${first} | ${second} | …${node.types.length - 2} more`;
  }
  return node.type === "TSArrayType" || text.startsWith("Array<")
    ? "a list"
    : "an object";
};

const defaultText = (node) => {
  if (!node || node.type === "Identifier") {
    return "";
  }
  const text = print(node).replace(/\s+/g, " ");
  return text.length <= LONG_DEFAULT && !isObject(node) && !text.includes("`")
    ? text
    : "";
};

const noteOf = (node) =>
  (node.leadingComments ?? [])
    .at(-1)
    ?.value.replace(/^\s*\*+|\*+\s*$/g, "")
    .replace(/\s*\n\s*\*\s?/g, " ")
    .trim() ?? "";

/** `{ name, type, fallback, note }` for each prop of `name` in its file. */
export const listProps = (src, name) => {
  const statements = parse(src).program.body.map(
    (node) => node.declaration ?? node
  );
  const own = statements.find(
    (node) =>
      node?.type === "TSInterfaceDeclaration" && node.id.name === `${name}Props`
  );
  if (!own) {
    return [];
  }
  const defaults = new Map();
  for (const node of statements) {
    const [first] = node?.declarations ?? [];
    if (
      first?.id.name?.toLowerCase() === `${name}defaults`.toLowerCase() &&
      isObject(first.init)
    ) {
      for (const [prop, value] of objectEntries(first.init)) {
        defaults.set(prop, value);
      }
    }
    if (node?.type === "FunctionDeclaration" && node.id?.name === name) {
      for (const { key, value } of node.params[0]?.properties ?? []) {
        if (value?.type === "AssignmentPattern") {
          defaults.set(key.name, value.right);
        }
      }
    }
  }
  return own.body.body
    .filter(
      ({ key, type }) =>
        type === "TSPropertySignature" && !STANDARD.has(key.name)
    )
    .map((node) => {
      const prop = node.key.name ?? node.key.value;
      return {
        fallback: defaultText(defaults.get(prop)),
        name: prop,
        note: noteOf(node),
        type: typeText(node.typeAnnotation.typeAnnotation),
      };
    });
};
