/** A Framer code file as a plain React file: same markup, same look, no Framer. */
// biome-ignore lint/performance/noNamespaceImport: how Babel's own docs use it, and nothing here is bundled
import * as t from "@babel/types";
import { format } from "prettier";
import {
  literal,
  objectMap,
  parse,
  parseCode,
  print,
  traverse,
  Unsupported,
} from "./ast.mjs";
import { readCodeProps } from "./code-props.mjs";
import { tokenVars } from "./tokens.mjs";

const FRAMER_ONLY = new Set([
  "addPropertyControls",
  "ControlType",
  "motion",
  "RenderTarget",
  "useIsStaticRenderer",
]);
const OWN_NAMES = /--token-|data-framer-(theme|name)|custom-framer/;
const FONTS = /Geist|Literata|Space Mono|DM Mono/;

const baseName = (path) =>
  path.match(/([^/]+?)(?:-[\w]{12})?\.(?:js|tsx)(?:@.*)?$/)?.[1] ?? "";

const isFalse = (node) => t.isBooleanLiteral(node, { value: false });
const isTrue = (node) => t.isBooleanLiteral(node, { value: true });

/** An answer to a question about Framer's editor, not a setting of the file's. */
const editorAnswers = new WeakSet();
const answer = (value) => {
  const node = t.booleanLiteral(value);
  editorAnswers.add(node);
  return node;
};

/** `RenderTarget.current() === RenderTarget.canvas` is never so on a website. */
const dropEditorChecks = (ast) => {
  traverse(ast, {
    BinaryExpression(path) {
      const text = print(path.node);
      if (
        /^RenderTarget\.current\(\) (===|!==) RenderTarget\.\w+$/.test(text)
      ) {
        const isCanvas = /RenderTarget\.(canvas|export|thumbnail)$/.test(text);
        path.replaceWith(answer(text.includes("===") !== isCanvas));
      }
    },
    CallExpression(path) {
      if (t.isIdentifier(path.node.callee, { name: "useIsStaticRenderer" })) {
        path.replaceWith(answer(false));
      }
    },
  });
};

/** Puts constants that are now simply true or false where they're used. */
const inlineFlags = (ast) => {
  traverse(ast, {
    VariableDeclarator(path) {
      const { id, init } = path.node;
      if (!(t.isIdentifier(id) && editorAnswers.has(init))) {
        return;
      }
      const binding = path.scope.getBinding(id.name);
      if (!binding?.constant) {
        return;
      }
      for (const reference of binding.referencePaths) {
        if (
          t.isObjectProperty(reference.parent) &&
          reference.parent.shorthand
        ) {
          reference.parent.shorthand = false;
        }
        reference.replaceWith(answer(init.value));
      }
      path.remove();
    },
  });
};

const foldLogical = (path) => {
  const { left, operator, right } = path.node;
  if (operator === "&&") {
    if (isFalse(left) || isTrue(left)) {
      path.replaceWith(isFalse(left) ? left : right);
    } else if (isTrue(right)) {
      path.replaceWith(left);
    }
  }
  if (operator === "||") {
    if (isFalse(left) || isTrue(left)) {
      path.replaceWith(isTrue(left) ? left : right);
    } else if (isFalse(right)) {
      path.replaceWith(left);
    }
  }
};

const foldConstants = (ast) => {
  traverse(ast, {
    ConditionalExpression: {
      exit(path) {
        const { alternate, consequent, test } = path.node;
        if (isFalse(test) || isTrue(test)) {
          path.replaceWith(isTrue(test) ? consequent : alternate);
        }
      },
    },
    IfStatement: {
      exit(path) {
        const { alternate, consequent, test } = path.node;
        if (!(isFalse(test) || isTrue(test))) {
          return;
        }
        const kept = isTrue(test) ? consequent : alternate;
        if (!kept) {
          path.remove();
        } else if (t.isBlockStatement(kept) && path.inList) {
          path.replaceWithMultiple(kept.body);
        } else {
          path.replaceWith(kept);
        }
      },
    },
    JSXExpressionContainer: {
      exit(path) {
        if (isFalse(path.node.expression) && t.isJSXElement(path.parent)) {
          path.remove();
        }
      },
    },
    LogicalExpression: { exit: foldLogical },
    UnaryExpression: {
      exit(path) {
        const { argument, operator } = path.node;
        if (operator === "!" && t.isBooleanLiteral(argument)) {
          path.replaceWith(t.booleanLiteral(!argument.value));
        }
      },
    },
  });
};

