/**
 * A brand kit's components as Framer code components.
 *
 *   pnpm exec tsx scripts/framerKitExport.ts <kit.json> <out.json> [extra.tsx…]
 *
 * `kit.json` is a kit as the site reads it ({ name, doc }). Each of its
 * component styles is written by componentSource (the code the brand kit's
 * "Copy code" gives), then made a Framer code component: its CSS is carried
 * in the file (a Framer code file cannot import a stylesheet), it has a
 * default export, and each of its props has a property control. The output
 * is a list of { path, code } a Framer plugin writes as code files. Files
 * named after it (a Sky, a particle field) are added as they are.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import {
  type ComponentSource,
  componentSource,
} from "../config/componentSource.js";
import { withIconDrawings } from "../config/componentSourceParts.js";
import { createConceptElement } from "../config/conceptDefaults.js";
import type { ConceptIconSvg } from "../config/conceptIcon.js";
import {
  applyConceptStyle,
  type ConceptStyle,
} from "../config/conceptStyle.js";

interface KitFile {
  doc: {
    componentStyles?: ConceptStyle[];
    typefaces?: { name: string; ref?: string; weights?: number[] }[];
  };
  name: string;
}

interface FramerFile {
  code: string;
  path: string;
}

const [, , kitPath, outPath, ...extras] = process.argv;
if (!(kitPath && outPath)) {
  throw new Error(
    "Usage: framerKitExport.ts <kit.json> <out.json> [extra.tsx…]"
  );
}

const kit = JSON.parse(readFileSync(kitPath, "utf8")) as KitFile;
const FOLDER = "Pretext";

/** Kinds sized by what they hold; the rest take the width they are given. */
const HUGS = new Set([
  "avatar",
  "badge",
  "button",
  "buttonGroup",
  "checkbox",
  "icon",
  "label",
  "link",
  "tag",
  "tooltip",
]);

const SIGNATURE = /export function (\w+)\(\{([\s\S]*?)\}: \w+Props\)/;
const PROPS = /interface \w+Props \{([\s\S]*?)\n\}/;
const PROP_LINE = /^(\w+)\??: (.+);$/;
const CSS_IMPORT = /^import "\.\/\w+\.css";\n/m;
const TYPE_REACT = /^import type \* as React from "react";\n/m;
const GOOGLE = /^g:(.+)$/;
const SPACES = / /g;
const CAMEL = /([a-z])([A-Z])/g;
const FIRST = /^./;

/** The kit's Google faces, loaded with the component: Framer has no kit. */
const fontImport = (): string => {
  const families = (kit.doc.typefaces ?? []).flatMap((face) => {
    const family = GOOGLE.exec(face.ref ?? "")?.[1];
    if (!family) {
      return [];
    }
    const weights = [...(face.weights ?? [400])].sort((a, b) => a - b);
    return [`family=${family.replace(SPACES, "+")}:wght@${weights.join(";")}`];
  });
  return families.length
    ? `@import url("https://fonts.googleapis.com/css2?${families.join("&")}&display=swap");\n`
    : "";
};

/** The parts of `{ a, b = "x", c = ["y"] }`, split at its own commas. */
const splitTop = (text: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let at = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i - 1] !== "\\") {
        quote = "";
      }
    } else if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if ("([{".includes(ch)) {
      depth += 1;
    } else if (")]}".includes(ch)) {
      depth -= 1;
    } else if (ch === "," && depth === 0) {
      parts.push(text.slice(at, i));
      at = i + 1;
    }
  }
  parts.push(text.slice(at));
  return parts.map((p) => p.trim()).filter(Boolean);
};

/** A prop's default, when it is a plain value (words, a number, a list). */
const defaultsOf = (signature: string): Map<string, unknown> => {
  const out = new Map<string, unknown>();
  for (const part of splitTop(signature)) {
    const eq = part.indexOf("=");
    if (eq < 0) {
      continue;
    }
    try {
      out.set(part.slice(0, eq).trim(), JSON.parse(part.slice(eq + 1).trim()));
    } catch {
      // Not a plain value (JSX, say): the control starts empty.
    }
  }
  return out;
};

const titleOf = (prop: string): string =>
  prop.replace(CAMEL, "$1 $2").replace(FIRST, (c) => c.toUpperCase());

const literal = (value: unknown): string => JSON.stringify(value);

