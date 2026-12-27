/**
 * Small helpers over Babel's syntax tree, shared by both converters: the one
 * that reads Framer's compiled canvas components and the one that reads code
 * files.
 */
import generatorModule from "@babel/generator";
import { parse as babelParse, parseExpression } from "@babel/parser";
import traverseModule from "@babel/traverse";

const generate = generatorModule.default ?? generatorModule;
const traverse = traverseModule.default ?? traverseModule;

export { traverse };

/** Something in Framer's output that has no faithful plain React version yet. */
export class Unsupported extends Error {}

export const parse = (source) =>
  babelParse(source, {
    plugins: ["jsx", "typescript"],
    sourceType: "module",
  });

export const parseCode = (code) =>
  parseExpression(code, { plugins: ["jsx", "typescript"] });

/** The node as source text. */
export const print = (node, comments = false) =>
  generate(node, { comments, jsescOption: { minimal: true } }).code;

export const keyOf = (property) =>
  property.key?.name ?? String(property.key?.value ?? "");

/** An object literal's own properties, name to value node. Spreads are left out. */
export const objectEntries = (node) =>
  (node?.properties ?? [])
    .filter((property) => property.type === "ObjectProperty")
    .map((property) => [keyOf(property), property.value]);

export const objectMap = (node) => new Map(objectEntries(node));

const literalObject = (node) => {
  const out = {};
  for (const property of node.properties) {
    if (property.type !== "ObjectProperty") {
      return { ok: false };
    }
    const inner = literal(property.value);
    if (!inner.ok) {
      return inner;
    }
    out[keyOf(property)] = inner.value;
  }
  return { ok: true, value: out };
};

const literalArray = (node) => {
  const out = [];
  for (const element of node.elements) {
    const inner = literal(element);
    if (!inner.ok) {
      return inner;
    }
    out.push(inner.value);
  }
  return { ok: true, value: out };
};

const literalUnary = (node) => {
  const inner = literal(node.argument);
  if (inner.ok && node.operator === "-") {
    return { ok: true, value: -inner.value };
  }
  if (inner.ok && node.operator === "!") {
    return { ok: true, value: !inner.value };
  }
  return node.operator === "void"
    ? { ok: true, value: undefined }
    : { ok: false };
};

/** The plain value of a node that holds nothing but literals. */
export const literal = (node) => {
  switch (node?.type) {
    case "StringLiteral":
    case "NumericLiteral":
    case "BooleanLiteral":
      return { ok: true, value: node.value };
    case "NullLiteral":
      return { ok: true, value: null };
    case "Identifier":
      return node.name === "undefined"
        ? { ok: true, value: undefined }
        : { ok: false };
    case "TemplateLiteral":
      return node.expressions.length === 0
        ? { ok: true, value: node.quasis[0].value.cooked }
        : { ok: false };
    case "ObjectExpression":
      return literalObject(node);
    case "ArrayExpression":
      return literalArray(node);
    case "UnaryExpression":
      return literalUnary(node);
    default:
      return { ok: false };
  }
};

/** Every top-level `const` in a file, name to its value node. */
export const topLevel = (ast) => {
  const found = new Map();
  for (const statement of ast.program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type === "VariableDeclaration") {
      for (const { id, init } of declaration.declarations) {
        if (id.type === "Identifier" && init) {
          found.set(id.name, init);
        }
      }
    }
    if (declaration?.type === "FunctionDeclaration") {
      found.set(declaration.id.name, declaration);
    }
  }
  return found;
};

/** Imported names, local name to `{ from, name }`. */
const importedName = (specifier) => {
  if (specifier.type === "ImportSpecifier") {
    return specifier.imported.name ?? specifier.imported.value;
  }
  return specifier.type === "ImportNamespaceSpecifier" ? "*" : "default";
};

export const importsOf = (ast) => {
  const found = new Map();
  for (const statement of ast.program.body) {
    if (statement.type === "ImportDeclaration") {
      for (const specifier of statement.specifiers) {
        found.set(specifier.local.name, {
          from: statement.source.value,
          name: importedName(specifier),
        });
      }
    }
  }
  return found;
};

/** What a function hands back, for an arrow with a bare or a braced body. */
export const returned = (fn) =>
  fn.body.type === "BlockStatement"
    ? fn.body.body.findLast((statement) => statement.type === "ReturnStatement")
        ?.argument
    : fn.body;
