/**
 * A Framer component on a page: pasted as its share link (the
 * framer.com/m/… URL Framer copies for a component), drawn live in a frame
 * of its own, with the values set for its property controls.
 *
 * The component's controls are read when it loads (FramerFrame.tsx) and
 * shown as inspector fields; only the values set here are stored.
 */

/** A value set for one property control. */
type FramerPrimitive = string | number | boolean;
export type FramerValue =
  | FramerPrimitive
  | null
  | FramerValue[]
  | { [key: string]: FramerValue };

export interface FramerComponent {
  /** What the layer is called until renamed: the component's name. */
  name: string;
  props: Record<string, FramerValue>;
  scope?: "layer" | "page";
  /** The module's URL, as Framer gives it. */
  url: string;
}

/** One property control, as much of it as the inspector uses. */
export interface FramerControl {
  control?: FramerControl;
  controls?: Record<string, FramerControl>;
  defaultValue?: FramerValue;
  max?: number;
  maxCount?: number;
  min?: number;
  options?: FramerPrimitive[];
  optionTitles?: string[];
  step?: number;
  title?: string;
  type: string;
}

const FRAMER_HOSTS = new Set(["framer.com", "framerusercontent.com"]);
const MAX_PROPS = 64;
const MAX_TEXT = 2000;
const WWW = /^www\./;

/** The module URL from a pasted Framer link, or null when it isn't one. */
export const framerModuleUrl = (input: string): string | null => {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(WWW, "");
  const known = [...FRAMER_HOSTS].some(
    (each) => host === each || host.endsWith(`.${each}`)
  );
  if (url.protocol !== "https:" || !known) {
    return null;
  }
  // framer.com links are modules only under /m/.
  if (host === "framer.com" && !url.pathname.startsWith("/m/")) {
    return null;
  }
  url.hash = "";
  return url.toString();
};

const NAME_FROM_PATH = /\/([A-Za-z][\w-]*?)(?:-[\w]{4,})?\.js/;

// Framer's copy, or the one the app hosts (public/modules/stage-menu).
const STAGE_MENU_MODULE =
  /\/StageMenu-CrlsA4\.js(?:@|$)|^\/modules\/stage-menu\/StageMenu\.js$/;

export const isStageMenu = (url: string) =>
  STAGE_MENU_MODULE.test(new URL(url).pathname);

/** Stage Menu needs the rendered page even if an older inspector saved "layer". */
export const framerScope = (component: FramerComponent): "layer" | "page" =>
  isStageMenu(component.url) ? "page" : (component.scope ?? "layer");

/** A readable name from a module URL: "Arc" from …/m/Arc-1oMe.js@…. */
export const framerName = (url: string): string => {
  const match = NAME_FROM_PATH.exec(new URL(url).pathname);
  return (match?.[1] ?? "Framer component").replace(/[-_]+/g, " ");
};

const safeKey = (key: string) =>
  key.length <= 128 && !["__proto__", "prototype", "constructor"].includes(key);

function cleanValue(
  value: unknown,
  depth = 0,
  budget = { left: 10_000 }
): FramerValue | undefined {
  budget.left -= 1;
  if (budget.left < 0 || depth > 12) {
    return undefined;
  }
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    return value.slice(0, MAX_TEXT * 8);
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 256)
      .map((item) => cleanValue(item, depth + 1, budget) ?? null);
  }
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const result: Record<string, FramerValue> = {};
  for (const [k, v] of Object.entries(value).slice(0, MAX_PROPS)) {
    if (!safeKey(k)) {
      continue;
    }
    const clean = cleanValue(v, depth + 1, budget);
    if (clean !== undefined) {
      result[k] = clean;
    }
  }
  return result;
}

/** A stored Framer component, or null when it isn't one. */
/** A component's stored property values, kept within size and shape. */
export const cleanFramerProps = (
  value: unknown
): Record<string, FramerValue> => {
  const props: Record<string, FramerValue> = {};
  const entries =
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value)
      : [];
  const budget = { left: 10_000 };
  for (const [key, each] of entries.slice(0, MAX_PROPS)) {
    const clean = cleanValue(each, 0, budget);
    if (clean !== undefined && safeKey(key)) {
      props[key] = clean;
    }
  }
  return props;
};

export const cleanFramerComponent = (
  value: unknown
): FramerComponent | null => {
  if (!value || typeof value !== "object") {
    return null;
  }
  const raw = value as Partial<FramerComponent>;
  const url = typeof raw.url === "string" ? framerModuleUrl(raw.url) : null;
  if (!url) {
    return null;
  }
  const props = cleanFramerProps(raw.props);
  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim().slice(0, 80)
      : framerName(url);
  return {
    name,
    props,
    url,
    ...(raw.scope === "page" || raw.scope === "layer"
      ? { scope: raw.scope }
      : {}),
  };
};

function readControl(
  raw: Record<string, unknown> & { type: string },
  depth: number,
  budget: { left: number }
) {
  const control: FramerControl = { type: raw.type.toLowerCase() };
  if (raw.control) {
    control.control = plainControls(
      { item: raw.control },
      depth + 1,
      budget
    ).item;
  }
  if (raw.controls) {
    control.controls = plainControls(raw.controls, depth + 1, budget);
  }
  if (typeof raw.maxCount === "number") {
    control.maxCount = raw.maxCount;
  }
  const defaultValue = cleanValue(raw.defaultValue);
  if (defaultValue !== undefined) {
    control.defaultValue = defaultValue;
  }
  if (typeof raw.title === "string") {
    control.title = raw.title;
  }
  for (const bound of ["max", "min", "step"] as const) {
    if (typeof raw[bound] === "number") {
      control[bound] = raw[bound];
    }
  }
  if (Array.isArray(raw.options)) {
    const options: unknown[] = raw.options;
    control.options = options.filter((option): option is FramerPrimitive =>
      ["number", "boolean", "string"].includes(typeof option)
    );
  }
  if (Array.isArray(raw.optionTitles)) {
    control.optionTitles = raw.optionTitles.map(String);
  }
  return control;
}

/**
 * A component's property controls as plain data: what crosses from its frame
 * to the inspector. Functions (hidden, onChange) don't survive the trip.
 */
export const plainControls = (
  controls: unknown,
  depth = 0,
  budget = { left: 2000 }
): Record<string, FramerControl> => {
  const out: Record<string, FramerControl> = {};
  if (depth > 12 || !controls || typeof controls !== "object") {
    return out;
  }
  for (const [key, raw] of Object.entries(controls).slice(0, MAX_PROPS)) {
    budget.left -= 1;
    if (
      budget.left < 0 ||
      !safeKey(key) ||
      !raw ||
      typeof raw !== "object" ||
      typeof raw.type !== "string"
    ) {
      continue;
    }
    out[key] = readControl(raw, depth, budget);
  }
  return out;
};

/** The controls the inspector shows, in the order the component lists them. */
export const editableControls = (controls: Record<string, FramerControl>) =>
  Object.entries(controls);