/** One prop's property control, or null for a prop Framer has no use for. */
const controlOf = (
  prop: string,
  type: string,
  fallback: unknown
): string | null => {
  const withDefault = (kind: string, extra = "") =>
    `{ type: ControlType.${kind}, title: ${literal(prop === "children" ? "Text" : titleOf(prop))}${
      fallback === undefined ? "" : `, defaultValue: ${literal(fallback)}`
    }${extra}, description: ${literal(descriptionOf(prop))} }`;
  if (type.includes("=>")) {
    return `{ type: ControlType.EventHandler, description: ${literal(descriptionOf(prop))} }`;
  }
  if (type === "React.ReactNode" || type === "ReactNode") {
    // Words typed in the panel; a layer cannot be passed where words go.
    return typeof fallback === "string" || fallback === undefined
      ? withDefault("String", ", displayTextArea: true")
      : null;
  }
  if (type === "string" || type === "string | null") {
    return withDefault("String");
  }
  if (type === "boolean") {
    return withDefault("Boolean");
  }
  if (type === "number") {
    return withDefault("Number");
  }
  if (type === "string[]") {
    return `{ type: ControlType.Array, title: ${literal(titleOf(prop))}, control: { type: ControlType.String, description: "One of them." }${
      Array.isArray(fallback) ? `, defaultValue: ${literal(fallback)}` : ""
    }, description: ${literal(descriptionOf(prop))} }`;
  }
  return null;
};

const DESCRIPTIONS: Record<string, string> = {
  accept: "The file types it takes, as an input's accept: image/*, .pdf.",
  children: "The words it shows.",
  multiple: "More than one file may be chosen.",
  onChange: "Runs when its value changes.",
  onClick: "Runs when it is clicked.",
  onFilesSelected: "Runs with the files chosen.",
  onValueChange: "Runs with the value picked.",
  options: "What it offers to pick from.",
  placeholder: "The words shown while it is empty.",
  tabs: "Its tabs, in order.",
  title: "Its title.",
  value: "What it shows as picked.",
};

function descriptionOf(prop: string): string {
  return DESCRIPTIONS[prop] ?? `Its ${titleOf(prop).toLowerCase()}.`;
}

/** The component's source as a Framer code component. */
const framerCode = (
  source: ComponentSource,
  kind: string,
  styleName: string
): string => {
  const interfaceBody = PROPS.exec(source.tsx)?.[1] ?? "";
  const defaults = defaultsOf(SIGNATURE.exec(source.tsx)?.[2] ?? "");
  const controls: string[] = [];
  for (const line of interfaceBody.split("\n")) {
    const found = PROP_LINE.exec(line.trim());
    if (!found || found[1] === "className") {
      continue;
    }
    const control = controlOf(found[1], found[2], defaults.get(found[1]));
    if (control) {
      controls.push(`    ${found[1]}: ${control},`);
    }
  }
  const body = source.tsx
    .replace(CSS_IMPORT, "")
    .replace(TYPE_REACT, "")
    .trimEnd();
  const css = `${fontImport()}${source.css}`
    .replaceAll("\\", "\\\\")
    .replaceAll("`", "\\`")
    .replaceAll("${", "\\${");
  const hug = HUGS.has(kind);
  return `// Made from the ${kit.name} brand kit (${kind}: ${styleName}). Do not edit:
// change the kit and sync again.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

const KIT_CSS = \`${css}\`

${body}

/**
 * ${styleName} ${kind}, from the ${kit.name} brand kit.
 *
 * @framerSupportedLayoutWidth ${hug ? "auto" : "any-prefer-fixed"}
 * @framerSupportedLayoutHeight auto
 */
export default function ${source.name}Framer(props) {
    return (
        <>
            <style>{KIT_CSS}</style>
            <${source.name} {...props} />
        </>
    )
}

addPropertyControls(${source.name}Framer, {
${controls.join("\n")}
})
`;
};

/** Hugeicons by name, when the set can be read here; else icons by name stay out. */
const iconLookup = async () => {
  try {
    const { ICON_COMPONENTS } = await import("../src/cms/iconMap.js");
    return (name: string) =>
      (ICON_COMPONENTS as Record<string, unknown>)[name] as
        | ConceptIconSvg
        | undefined;
  } catch {
    return () => undefined;
  }
};

const lookup = await iconLookup();
const files: FramerFile[] = [];
const failed: string[] = [];
for (const style of kit.doc.componentStyles ?? []) {
  try {
    const element = withIconDrawings(
      applyConceptStyle(
        {
          ...createConceptElement(style.kind, kit.doc as never),
          styleId: style.id,
        },
        [style]
      ),
      lookup
    );
    const source = componentSource(element, style.name);
    files.push({
      code: framerCode(source, style.kind, style.name),
      path: `${FOLDER}/${source.name}.tsx`,
    });
  } catch (error) {
    failed.push(`${style.kind} ${style.name}: ${String(error).slice(0, 120)}`);
  }
}

// Whole components written by hand: named after the folder they sit in.
for (const extra of extras) {
  const name =
    basename(extra) === "index.tsx"
      ? basename(dirname(extra))
      : basename(extra, ".tsx");
  files.push({
    code: readFileSync(extra, "utf8"),
    path: `${FOLDER}/${name}.tsx`,
  });
}

writeFileSync(
  outPath,
  `${JSON.stringify({ files, folder: FOLDER, kit: kit.name }, null, 1)}\n`
);
process.stdout.write(
  `${files.length} files written to ${outPath}${failed.length ? `; ${failed.length} failed:\n${failed.join("\n")}` : ""}\n`
);
