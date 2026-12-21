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
import { INLINE_RUNTIME, inlineStyles } from "./framerKitInline.js";
import { lookOf } from "./framerKitLook.js";
import { withoutBaseUi } from "./framerKitNative.js";
import { tableData } from "./framerKitTable.js";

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

/**
 * The size a component has when it is first put on Framer's canvas, by kind:
 * width, then height. Framer reads it from the comment above the component.
 * With none, every component starts as the same small box, whatever it is.
 */
const INTRINSIC: Record<string, [number, number]> = {
  accordion: [420, 48],
  alert: [420, 56],
  avatar: [36, 36],
  badge: [64, 20],
  button: [120, 36],
  buttonGroup: [240, 36],
  card: [320, 160],
  checkbox: [180, 20],
  dialog: [420, 220],
  divider: [320, 1],
  group: [320, 44],
  icon: [24, 24],
  input: [280, 36],
  label: [80, 16],
  link: [80, 20],
  menu: [200, 40],
  navbar: [960, 56],
  panel: [320, 240],
  progress: [240, 8],
  select: [240, 36],
  skeleton: [240, 16],
  table: [640, 160],
  tabs: [360, 40],
  tag: [80, 20],
  text: [320, 40],
  textarea: [320, 96],
  toast: [320, 48],
  tooltip: [120, 28],
  upload: [360, 140],
};
const INTRINSIC_OTHER: [number, number] = [320, 48];

const SIGNATURE = /export function (\w+)\(\{([\s\S]*?)\}: \w+Props\)/;
const PROPS = /interface \w+Props \{([\s\S]*?)\n\}/;
const PROPS_TYPE = /type \w+Props = \{([^\n]*)\};/;
const PROP_LINE = /^(\w+)\??: (.+?);?$/;
const CSS_IMPORT = /^import "\.\/\w+\.css";\n/m;
const TYPE_REACT = /^import type \* as React from "react";\n/m;
const GOOGLE = /^g:(.+)$/;
const SPACES = / /g;
const CAMEL = /([a-z])([A-Z])/g;
const FIRST = /^./;

/**
 * The address of the kit's Google faces: Framer has no kit.
 *
 * Each component adds one link for it to the page, and only when no other
 * component has. Before, every instance had its own @import: a page with
 * two hundred kit components loaded the same stylesheet two hundred times,
 * and Framer's canvas, which draws every page at once, slowed to a stop.
 */
const fontAddress = (): string => {
  const families = (kit.doc.typefaces ?? []).flatMap((face) => {
    const family = GOOGLE.exec(face.ref ?? "")?.[1];
    if (!family) {
      return [];
    }
    const weights = [...(face.weights ?? [400])].sort((a, b) => a - b);
    return [`family=${family.replace(SPACES, "+")}:wght@${weights.join(";")}`];
  });
  return families.length
    ? `https://fonts.googleapis.com/css2?${families.join("&")}&display=swap`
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

const UNION = /^"[^"]*"(?: \| "[^"]*")+$/;

/** One prop's property control, or null for a prop Framer has no use for. */
const controlOf = (
  prop: string,
  type: string,
  fallback: unknown
): string | null => {
  const title = literal(prop === "children" ? "Text" : titleOf(prop));
  const about = `description: ${literal(descriptionOf(prop))}`;
  const start =
    fallback === undefined ? "" : `, defaultValue: ${literal(fallback)}`;
  const plain = (kind: string, extra = "") =>
    `{ type: ControlType.${kind}, title: ${title}${start}${extra}, ${about} }`;
  if (type.includes("=>")) {
    return `{ type: ControlType.EventHandler, ${about} }`;
  }
  if (prop === "src" && type.startsWith("string")) {
    // An image control, so a CMS image field can fill it; it gives the address.
    return `{ type: ControlType.Image, title: ${title}, ${about} }`;
  }
  if (NODE_TYPES.has(type)) {
    // Words typed in the panel; a layer cannot be passed where words go.
    return typeof fallback === "string" || fallback === undefined
      ? plain("String", ", displayTextArea: true")
      : null;
  }
  if (UNION.test(type)) {
    const options = type.split(" | ").map((o) => JSON.parse(o) as string);
    return `{ type: ControlType.Enum, title: ${title}, options: ${literal(options)}, optionTitles: ${literal(options.map(titleOf))}${start}, ${about} }`;
  }
  if (type === "string[]") {
    return `{ type: ControlType.Array, title: ${title}, control: { type: ControlType.String }${
      Array.isArray(fallback) ? start : ""
    }, ${about} }`;
  }
  const kinds: Record<string, string> = {
    boolean: "Boolean",
    number: "Number",
    string: "String",
    "string | null": "String",
  };
  return kinds[type] ? plain(kinds[type]) : null;
};

