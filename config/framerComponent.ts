/**
 * A Framer component on a page: pasted as its share link (the
 * framer.com/m/… URL Framer copies for a component), drawn live in a frame
 * of its own, with the values set for its property controls.
 *
 * The component's controls are read when it loads (FramerFrame.tsx) and
 * shown as inspector fields; only the values set here are stored.
 */

/** A value set for one property control. */
export type FramerValue = string | number | boolean;

export interface FramerComponent {
  /** What the layer is called until renamed: the component's name. */
  name: string;
  props: Record<string, FramerValue>;
  /** The module's URL, as Framer gives it. */
  url: string;
}

/** One property control, as much of it as the inspector uses. */
export interface FramerControl {
  defaultValue?: FramerValue;
  max?: number;
  min?: number;
  options?: FramerValue[];
  optionTitles?: string[];
  step?: number;
  title?: string;
  type: string;
}

/** The control types the inspector can edit. Others keep their default. */
export const FRAMER_FIELD_TYPES = [
  "string",
  "number",
  "boolean",
  "color",
  "enum",
  "link",
  "image",
  "responsiveimage",
] as const;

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

/** A readable name from a module URL: "Arc" from …/m/Arc-1oMe.js@…. */
export const framerName = (url: string): string => {
  const match = NAME_FROM_PATH.exec(new URL(url).pathname);
  return (match?.[1] ?? "Framer component").replace(/[-_]+/g, " ");
};

const cleanValue = (value: unknown): FramerValue | undefined => {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  return typeof value === "string" ? value.slice(0, MAX_TEXT) : undefined;
};

/** A stored Framer component, or null when it isn't one. */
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
  const props: Record<string, FramerValue> = {};
  const entries =
    raw.props && typeof raw.props === "object" ? Object.entries(raw.props) : [];
  for (const [key, each] of entries.slice(0, MAX_PROPS)) {
    const clean = cleanValue(each);
    if (clean !== undefined && key.length <= 64) {
      props[key] = clean;
    }
  }
  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim().slice(0, 80)
      : framerName(url);
  return { name, props, url };
};

/**
 * A component's property controls as plain data: what crosses from its frame
 * to the inspector. Functions (hidden, onChange) don't survive the trip.
 */
export const plainControls = (
  controls: unknown
): Record<string, FramerControl> => {
  const out: Record<string, FramerControl> = {};
  if (!controls || typeof controls !== "object") {
    return out;
  }
  for (const [key, raw] of Object.entries(controls).slice(0, MAX_PROPS)) {
    if (!raw || typeof raw !== "object" || typeof raw.type !== "string") {
      continue;
    }
    const control: FramerControl = { type: raw.type };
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
      control.options = options
        .map(cleanValue)
        .filter((option): option is FramerValue => option !== undefined);
    }
    if (Array.isArray(raw.optionTitles)) {
      control.optionTitles = raw.optionTitles.map(String);
    }
    out[key] = control;
  }
  return out;
};

/** The controls the inspector shows, in the order the component lists them. */
export const editableControls = (controls: Record<string, FramerControl>) =>
  Object.entries(controls).filter(([, control]) =>
    (FRAMER_FIELD_TYPES as readonly string[]).includes(control.type)
  );
