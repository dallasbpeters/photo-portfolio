import { str } from "./conceptValues.js";

/**
 * The stored shape of site components (pageComponents.ts): which frame an
 * instance copies, what it overrides, and a component frame's name and size.
 * Kept apart so the element and page cleaners can use it without a cycle.
 */

export interface InstanceOverride {
  hidden?: boolean;
  text?: string;
}

export interface ComponentInstance {
  /** The board frame that is the component. */
  of: string;
  overrides?: Record<string, InstanceOverride>;
  /** The variant this instance starts in, when the component has them. */
  variant?: number;
}

/** On a frame's page design: this frame is a component, by this name. */
export interface PageComponentInfo {
  name: string;
}

const MAX_NAME = 80;
const MAX_TEXT = 2000;
const MAX_OVERRIDES = 200;
const MAX_VARIANT = 23;

export const cleanComponentInfo = (
  value: unknown
): PageComponentInfo | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as Partial<PageComponentInfo>;
  return { name: str(raw.name, MAX_NAME) || "Component" };
};

const cleanOverride = (value: unknown): InstanceOverride | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as InstanceOverride;
  const out: InstanceOverride = {};
  if (raw.hidden === true) {
    out.hidden = true;
  }
  if (typeof raw.text === "string") {
    out.text = raw.text.slice(0, MAX_TEXT);
  }
  return Object.keys(out).length ? out : undefined;
};

/** For the element cleaner: `{ instance }` when there is a valid one. */
export const cleanInstance = (
  value: unknown
): { instance?: ComponentInstance } => {
  const raw = value as Partial<ComponentInstance> | null;
  const of = str(raw?.of, 64);
  if (!of) {
    return {};
  }
  const overrides: Record<string, InstanceOverride> = {};
  for (const [id, override] of Object.entries(raw?.overrides ?? {}).slice(
    0,
    MAX_OVERRIDES
  )) {
    const clean = cleanOverride(override);
    if (clean && id.length <= 64) {
      overrides[id] = clean;
    }
  }
  const variant = raw?.variant;
  return {
    instance: {
      of,
      ...(Object.keys(overrides).length ? { overrides } : {}),
      ...(Number.isInteger(variant) && (variant as number) >= 0
        ? { variant: Math.min(variant as number, MAX_VARIANT) }
        : {}),
    },
  };
};
