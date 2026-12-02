import { type ReactNode, useContext, useEffect, useState } from "react";
import {
  initialState,
  stateNames,
  usesNamedStates,
} from "../../../config/componentStates.js";
import {
  DEFAULT_DURATION,
  type StateTrigger,
  type StateTriggerKind,
} from "../../../config/componentTriggers.js";
import {
  type ConceptSlot,
  everyElement,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { useSequenceMarks } from "./conceptSequence";
import { SiteMarkupContext, statesData } from "./siteStates";

/** Where a trigger has taken the component, and where a held one returns. */
interface Live {
  duration: number;
  /** Hover and press hold only while the pointer does. */
  held?: "hover" | "press";
  index: number;
  /** A held state's way back: pressing while hovering returns to hover. */
  prev?: Live;
}

export function ComponentStateView({
  group,
  draw,
}: {
  group: ConceptSlot;
  draw: (elements: ReviewConceptElement[]) => ReactNode;
}) {
  const { selected } = useSequenceMarks();
  const siteMarkup = useContext(SiteMarkupContext);
  const [choice, setChoice] = useState<{
    index: number;
    selection?: string | null;
  } | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const named = usesNamedStates(group);
  const names = stateNames(group);
  const triggers = named ? (group.triggers ?? []) : [];
  const interactive = triggers.length > 0;
  const selectedIndex = group.elements.findIndex(
    (state) =>
      selected && everyElement([state]).some((el) => el.id === selected)
  );
  let active = initialState(group);
  if (choice && choice.selection === selected && choice.index < names.length) {
    active = choice.index;
  }
  if (live && live.index < names.length) {
    active = live.index;
  }
  if (selectedIndex >= 0 && named) {
    active = selectedIndex;
  }
  const from = (on: StateTriggerKind): StateTrigger | undefined =>
    triggers.find((t) => t.from === active && t.on === on);
  const go = (trigger: StateTrigger | undefined, held?: Live["held"]) => {
    if (trigger) {
      setLive({
        duration: trigger.duration ?? DEFAULT_DURATION,
        held,
        index: trigger.to,
        prev: held ? (live ?? { duration: 0, index: active }) : undefined,
      });
    }
  };
  // Functional, so leaving while pressed unwinds press, then hover.
  const release = (held: "hover" | "press") =>
    setLive((now) =>
      now?.held === held && now.prev
        ? { ...now.prev, duration: now.duration }
        : now
    );
  const delayed = from("delay");
  useEffect(() => {
    if (!delayed) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setLive({
          duration: delayed.duration ?? DEFAULT_DURATION,
          index: delayed.to,
        }),
      delayed.delay
    );
    return () => window.clearTimeout(timer);
  }, [delayed]);
  if (siteMarkup) {
    return (
      <SiteStates
        active={active}
        draw={draw}
        group={group}
        named={named}
        names={names}
        triggers={triggers}
      />
    );
  }
  let { elements } = group;
  if (named) {
    elements = elements.slice(active, active + 1);
  } else if (active === 1) {
    elements = [];
  }
  const content = elements.length > 0 && draw(elements);
  if (interactive) {
    const duration = live?.duration ?? 0;
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the variant's own controls stay reachable; the triggers follow the pointer the way Framer's do
      // biome-ignore lint/a11y/noStaticElementInteractions: as above
      // biome-ignore lint/a11y/useKeyWithClickEvents: as above
      <div
        className="concept-states"
        data-interactive=""
        onClick={() => go(from("click"))}
        onPointerDown={() => go(from("press"), "press")}
        onPointerEnter={() => go(from("hover"), "hover")}
        onPointerLeave={() => {
          release("press");
          release("hover");
        }}
        onPointerUp={() => release("press")}
      >
        <div
          className="concept-states__variant"
          data-variant={names[active]}
          key={active}
          style={{ animationDuration: `${duration}ms` }}
        >
          {content}
        </div>
      </div>
    );
  }
  return (
    <div className="concept-states">
      <select
        aria-label="Component state"
        className="concept-states__selector"
        onChange={(event) =>
          setChoice({ index: Number(event.target.value), selection: selected })
        }
        onClick={(event) => event.stopPropagation()}
        value={active}
      >
        {names.map((name, index) => (
          <option key={group.elements[index]?.id ?? name} value={index}>
            {name}
          </option>
        ))}
      </select>
      {content}
    </div>
  );
}

/**
 * A published page has no React: every variant is drawn, all but the
 * current one hidden, and the triggers go along as data for the page's
 * script (siteStates.ts) to play.
 */
function SiteStates({
  active,
  draw,
  group,
  named,
  names,
  triggers,
}: {
  active: number;
  draw: (elements: ReviewConceptElement[]) => ReactNode;
  group: ConceptSlot;
  named: boolean;
  names: string[];
  triggers: StateTrigger[];
}) {
  if (!named) {
    return (
      <div className="concept-states">
        {active === 0 && group.elements.length ? draw(group.elements) : null}
      </div>
    );
  }
  if (triggers.length === 0) {
    const shown = group.elements.slice(active, active + 1);
    return (
      <div className="concept-states">
        {shown.length ? (
          <div className="concept-states__variant" data-variant={names[active]}>
            {draw(shown)}
          </div>
        ) : null}
      </div>
    );
  }
  return (
    <div
      className="concept-states"
      data-interactive=""
      data-states={statesData(active, triggers)}
    >
      {group.elements.map((variant, index) => (
        <div
          className="concept-states__variant"
          data-state-index={index}
          data-variant={names[index]}
          hidden={index !== active}
          key={variant.id}
        >
          {draw([variant])}
        </div>
      ))}
    </div>
  );
}