const DESCRIPTIONS: Record<string, string> = {
  accept: "The file types it takes, as an input's accept: image/*, .pdf.",
  alt: "What a screen reader says for it.",
  children: "The words it shows.",
  defaultOpen: "Open when the page loads.",
  initials: "The letters shown when there is no picture.",
  multiple: "More than one file may be chosen.",
  onChange: "Runs when its value changes.",
  onClick: "Runs when it is clicked.",
  onFilesSelected: "Runs with the files chosen.",
  onOpenChange: "Runs when it opens or closes.",
  onValueChange: "Runs with the value picked.",
  options: "What it offers to pick from.",
  placeholder: "The words shown while it is empty.",
  src: "The picture's address.",
  tabs: "Its tabs, in order.",
  title: "Its title.",
  toggleSide: "The side its hide control sits on.",
  value: "What it shows as picked.",
};

function descriptionOf(prop: string): string {
  return DESCRIPTIONS[prop] ?? `Its ${titleOf(prop).toLowerCase()}.`;
}

/** The ending of a list prop's box of lines: `tabs` has `tabsLines`. */
const LINES = "Lines";

/** A list prop's box of lines: one item a line, for a CMS field to fill. */
const linesControl = (prop: string): string =>
  `{ type: ControlType.String, title: ${literal(`${titleOf(prop)} (Lines)`)}, defaultValue: "", displayTextArea: true, description: "One per line, for a CMS field. When it has words, they are used instead of the list." }`;

/** The list props that have a control: each gets a box of lines beside it. */
const listsOf = (tsx: string, controls: string[]): string[] =>
  propsOf(tsx)
    .filter(
      ([prop, type]) =>
        type === "string[]" &&
        controls.some((line) => line.startsWith(`    ${prop}: `))
    )
    .map(([prop]) => prop);

/** The wrapper's lines that put a filled box of lines in place of its list. */
const listLines = (lists: string[]): string =>
  lists.length
    ? `    // A CMS field fills the box of lines; when it has words, they win.\n${lists
        .map(
          (prop) =>
            `    if (typeof props.${prop}${LINES} === "string" && props.${prop}${LINES}.trim()) inner.${prop} = props.${prop}${LINES}.split("\\n").map((line: string) => line.trim()).filter(Boolean)`
        )
        .join("\n")}\n`
    : "";

/** The control that carries a component's words: `children` is Framer's. */
const TEXT_PROP = "text";

/** Props that take layers in code and words in Framer's panel. */
const NODE_TYPES = new Set(["React.ReactNode", "ReactNode"]);

/** Props the panel does not offer: Framer's own, or held by the component. */
const NO_CONTROL = new Set(["className", "open"]);

/** The component's props as `name: type` pairs, from either way it types them. */
const propsOf = (tsx: string): [string, string][] => {
  const body = PROPS.exec(tsx)?.[1] ?? PROPS_TYPE.exec(tsx)?.[1] ?? "";
  return splitTop(body.replaceAll("\n", " ").replaceAll(";", ","))
    .map((line) => PROP_LINE.exec(`${line.trim()};`))
    .filter((found): found is RegExpExecArray => found !== null)
    .map((found) => [found[1], found[2]]);
};

/**
 * A table's sample rows are fixed markup; in Framer they come from the panel.
 * Any other kind passes through as it is.
 */
const withTableData = (
  kind: string,
  name: string,
  body: string,
  warnings: string[]
): { body: string; controls: string[]; warnings: string[] } => {
  if (kind !== "table") {
    return { body, controls: [], warnings };
  }
  const table = tableData(body);
  return table
    ? { body: table.code, controls: table.controls, warnings }
    : {
        body,
        controls: [],
        warnings: [
          ...warnings,
          `${name}: its rows could not be read, so it has no row controls`,
        ],
      };
};

