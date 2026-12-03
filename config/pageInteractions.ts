/**
 * Page interactions: a trigger on one layer does something to another, or
 * to itself. Click a button and the menu opens; hover a card and its
 * component moves to Hover; scroll a section into view and a badge appears.
 *
 * A rule names its source and target by root layer id, as page links do.
 * The same runtime plays them in the builder's Preview and on the published
 * site (src/components/review/pageInteractions.ts).
 */

export const INTERACTION_TRIGGERS = [
  "click",
  "hover",
  "press",
  "inView",
  "load",
] as const;
export type InteractionTrigger = (typeof INTERACTION_TRIGGERS)[number];

export const INTERACTION_ACTIONS = [
  "variant",
  "next",
  "show",
  "hide",
  "toggle",
  "scrollTo",
] as const;
export type InteractionAction = (typeof INTERACTION_ACTIONS)[number];

export interface PageInteraction {
  action: InteractionAction;
  /** Milliseconds after the trigger before the action runs. */
  delay?: number;
  /** Milliseconds the change animates over. */
  duration?: number;
  id: string;
  on: InteractionTrigger;
  /** The layer the trigger listens on. */
  source: string;
  /** The layer the action changes; the source when it acts on itself. */
  target: string;
  /** "variant" only: which variant the target's component moves to. */
  variant?: number;
}

/** What a page does when its layers are used, and what starts hidden. */
export interface PageInteractions {
  /** Layers hidden until an interaction shows them. */
  hidden?: string[];
  rules: PageInteraction[];
}

export const TRIGGER_NAMES: Record<InteractionTrigger, string> = {
  click: "On click",
  hover: "While hovering",
  inView: "When scrolled into view",
  load: "When the page loads",
  press: "While pressing",
};

export const ACTION_NAMES: Record<InteractionAction, string> = {
  hide: "Hide",
  next: "Go to next variant",
  scrollTo: "Scroll to",
  show: "Show",
  toggle: "Show or hide",
  variant: "Change variant to",
};

export const MAX_INTERACTIONS = 64;
const MAX_DELAY = 30_000;
const MAX_DURATION = 2000;
const MAX_VARIANT = 23;

const whole = (value: unknown, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(max, Math.round(value)))
    : undefined;

const cleanRule = (
  value: unknown,
  ids: ReadonlySet<string>
): PageInteraction | null => {
  if (!value || typeof value !== "object") {
    return null;
  }
  const raw = value as Partial<PageInteraction>;
  const on = INTERACTION_TRIGGERS.find((t) => t === raw.on);
  const action = INTERACTION_ACTIONS.find((a) => a === raw.action);
  if (
    !(on && action) ||
    typeof raw.id !== "string" ||
    raw.id.length > 64 ||
    !(typeof raw.source === "string" && ids.has(raw.source)) ||
    !(typeof raw.target === "string" && ids.has(raw.target))
  ) {
    return null;
  }
  const delay = whole(raw.delay, MAX_DELAY);
  const duration = whole(raw.duration, MAX_DURATION);
  const variant = whole(raw.variant, MAX_VARIANT);
  return {
    action,
    ...(delay ? { delay } : {}),
    ...(duration === undefined ? {} : { duration }),
    id: raw.id,
    on,
    source: raw.source,
    target: raw.target,
    ...(action === "variant" ? { variant: variant ?? 0 } : {}),
  };
};

/** A page's interactions, kept to layers it has; undefined when none. */
export const cleanInteractions = (
  value: unknown,
  ids: ReadonlySet<string>
): PageInteractions | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as Partial<PageInteractions>;
  const rules = (Array.isArray(raw.rules) ? raw.rules : [])
    .slice(0, MAX_INTERACTIONS)
    .map((rule) => cleanRule(rule, ids))
    .filter((rule): rule is PageInteraction => rule !== null);
  const hidden = [
    ...new Set(
      (Array.isArray(raw.hidden) ? raw.hidden : []).filter(
        (id): id is string => typeof id === "string" && ids.has(id)
      )
    ),
  ];
  if (rules.length === 0 && hidden.length === 0) {
    return;
  }
  return { ...(hidden.length ? { hidden } : {}), rules };
};

/** Copy a component's internal rules into its new layer IDs. Rules that cross the boundary stay on the page. */
export function remapInteractions(
  data: PageInteractions | undefined,
  idFor: (id: string) => string | undefined
): PageInteractions | undefined {
  if (!data) {
    return;
  }
  const rules: PageInteraction[] = [];
  for (const rule of data.rules) {
    const source = idFor(rule.source);
    const target = idFor(rule.target);
    if (source && target) {
      rules.push({ ...rule, source, target });
    }
  }
  const hidden = data.hidden?.flatMap((id) => idFor(id) ?? []);
  if (!(rules.length || hidden?.length)) {
    return;
  }
  return { rules, ...(hidden?.length ? { hidden } : {}) };
}