const isPure = (node) =>
  !node ||
  t.isConditionalExpression(node) ||
  /^ControlType\.\w+$/.test(print(node)) ||
  t.isFunction(node) ||
  t.isLiteral(node) ||
  t.isIdentifier(node) ||
  t.isMemberExpression(node) ||
  (t.isTSAsExpression(node) && isPure(node.expression)) ||
  (t.isUnaryExpression(node) && isPure(node.argument)) ||
  (t.isArrayExpression(node) && node.elements.every(isPure)) ||
  (t.isObjectExpression(node) &&
    node.properties.every(
      (property) =>
        t.isObjectMethod(property) ||
        isPure(property.value ?? property.argument)
    ));

/** Removes what nothing uses any more, over and over until all is used. */
const dropUnused = (ast) => {
  const inTypes = new Set();
  t.traverseFast(ast, (node) => {
    if (
      t.isTSTypeReference(node) ||
      t.isTSTypeQuery(node) ||
      t.isTSInterfaceHeritage(node)
    ) {
      for (const [name] of print(node).matchAll(/[A-Za-z_$][\w$]*/g)) {
        inTypes.add(name);
      }
    }
  });
  for (let removed = true; removed; ) {
    removed = false;
    const drop = (path, name) => {
      const binding = path.scope.getBinding(name);
      if (
        binding &&
        !(binding.referenced || inTypes.has(name)) &&
        binding.constantViolations.length === 0
      ) {
        path.remove();
        removed = true;
      }
    };
    traverse(ast, {
      FunctionDeclaration(path) {
        if (!path.parentPath.isExportDeclaration() && path.node.id) {
          const binding = path.parentPath.scope.getBinding(path.node.id.name);
          if (binding && !binding.referenced) {
            path.remove();
            removed = true;
          }
        }
      },
      ImportDeclaration(path) {
        if (path.node.specifiers.length > 0) {
          for (const specifier of path.get("specifiers")) {
            if (specifier.node.local.name !== "React") {
              drop(specifier, specifier.node.local.name);
            }
          }
          if (path.node.specifiers.length === 0) {
            path.remove();
          }
        }
      },
      Program(path) {
        path.scope.crawl();
      },
      VariableDeclarator(path) {
        if (
          t.isIdentifier(path.node.id) &&
          isPure(path.node.init) &&
          !path.parentPath.parentPath.isExportDeclaration()
        ) {
          drop(path, path.node.id.name);
        }
      },
    });
  }
};

const renameType = (ast, from, to) => {
  traverse(ast, {
    TSInterfaceDeclaration(path) {
      if (path.node.id.name === from) {
        path.node.id = t.identifier(to);
      }
    },
    TSTypeAliasDeclaration(path) {
      if (path.node.id.name === from) {
        path.node.id = t.identifier(to);
      }
    },
    TSTypeReference(path) {
      if (t.isIdentifier(path.node.typeName, { name: from })) {
        path.node.typeName = t.identifier(to);
      }
    },
  });
};

/** Renaming splits `export default function X` in two; this joins it again. */
const joinDefaultExport = (program, name) => {
  const { body } = program.node;
  const index = body.findIndex(
    (statement) =>
      t.isExportNamedDeclaration(statement) &&
      statement.specifiers.some(
        ({ exported, local }) =>
          exported.name === "default" && local.name === name
      )
  );
  const own = body.findIndex(
    (statement) =>
      t.isFunctionDeclaration(statement) && statement.id.name === name
  );
  if (index < 0 || own < 0) {
    return;
  }
  const joinedExport = t.exportDefaultDeclaration(body[own]);
  joinedExport.leadingComments = body[own].leadingComments;
  body[own].leadingComments = [];
  body[own] = joinedExport;
  body.splice(index, 1);
  program.scope.crawl();
};