/** The component's source as a Framer code component. */
const framerCode = (
  source: ComponentSource,
  kind: string,
  styleName: string
): { code: string; warnings: string[] } => {
  const native = withoutBaseUi(source.tsx, source.className);
  const inlined = inlineStyles(native, source.css, source.name, {
    rootAs: kind === "button",
  });
  const defaults = defaultsOf(SIGNATURE.exec(native)?.[2] ?? "");
  const controls: string[] = [];
  let hasText = false;
  const look = lookOf(kind, inlined.rootStyle, inlined.rootHover);
  /** Props typed as words in the panel where the kit's own start is drawn. */
  const drawn: string[] = [];
  if (propsOf(native).some(([prop]) => prop === TEXT_PROP)) {
    throw new Error(`${source.name} has a prop named ${TEXT_PROP} already`);
  }
  for (const [prop, type] of propsOf(native)) {
    const control =
      NO_CONTROL.has(prop) || look.props.includes(prop)
        ? null
        : controlOf(prop, type, defaults.get(prop));
    if (control && NODE_TYPES.has(type) && prop !== "children") {
      drawn.push(prop);
    }
    if (control) {
      // Framer keeps `children` for the layers put inside a component, and
      // gives a code component its own value there. A control of that name
      // never reaches the component, so the words go by `text`.
      controls.push(
        `    ${prop === "children" ? TEXT_PROP : prop}: ${control},`
      );
      hasText ||= prop === "children";
    }
  }
  // Each list's box of lines, a CMS field can fill.
  const lists = listsOf(native, controls);
  controls.push(
    ...lists.map((prop) => `    ${prop}${LINES}: ${linesControl(prop)},`)
  );
  const plain = inlined.tsx
    .replace(CSS_IMPORT, "")
    .replace(TYPE_REACT, "")
    // One component for Framer's Insert panel: the wrapper, which has the controls.
    .replace(`export function ${source.name}(`, `function ${source.name}(`)
    .trimEnd();
  const tabled = withTableData(kind, source.name, plain, inlined.warnings);
  const { body, warnings } = tabled;
  controls.push(...tabled.controls);
  const fonts = fontAddress();
  const css = inlined.leftover
    .replaceAll("\\", "\\\\")
    .replaceAll("`", "\\`")
    .replaceAll("${", "\\${");
  const hug = HUGS.has(kind);
  const [width, height] = INTRINSIC[kind] ?? INTRINSIC_OTHER;
  const code = `// Made from the ${kit.name} brand kit (${kind}: ${styleName}). Do not edit:
// change the kit and sync again.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"

// The few rules a style attribute cannot say.
const KIT_CSS = \`${css}\`

// The kit's fonts: one link for the page, however many kit components it has.
const KIT_FONTS = ${JSON.stringify(fonts)}
if (KIT_FONTS && typeof document !== "undefined" && !document.querySelector('link[data-kit-fonts="' + KIT_FONTS + '"]')) {
    const link = document.createElement("link")
    link.rel = "stylesheet"
    link.href = KIT_FONTS
    link.setAttribute("data-kit-fonts", KIT_FONTS)
    document.head.appendChild(link)
}

${body}

${inlined.styles}

${INLINE_RUNTIME}

/**
 * ${styleName} ${kind}, from the ${kit.name} brand kit.
 *
 * @framerIntrinsicWidth ${width}
 * @framerIntrinsicHeight ${height}
 * @framerSupportedLayoutWidth ${hug ? "auto" : "any-prefer-fixed"}
 * @framerSupportedLayoutHeight auto
 */
export default function ${source.name}Framer(props: any) {
    const style: any = { ...props.style }
    const hover: any = {}
    const attrs: any = {}
    let as: any
    // Props the wrapper gives the component itself: an icon made here.
    const inner: any = {}
${hasText ? `    // The words, from the Text control: Framer holds \`children\` for itself.\n    inner.children = props.${TEXT_PROP} === undefined ? undefined : props.${TEXT_PROP}\n` : ""}${drawn.length ? `    // Framer gives an empty control "", not nothing: the kit's own start\n    // would be gone, and an accordion would open onto nothing.\n${drawn.map((prop) => `    if (props.${prop} === "") inner.${prop} = undefined`).join("\n")}\n` : ""}${listLines(lists)}${look.lines.map((line) => `    ${line}`).join("\n")}
    return (
        <KitOverride.Provider value={{ as, attrs, hover, style }}>
            {KIT_CSS.trim() ? <style>{KIT_CSS}</style> : null}
            <${source.name} {...props} {...inner} />
        </KitOverride.Provider>
    )
}

addPropertyControls(${source.name}Framer, {
${[...controls, ...look.controls].join("\n")}
})
`;
  return { code, warnings };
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
const notes: string[] = [];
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
    const made = framerCode(source, style.kind, style.name);
    files.push({ code: made.code, path: `${FOLDER}/${source.name}.tsx` });
    for (const warning of made.warnings) {
      notes.push(`${source.name}: ${warning}`);
    }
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
  `${files.length} files written to ${outPath}${failed.length ? `; ${failed.length} failed:\n${failed.join("\n")}` : ""}${notes.length ? `\nNotes:\n${notes.join("\n")}` : ""}\n`
);
