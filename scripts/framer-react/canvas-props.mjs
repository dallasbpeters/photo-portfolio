/** Works out each prop's plain type and default from Framer's controls. */
import { literal, objectMap, print } from "./ast.mjs";
import { four } from "./css.mjs";
import { camel } from "./names.mjs";

const PLAIN = {
  Boolean: "boolean",
  BorderRadius: "string",
  BoxShadow: "string",
  Color: "string",
  Cursor: "string",
  Date: "string",
  File: "string",
  Font: "React.CSSProperties",
  Link: "string",
  Number: "number",
  Padding: "string",
  String: "string",
};

/** Attributes every HTML element already has, that a prop here replaces. */
const TAKEN = new Set([
  "color",
  "content",
  "dir",
  "hidden",
  "id",
  "lang",
  "prefix",
  "property",
  "resource",
  "role",
  "slot",
  "title",
  "translate",
]);

export const clashing = (names) => names.filter((name) => TAKEN.has(name));

const controlType = (control) =>
  print(
    objectMap(control).get("type") ?? { name: "", type: "Identifier" }
  ).replace(/^ControlType\./, "");

const SIDES = ["Top", "Right", "Bottom", "Left"];

/** Framer's border value as the three CSS properties it stands for. */
export const plainBorder = (value) => ({
  borderColor: value.borderColor,
  borderStyle: value.borderStyle,
  borderWidth: four(
    SIDES.map((side) => {
      const width = value[`border${side}Width`] ?? value.borderWidth ?? 0;
      return width === 0 ? "0" : `${width}px`;
    })
  ),
});

export const plainImage = (value) =>
  value?.src ? { alt: value.alt ?? "", src: value.src } : undefined;

const isId = (text) => /^[\w-]{9}$/.test(text) && /[A-Z\d_-]/.test(text);

/** Options that are Framer ids, by the title they have in its panel. */
export const enumTitles = (prop, model) => {
  if (prop.enumMap) {
    const map = literal(model.constants.get(prop.enumMap)).value ?? {};
    return new Map(
      Object.entries(map)
        .filter(([, option]) => isId(String(option)))
        .map(([title, option]) => [option, title])
    );
  }
  if (!prop.control) {
    return new Map();
  }
  const parts = objectMap(prop.control);
  const options = literal(parts.get("options")).value ?? [];
  const titles = literal(parts.get("optionTitles")).value ?? [];
  return new Map(
    options
      .map((option, index) => [option, titles[index]])
      .filter(([option, title]) => title && isId(option))
  );
};

const enumType = (prop, model) => {
  const titles = enumTitles(prop, model);
  const map = prop.enumMap && literal(model.constants.get(prop.enumMap)).value;
  const options = map
    ? Object.values(map)
    : (literal(objectMap(prop.control).get("options")).value ?? []);
  return options.length > 0
    ? options
        .map((option) => JSON.stringify(titles.get(option) ?? option))
        .join(" | ")
    : "string";
};

const kindName = (control) => {
  const kind = controlType(control).replace(/["']/g, "");
  return kind[0]?.toUpperCase() + kind.slice(1);
};

/** The fields of a list prop's items, Framer id to readable name. */
export const arrayFields = (control) => {
  const inner = objectMap(control).get("control");
  const fields = objectMap(objectMap(inner).get("controls"));
  return new Map(
    [...fields].map(([id, field]) => [
      id,
      isId(id) ? camel(literal(objectMap(field).get("title")).value ?? id) : id,
    ])
  );
};

const arrayType = (control) => {
  const inner = objectMap(control).get("control");
  const kind = kindName(inner);
  if (kind !== "Object") {
    return kind === "ResponsiveImage"
      ? "ImageSource[]"
      : `${PLAIN[kind] ?? "string"}[]`;
  }
  const names = arrayFields(control);
  const fields = [...objectMap(objectMap(inner).get("controls"))].map(
    ([id, field]) => {
      const type = kindName(field);
      return `${names.get(id)}?: ${type === "ResponsiveImage" ? "ImageSource" : (PLAIN[type] ?? "string")};`;
    }
  );
  return `{ id?: string; ${fields.join(" ")} }[]`;
};

/** `{ kind, type }` for one Framer control. */
export const propType = (prop, model) => {
  const control = prop.control ? controlType(prop.control) : "String";
  const kind = prop.enumMap ? "Enum" : control;
  switch (kind) {
    case "Border":
      return { kind: "border", type: "BorderStyle" };
    case "ResponsiveImage":
    case "Image":
      return { kind: "image", type: "ImageSource" };
    case "RichText":
      return { kind: "richtext", type: "React.ReactNode" };
    case "EventHandler":
      return { kind: "event", type: "() => void" };
    case "Enum":
      return {
        kind: "enum",
        titles: enumTitles(prop, model),
        type: enumType(prop, model),
      };
    case "Array":
      return {
        fields: arrayFields(prop.control),
        kind: "array",
        type: arrayType(prop.control),
      };
    case "ComponentInstance":
    case "Slot":
      return { kind: "slot", type: "React.ReactNode" };
    default:
      return { kind: kind.toLowerCase(), type: PLAIN[kind] ?? "string" };
  }
};