/** `BadgeOptionalFramer` is only named so inside Framer: it is BadgeOptional. */
const plainNames = (ast, controls) => {
  traverse(ast, {
    ExportSpecifier({ node }) {
      if (node.exported.name === `${node.local.name}Framer`) {
        node.exported = t.identifier(node.local.name);
      }
    },
    Program(path) {
      path.scope.crawl();
      for (const name of Object.keys(path.scope.bindings)) {
        const plain = name.match(/^([A-Z]\w*)Framer$/)?.[1];
        if (plain) {
          if (path.scope.hasBinding(plain)) {
            path.scope.rename(plain, `${plain}Base`);
            renameType(ast, `${plain}Props`, `${plain}BaseProps`);
          }
          path.scope.rename(name, plain);
          joinDefaultExport(path, plain);
          if (controls.has(name)) {
            controls.set(plain, controls.get(name));
            controls.delete(name);
          }
        }
      }
    },
  });
};

/** `Card.defaultProps = {…}`: React no longer reads it, so it joins the defaults. */
const takeDefaultProps = (ast) => {
  const found = new Map();
  traverse(ast, {
    AssignmentExpression(path) {
      const name = print(path.node.left).match(/^(\w+)\.defaultProps$/)?.[1];
      if (name && t.isObjectExpression(path.node.right)) {
        found.set(name, path.node.right);
        path.getStatementParent().remove();
      }
    },
  });
  traverse(ast, {
    MemberExpression(path) {
      const [, name, key] =
        print(path.node).match(/^(\w+)\.defaultProps\.(\w+)$/) ?? [];
      const value = found.has(name) && objectMap(found.get(name)).get(key);
      if (value) {
        path.replaceWith(t.cloneNode(value));
      }
    },
  });
  return found;
};

/** Controls added in a counting loop, `controls[`video${i}`] = {…}`, one by one. */
const unrollControls = (ast, objects) => {
  const { body } = ast.program;
  const number = (node) => {
    const value = t.isIdentifier(node)
      ? body
          .flatMap((entry) => (entry.declaration ?? entry).declarations ?? [])
          .find(({ id }) => id.name === node.name)?.init
      : node;
    return literal(value).value;
  };
  for (const loop of body.filter((entry) => t.isForStatement(entry))) {
    const [counter] = loop.init?.declarations ?? [];
    const steps = t.isBlockStatement(loop.body) ? loop.body.body : [loop.body];
    const targets = steps.map(
      ({ expression }) => expression?.left?.object?.name
    );
    if (!(counter && targets.every((name) => objects.has(name)))) {
      continue;
    }
    const last =
      number(loop.test.right) + (loop.test.operator === "<=" ? 1 : 0);
    for (let at = number(counter.init); at < last; at += 1) {
      const fill = (node) => {
        const text = print(node)
          .replaceAll(`\${${counter.id.name}}`, String(at))
          .replace(new RegExp(`\\b${counter.id.name}\\b`, "g"), String(at));
        return parseCode(`(${text})`);
      };
      for (const { expression } of steps) {
        const key = literal(fill(expression.left.property)).value;
        objects
          .get(expression.left.object.name)
          .properties.push(
            t.objectProperty(t.stringLiteral(key), fill(expression.right))
          );
      }
    }
    body.splice(body.indexOf(loop), 1);
  }
};

/** Takes the property controls out, component name to its controls. */
const takeControls = (ast) => {
  const controls = new Map();
  const objects = new Map();
  traverse(ast, {
    VariableDeclarator(path) {
      if (
        t.isObjectExpression(path.node.init) &&
        t.isIdentifier(path.node.id)
      ) {
        objects.set(path.node.id.name, path.node.init);
      }
    },
  });
  unrollControls(ast, objects);
  traverse(ast, {
    CallExpression(path) {
      if (t.isIdentifier(path.node.callee, { name: "addPropertyControls" })) {
        const [component, given] = path.node.arguments;
        const inner = t.isTSAsExpression(given) ? given.expression : given;
        const found = t.isIdentifier(inner) ? objects.get(inner.name) : inner;
        const spread = (found?.properties ?? []).flatMap((property) =>
          t.isSpreadElement(property) && t.isIdentifier(property.argument)
            ? (objects.get(property.argument.name)?.properties ?? [])
            : [property]
        );
        controls.set(print(component), t.objectExpression(spread));
        path.getStatementParent().remove();
      }
    },
  });
  return controls;
};

