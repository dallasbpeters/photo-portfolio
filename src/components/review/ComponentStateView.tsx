import { type ReactNode, useEffect, useState } from "react";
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

/** Where a trigger has taken the component, and where a held one returns. */
interface Live {
  back?: number;
  duration: number;
  /** Hover and press hold only while the pointer does. */
  held?: "hover" | "press";
  index: number;
}

export function ComponentStateView({
  group,
  draw,
}: {
  group: ConceptSlot;
  draw: (elements: ReviewConceptElement[]) => ReactNode;
}) {
  const { selected } = useSequenceMarks();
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
        back: held ? active : undefined,
        duration: trigger.duration ?? DEFAULT_DURATION,
        held,
        index: trigger.to,
      });
    }
  };
  const release = (held: Live["held"]) => {
    const now = live;
    if (now && now.held === held && now.back !== undefined) {
      setLive({ duration: now.duration, index: now.back });
    }
  };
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
