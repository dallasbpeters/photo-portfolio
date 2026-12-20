import type { Markup } from "./componentSourceParts.js";
import {
  initialState,
  stateNames,
  usesNamedStates,
} from "./componentStates.js";
import type { StateTrigger } from "./componentTriggers.js";
import type { ConceptSlot } from "./conceptSlots.js";

/**
 * A stateful component as working React: its variants are state, and its
 * triggers are real events, as they behave on the page. Hover and press
 * hold while the pointer is there and let go back to where they came from;
 * click and delay move on and stay. A `variant` prop sets it from outside
 * (controlled), and `onVariantChange` says when it moves.
 */

const TS_STRING = (value: string) => JSON.stringify(value);

/** Each variant drawn when it is the active one. */
const bodiesJsx = (bodies: string[], cls: string) =>
  bodies
    .map(
      (body, index) =>
        body && `      {active === ${index} && (${body.replaceAll("@@", cls)})}`
    )
    .filter(Boolean)
    .join("\n");

/** The triggers the export can follow: any click, hover, press or delay. */
const rulesOf = (group: ConceptSlot) =>
  (group.triggers ?? [])
    .filter((t: StateTrigger) => !t.source)
    .map((t) => ({
      from: t.from,
      on: t.on,
      to: t.to,
      ...(t.on === "delay" ? { delay: t.delay ?? 1000 } : {}),
    }));

const namedTsx = (
  group: ConceptSlot,
  bodies: string[],
  name: string,
  cls: string
) => {
  const names = stateNames(group);
  const initial = initialState(group);
  const rules = rulesOf(group);
  const interactive = rules.length > 0;
  const variant = `${name}Variant`;
  const events = interactive
    ? `
      onClick={() => {
        const rule = ruleFor("click");
        if (rule) {
          go(rule.to);
        }
      }}
      onPointerDown={() => hold("press")}
      onPointerEnter={() => hold("hover")}
      onPointerLeave={() => {
        release("press");
        release("hover");
      }}
      onPointerUp={() => release("press")}`
    : "";
  const machinery = interactive
    ? `
  /** Where each held trigger (hover, press) came from, to go back on release. */
  const held = useRef<{ from: number; on: string }[]>([]);
  const ruleFor = (on: string) =>
    TRIGGERS.find((rule) => rule.from === active && rule.on === on);
  const hold = (on: "hover" | "press") => {
    const rule = ruleFor(on);
    if (rule) {
      held.current.push({ from: active, on });
      go(rule.to);
    }
  };
  const release = (on: "hover" | "press") => {
    const at = held.current.map((h) => h.on).lastIndexOf(on);
    if (at >= 0) {
      const { from } = held.current[at];
      held.current = held.current.slice(0, at);
      go(from);
    }
  };
  // A delay moves it on by itself, once it has shown long enough.
  useEffect(() => {
    const rule = ruleFor("delay");
    if (!rule) {
      return;
    }
    const timer = window.setTimeout(() => go(rule.to), rule.delay ?? 1000);
    return () => window.clearTimeout(timer);
  }, [active]);
`
    : "";
  const imports = interactive ? "useEffect, useRef, useState" : "useState";
  return `import { ${imports} } from "react";
import "./${name}.css";

/** Its variants, in order: what \`variant\` takes. */
export type ${variant} = ${names.map(TS_STRING).join(" | ")};
const VARIANTS: ${variant}[] = ${JSON.stringify(names)};
${
  interactive
    ? `
/** What moves it from one variant to another, as on the page. */
const TRIGGERS: { delay?: number; from: number; on: string; to: number }[] = ${JSON.stringify(rules)};
`
    : ""
}
export function ${name}({
  className = "",
  onVariantChange,
  variant,
}: {
  className?: string;
  /** Told each time it moves to another variant. */
  onVariantChange?: (variant: ${variant}) => void;
  /** Sets the variant from outside; left out, it keeps its own. */
  variant?: ${variant};
}) {
  const [own, setOwn] = useState(${initial});
  const active = variant ? Math.max(0, VARIANTS.indexOf(variant)) : own;
  const go = (next: number) => {
    setOwn(next);
    onVariantChange?.(VARIANTS[next]);
  };
${machinery}
  return (
    <div
      className={["${cls}", className].filter(Boolean).join(" ")}
      data-variant={VARIANTS[active]}${events}
    >
${bodiesJsx(bodies, cls)}
    </div>
  );
}`;
};

/** An older open-and-closed group: a button that shows and hides it. */
const disclosureTsx = (
  group: ConceptSlot,
  bodies: string[],
  name: string,
  cls: string
) => `import { useState } from "react";
import "./${name}.css";

export function ${name}({
  className = "",
  defaultOpen = ${initialState(group) === 0},
}: {
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const active = open ? 0 : 1;
  return (
    <div className={["${cls}", className].filter(Boolean).join(" ")}>
      <button aria-expanded={open} className="${cls}__toggle" onClick={() => setOpen(!open)} type="button">
        {open ? "Collapse" : "Expand"}
      </button>
${bodiesJsx(bodies, cls)}
    </div>
  );
}`;

export function componentStateSource(
  group: ConceptSlot,
  bodies: string[],
  css: string,
  childCss: string
): Markup {
  const initial = initialState(group);
  return {
    body: bodies[initial],
    childCss,
    css: `${css}\n& { display:grid; align-content:start; min-width:0; gap:0.5em; } &__toggle { justify-self:start; max-width:100%; font:inherit; }`,
    tag: "div",
    tsx: (name, cls) =>
      usesNamedStates(group)
        ? namedTsx(group, bodies, name, cls)
        : disclosureTsx(group, bodies, name, cls),
  };
}