const rewriteImports = (ast, context) => {
  traverse(ast, {
    ImportDeclaration(path) {
      const { source, specifiers } = path.node;
      const from = source.value;
      if (from === "framer") {
        const unknown = specifiers.find(
          (specifier) => !FRAMER_ONLY.has(specifier.imported?.name)
        );
        if (unknown) {
          throw new Unsupported(`${print(unknown)} from Framer itself`);
        }
        const hasMotion = specifiers.some(
          (specifier) => specifier.imported.name === "motion"
        );
        if (hasMotion) {
          path.replaceWith(
            t.importDeclaration(
              specifiers.filter(
                (specifier) => specifier.imported.name === "motion"
              ),
              t.stringLiteral("framer-motion")
            )
          );
          path.skip();
        } else {
          path.remove();
        }
        return;
      }
      if (
        /^(\.|https:\/\/(framer\.com\/m|framerusercontent\.com\/modules)\/)/.test(
          from
        )
      ) {
        const name = baseName(from);
        const target = context.resolve(name);
        if (!target) {
          throw new Unsupported(`${name}, a marketplace component`);
        }
        context.deps.add(name);
        path.node.source = t.stringLiteral(`./${name}`);
        return;
      }
      const npm = from.match(
        /^https:\/\/cdn\.jsdelivr\.net\/npm\/([\w-]+)@[\d.]+\/dist\/(\w+)\/bundle\.js$/
      );
      if (npm) {
        path.node.source = t.stringLiteral(`${npm[1]}/${npm[2]}`);
      } else if (from.startsWith("http")) {
        throw new Unsupported(`code from ${from}`);
      }
    },
  });
};

const cleanText = (ast, tokens) => {
  const clean = (value) =>
    tokenVars(value.includes("--token-") ? value : `${value}\u0000`, tokens)
      .replace("\u0000", "")
      .replaceAll("data-framer-theme", "data-theme")
      .replaceAll("data-framer-name", "data-layer")
      .replaceAll("custom-framer-theme", "theme");
  const literalNode = (node) => {
    if (OWN_NAMES.test(node.value)) {
      node.value = clean(node.value);
      node.extra = undefined;
    }
  };
  traverse(ast, {
    JSXAttribute(path) {
      if (path.node.name.name === "data-framer-theme") {
        path.node.name.name = "data-theme";
      }
    },
    ObjectProperty(path) {
      if (t.isStringLiteral(path.node.key)) {
        literalNode(path.node.key);
      }
    },
    StringLiteral: (path) => literalNode(path.node),
    TemplateElement(path) {
      const { value } = path.node;
      if (OWN_NAMES.test(value.raw)) {
        value.raw = clean(value.raw);
        value.cooked = value.raw;
      }
    },
  });
};

/** Notes to Framer, and notes about Framer, mean nothing outside it. */
const FOR_FRAMER =
  /framer(?!-motion)|do not edit:|property control|\bcanvas\b(?=.*(editor|project))/i;

/** Drops comments about Framer, whole: `//` lines in a row are one comment. */
const cleanComments = (ast) => {
  // The same comment hangs on the nodes on both sides of it, and prints once
  // only while both hold the same object.
  const kept = new Map();
  const tidy = (comment) => {
    const text = comment.value
      .split("\n")
      .filter((line) => !/@framer\w+|@ts-nocheck/.test(line))
      .join("\n");
    return FOR_FRAMER.test(text) || !/\w/.test(text)
      ? null
      : { ...comment, value: text.replace(/(\n\s*\*\s*)+\n(\s*)$/, "\n$2") };
  };
  const runs = [];
  for (const comment of ast.comments) {
    const last = runs.at(-1)?.at(-1);
    const follows =
      last?.type === "CommentLine" &&
      comment.type === "CommentLine" &&
      comment.loc.start.line === last.loc.end.line + 1;
    if (follows) {
      runs.at(-1).push(comment);
    } else {
      runs.push([comment]);
    }
  }
  for (const run of runs) {
    const tidied = run.map(tidy);
    const isGone = run.some(
      ({ value }) => FOR_FRAMER.test(value) && !/@framer/.test(value)
    );
    for (const [index, comment] of run.entries()) {
      kept.set(comment.start, isGone ? null : tidied[index]);
    }
  }
  t.traverseFast(ast, (node) => {
    for (const key of [
      "leadingComments",
      "innerComments",
      "trailingComments",
    ]) {
      if (node[key]) {
        node[key] = node[key]
          .map((comment) =>
            kept.has(comment.start) ? kept.get(comment.start) : comment
          )
          .filter(Boolean);
      }
    }
  });
};

