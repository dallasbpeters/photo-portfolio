import {
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { EASING_CSS } from "../../../config/componentMotion.js";
import {
  initialState,
  stateNames,
  usesNamedStates,
} from "../../../config/componentStates.js";
import {
  DEFAULT_DURATION,
  type StateTrigger,
  type StateTriggerKind,
  triggerSource,
} from "../../../config/componentTriggers.js";
import {
  type ConceptSlot,
  everyElement,
} from "../../../config/conceptSlots.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { OptionSelect } from "../ui/option-select";
import { useSequenceMarks } from "./conceptSequence";
import { PAGE_STATE_EVENT, type PageStateRequest } from "./pageInteractions";
import { PageLayersContext } from "./pageLayers";
import {
  CanvasTriggerContext,
  SiteMarkupContext,
  statesData,
} from "./siteStates";

/** Where a trigger has taken the component, and where a held one returns. */
interface Live {
  curve?: string;
  duration: number;
  /** Hover and press hold only while the pointer does; "page" is a page
   * interaction's held change (pageInteractions.ts). */
  held?: "hover" | "press" | "page";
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
  const editing = useContext(PageLayersContext)?.editing;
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
  const from = (
    on: StateTriggerKind,
    source?: string
  ): StateTrigger | undefined =>
    triggers.find(
      (t) => t.from === active && t.on === on && triggerSource(t) === source
    );
  const pendingClick = useRef<number | undefined>(undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: changing state or replacing the edited group cancels its pending click.
  useEffect(
    () => () => window.clearTimeout(pendingClick.current),
    [active, group]
  );
  const go = (trigger: StateTrigger | undefined, held?: Live["held"]) => {
    if (trigger) {
      window.clearTimeout(pendingClick.current);
      const move = () =>
        setLive({
          curve: trigger.easing && EASING_CSS[trigger.easing],
          duration: trigger.duration ?? DEFAULT_DURATION,
          held,
          index: trigger.to,
          prev: held ? (live ?? { duration: 0, index: active }) : undefined,
        });
      if (trigger.on === "click" && trigger.delay) {
        pendingClick.current = window.setTimeout(move, trigger.delay);
      } else {
        move();
      }
    }
  };
  // Functional, so leaving while pressed unwinds press, then hover.
  const release = (held: "hover" | "press") =>
    setLive((now) =>
      now?.held === held && now.prev
        ? { ...now.prev, curve: now.curve, duration: now.duration }
        : now
    );
  const host = useRef<HTMLDivElement>(null);
  usePageRequests(host, active, names.length, setLive);
  const delayed = editing ? undefined : from("delay");
  useEffect(() => {
    if (!delayed) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setLive({
          curve: delayed.easing && EASING_CSS[delayed.easing],
          duration: delayed.duration ?? DEFAULT_DURATION,
          index: delayed.to,
        }),
      delayed.delay
    );
    return () => window.clearTimeout(timer);
  }, [delayed]);
  if (editing) {
    const initial = initialState(group);
    const shown = named
      ? group.elements.slice(initial, initial + 1)
      : group.elements;
    return (
      <div className="concept-states" data-state-host="">
        <div className="concept-states__variant" data-variant={names[initial]}>
          {(named || initial === 0) && draw(shown)}
        </div>
      </div>
    );
  }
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
        data-state-host=""
        onClick={(event) => {
          if (
            !(event.target instanceof Element) ||
            event.target.closest("[data-state-host]") !== event.currentTarget
          ) {
            return;
          }
          const button = event.target.closest<HTMLElement>(
            "[data-variant-source]"
          );
          const raw = button?.dataset.variantSource;
          const owner = button?.closest<HTMLElement>("[data-variant-element]")
            ?.dataset.variantElement;
          const source =
            owner && raw && !raw.includes(":") ? `${owner}:${raw}` : raw;
          const rule = from("click", source) ?? from("click");
          if (rule) {
            event.preventDefault();
            go(rule);
          }
        }}
        onPointerDown={() => go(from("press"), "press")}
        onPointerEnter={() => go(from("hover"), "hover")}
        onPointerLeave={() => {
          release("press");
          release("hover");
        }}
        onPointerUp={() => release("press")}
        ref={host}
      >
        <div
          className="concept-states__variant"
          data-variant={names[active]}
          key={active}
          style={{
            animationDuration: `${duration}ms`,
            animationTimingFunction: live?.curve,
          }}
        >
          <CanvasTriggerContext.Provider
            value={triggers.filter((t) => t.from === active)}
          >
            {content}
          </CanvasTriggerContext.Provider>
        </div>
      </div>
    );
  }
  return (
    <div className="concept-states" data-state-host="" ref={host}>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: keeps the menu's clicks from reaching the concept's own page interactions */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: keeps the menu's clicks from reaching the concept's own page interactions */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: only stops propagation; the menu has its own keys */}
      <div
        className="concept-states__selector"
        onClick={(event) => event.stopPropagation()}
      >
        <OptionSelect
          aria-label="Component state"
          onValueChange={(next) =>
            setChoice({ index: Number(next), selection: selected })
          }
          options={names.map((name, index) => ({
            label: name,
            value: String(index),
          }))}
          size="sm"
          tone="inherit"
          value={String(active)}
          width="fit"
        />
      </div>
      {content}
    </div>
  );
}

/** Where a page interaction's request takes the component. */
const answer = (
  now: Live | null,
  ask: PageStateRequest,
  active: number,
  count: number
): Live | null => {
  const duration = ask.duration ?? DEFAULT_DURATION;
  if (ask.release) {
    return now?.held === "page" && now.prev ? { ...now.prev, duration } : now;
  }
  const from = now?.index ?? active;
  const index = ask.next ? (from + 1) % count : (ask.to ?? 0);
  if (index >= count) {
    return now;
  }
  return {
    duration,
    held: "page",
    index,
    prev: now ?? { duration: 0, index: active },
  };
};

/**
 * Page interactions move a component from outside: an event on its host
 * asks for a variant, the next one, or to undo a held change.
 */
function usePageRequests(
  host: RefObject<HTMLDivElement | null>,
  active: number,
  count: number,
  setLive: (update: (now: Live | null) => Live | null) => void
) {
  const current = useRef(active);
  current.current = active;
  useEffect(() => {
    const el = host.current;
    if (!el) {
      return;
    }
    const onRequest = (event: Event) => {
      const ask = (event as CustomEvent<PageStateRequest>).detail ?? {};
      setLive((now) => answer(now, ask, current.current, count));
    };
    el.addEventListener(PAGE_STATE_EVENT, onRequest);
    return () => el.removeEventListener(PAGE_STATE_EVENT, onRequest);
  }, [host, count, setLive]);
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
  // Every variant goes along, so a page interaction can move to any.
  return (
    <div
      className="concept-states"
      data-interactive={triggers.length ? "" : undefined}
      data-state-host=""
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
          <CanvasTriggerContext.Provider
            value={triggers.filter((t) => t.from === index)}
          >
            {draw([variant])}
          </CanvasTriggerContext.Provider>
        </div>
      ))}
    </div>
  );
}