const componentsOf = (ast) => {
  const found = [];
  traverse(ast, {
    ExportDefaultDeclaration(path) {
      const { declaration } = path.node;
      found.push({
        isDefault: true,
        name: declaration.id?.name ?? print(declaration),
      });
    },
    ExportNamedDeclaration(path) {
      const { declaration } = path.node;
      if (path.node.exportKind === "type") {
        return;
      }
      for (const name of [
        declaration?.id?.name,
        ...(declaration?.declarations ?? []).map(({ id }) => id.name),
        ...path.node.specifiers.map((specifier) => specifier.exported.name),
      ].filter(Boolean)) {
        found.push({ isDefault: false, name });
      }
    },
  });
  return found;
};

const functionPath = (ast, name) => {
  let found = null;
  traverse(ast, {
    FunctionDeclaration(path) {
      if (path.node.id?.name === name) {
        found = path;
      }
    },
    VariableDeclarator(path) {
      if (path.node.id.name === name && t.isFunction(path.node.init)) {
        found = path.get("init");
      }
    },
  });
  return found;
};

/** True when the defaults use a constant that comes after the component. */
const needsLater = (ast, statement, defaults) => {
  const { body } = ast.program;
  const words = new Set(print(defaults).match(/[A-Za-z_$][\w$]*/g));
  return body
    .slice(body.indexOf(statement) + 1)
    .flatMap((entry) => entry.declarations ?? [])
    .some(({ id }) => words.has(id.name));
};

/** Gives one component a typed props object that starts from its defaults. */
const typeComponent = (ast, name, controls, more) => {
  const path = functionPath(ast, name);
  if (!path) {
    throw new Unsupported(`${name}, which isn't a plain function`);
  }
  const { defaults, fields, names } = readCodeProps(controls, more);
  const [param] = path.node.params;
  const own = param?.typeAnnotation?.typeAnnotation;
  const ownName = own && t.isTSTypeReference(own) ? print(own.typeName) : "";
  const typeName = `${name}Props`;
  const standard = ["className", "style"].filter(
    (field) => !names.includes(field)
  );
  const standardFields = standard
    .map((field) =>
      field === "style" ? "style?: React.CSSProperties;" : `${field}?: string;`
    )
    .join(" ");
  const constant = `${name[0].toLowerCase()}${name.slice(1)}Defaults`;
  const code = [
    ownName === typeName
      ? ""
      : `export interface ${typeName} { ${fields} ${standardFields} }`,
    defaults === "{}"
      ? ""
      : `const ${constant}: ${ownName === typeName ? `Partial<${typeName}>` : typeName} = ${defaults};`,
  ].filter(Boolean);
  const made = parse(code.join("\n")).program.body;
  const statement = path.getStatementParent();
  if (defaults !== "{}" && needsLater(ast, statement.node, made.at(-1))) {
    ast.program.body.push(made.pop());
  }
  const lead = statement.node.leadingComments;
  statement.node.leadingComments = [];
  statement.insertBefore(made);
  statement.node.leadingComments = lead;
  const given = t.identifier("given");
  given.typeAnnotation = t.tsTypeAnnotation(
    t.tsTypeReference(
      t.identifier(ownName === typeName ? "Partial" : typeName),
      ownName === typeName
        ? t.tsTypeParameterInstantiation([
            t.tsTypeReference(t.identifier(typeName)),
          ])
        : undefined
    )
  );
  const merged =
    defaults === "{}"
      ? t.identifier("given")
      : t.objectExpression([
          t.spreadElement(t.identifier(constant)),
          t.spreadElement(t.identifier("given")),
        ]);
  const target = t.cloneNode(param ?? t.identifier("props"));
  target.typeAnnotation = null;
  const cast = ownName
    ? t.tsAsExpression(merged, t.cloneNode(own))
    : t.tsAsExpression(merged, t.tsAnyKeyword());
  path.node.params = [given, ...path.node.params.slice(1)];
  const line = t.variableDeclaration("const", [
    t.variableDeclarator(target, cast),
  ]);
  if (t.isBlockStatement(path.node.body)) {
    path.node.body.body.unshift(line);
  } else {
    path.node.body = t.blockStatement([
      line,
      t.returnStatement(path.node.body),
    ]);
  }
  return names;
};

/** Border props whose default shows a line, by a quick look at a code file. */
export const borderProps = (source) =>
  [
    ...source.matchAll(
      /^ {4}(\w+): \{\s*type: ControlType\.Border\b[^\n]*defaultValue/gm
    ),
  ].map(([, name]) => name);

/**
 * One code file using another passes only what it writes, and Framer adds no
 * defaults there. A border it didn't ask for is switched off, so none appears.
 */
const keepNestedBorders = (ast, bordersOf) => {
  const imported = new Map();
  traverse(ast, {
    ImportDefaultSpecifier({ node, parent }) {
      const borders = bordersOf(parent.source.value.replace("./", ""));
      if (parent.source.value.startsWith(".") && borders.length > 0) {
        imported.set(node.local.name, borders);
      }
    },
    JSXOpeningElement({ node }) {
      const given = node.attributes.map((attribute) => attribute.name?.name);
      const spreads = node.attributes.some(
        ({ type }) => type === "JSXSpreadAttribute"
      );
      for (const name of spreads ? [] : (imported.get(node.name.name) ?? [])) {
        if (!given.includes(name)) {
          node.attributes.push(
            t.jsxAttribute(
              t.jsxIdentifier(name),
              t.jsxExpressionContainer(t.identifier("undefined"))
            )
          );
        }
      }
    },
  });
};

/**
 * `resolve(name)` answers whether the project has that code file. The result
 * lists the other files it needs, and each component's prop names.
 */
export const convertCode = async ({
  bordersOf = () => [],
  file,
  resolve,
  source,
  tokens,
}) => {
  const ast = parse(source);
  const context = { deps: new Set(), resolve };
  const nocheck = /^\/\/ @ts-nocheck/m.test(source);
  const defaultProps = takeDefaultProps(ast);
  const controls = takeControls(ast);
  dropEditorChecks(ast);
  inlineFlags(ast);
  foldConstants(ast);
  rewriteImports(ast, context);
  keepNestedBorders(ast, bordersOf);
  cleanText(ast, tokens);
  cleanComments(ast);
  plainNames(ast, controls);
  const props = new Map();
  for (const [name, given] of controls) {
    props.set(name, {
      controls: given,
      names: typeComponent(ast, name, given, defaultProps.get(name)),
    });
  }
  // The defaults came out of the property controls, so they are cleaned here.
  cleanText(ast, tokens);
  dropUnused(ast);
  // Framer's own text variables: the plain property always sits next to them.
  let code = print(ast, true)
    .replace(/--framer-[\w-]+: \$\{\w+\}(?: !important)?;\s*/g, "")
    .replace(/\w+\(\w+\.getPropertyValue\("--framer-[\w-]+"\)\) \|\|\s*/g, "")
    .replaceAll("data-framer-theme", "data-theme")
    .replace(/\[data-framer-component-type='RichTextContainer'\], /g, "");
  if (/var\(--viaskai-/.test(code) || FONTS.test(code)) {
    code = code.replace(
      /((?:^import [\s\S]*?;\n)+)/m,
      '$1import "./tokens.css";\n'
    );
  }
  if (!/^import \* as React|^import React/m.test(code)) {
    code = `import * as React from "react";\n${code}`;
  }
  return {
    code: await format(`${nocheck ? "// @ts-nocheck\n" : ""}${code}`, {
      parser: "typescript",
    }),
    deps: [...context.deps],
    exports: componentsOf(ast),
    file,
    nocheck,
    props,
    readsLayers: /data-layer/.test(code),
  };
};
