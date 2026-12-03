import { createContext } from "react";
import { EASING_CSS } from "../../../config/componentMotion.js";
import {
  DEFAULT_DURATION,
  type StateTrigger,
  triggerSource,
} from "../../../config/componentTriggers.js";

/** True while a page is drawn as static markup for a published site. */
export const CanvasTriggerContext = createContext<readonly StateTrigger[]>([]);
export const SiteMarkupContext = createContext(false);

interface StatesData {
  /** The variant shown first. */
  i: number;
  t: (StateTrigger & { curve?: string })[];
}

/** A component's triggers as the page script reads them. */
export const statesData = (active: number, triggers: StateTrigger[]) =>
  JSON.stringify({
    i: active,
    t: triggers.map((t) => ({
      ...t,
      source: triggerSource(t),
      ...(t.easing ? { curve: EASING_CSS[t.easing] } : {}),
    })),
  } satisfies StatesData);

interface Live {
  curve?: string;
  dur: number;
  held?: "hover" | "press" | "page";
  i: number;
  prev?: Live;
}

/**
 * Plays variant triggers on a published page, as ComponentStateView does in
 * the app: hover and press hold while the pointer does (pressing while
 * hovering returns to hover), click and delay stay. Passed to the page as
 * source, so it names nothing from outside itself.
 */
export function runSiteStates(doc: ParentNode, defaultDuration: number) {
  for (const host of Array.from(
    doc.querySelectorAll<HTMLElement>("[data-states]")
  )) {
    let data: StatesData;
    try {
      data = JSON.parse(host.dataset.states ?? "");
    } catch {
      continue;
    }
    const variants = Array.from(host.children).filter(
      (child): child is HTMLElement => child.hasAttribute("data-state-index")
    );
    let live: Live = { dur: 0, i: data.i };
    let timer = 0;
    let clickTimer = 0;
    const from = (on: string, source?: string) =>
      data.t.find(
        (t) => t.from === live.i && t.on === on && t.source === source
      );
    const show = () => {
      window.clearTimeout(clickTimer);
      variants.forEach((variant, index) => {
        variant.hidden = index !== live.i;
        if (index === live.i) {
          // Restart the entrance so each change animates.
          variant.style.animation = "none";
          variant.getBoundingClientRect();
          variant.style.animation = "";
          variant.style.animationTimingFunction = live.curve ?? "";
          variant.style.animationDuration = `${live.dur}ms`;
        }
      });
      window.clearTimeout(timer);
      const delayed = from("delay");
      if (delayed) {
        timer = window.setTimeout(() => go(delayed), delayed.delay ?? 0);
      }
    };
    const go = (
      trigger: StatesData["t"][number] | undefined,
      held?: Live["held"]
    ) => {
      if (trigger) {
        live = {
          curve: trigger.curve,
          dur: trigger.duration ?? defaultDuration,
          held,
          i: trigger.to,
          prev: held ? live : undefined,
        };
        show();
      }
    };
    const release = (held: "hover" | "press") => {
      if (live.held === held && live.prev) {
        live = { ...live.prev, curve: live.curve, dur: live.dur };
        show();
      }
    };
    // Page interactions (pageInteractions.ts) ask from outside.
    host.addEventListener("page-state", (event) => {
      const ask =
        (
          event as CustomEvent<{
            duration?: number;
            next?: boolean;
            release?: boolean;
            to?: number;
          }>
        ).detail ?? {};
      const dur = ask.duration ?? defaultDuration;
      if (ask.release) {
        if (live.held === "page" && live.prev) {
          live = { ...live.prev, dur };
          show();
        }
        return;
      }
      const i = ask.next ? (live.i + 1) % variants.length : (ask.to ?? 0);
      if (i < variants.length) {
        live = { dur, held: "page", i, prev: live };
        show();
      }
    });
    host.addEventListener("click", (event) => {
      if (
        !(event.target instanceof Element) ||
        event.target.closest("[data-state-host]") !== host
      ) {
        return;
      }
      const button = event.target.closest<HTMLElement>("[data-variant-source]");
      const raw = button?.dataset.variantSource;
      const owner = button?.closest<HTMLElement>("[data-variant-element]")
        ?.dataset.variantElement;
      const source =
        owner && raw && !raw.includes(":") ? `${owner}:${raw}` : raw;
      const rule = from("click", source) ?? from("click");
      if (!rule) {
        return;
      }
      event.preventDefault();
      window.clearTimeout(clickTimer);
      if (rule.delay) {
        clickTimer = window.setTimeout(() => go(rule), rule.delay);
      } else {
        go(rule);
      }
    });
    host.addEventListener("pointerdown", () => go(from("press"), "press"));
    host.addEventListener("pointerenter", () => go(from("hover"), "hover"));
    host.addEventListener("pointerup", () => release("press"));
    host.addEventListener("pointerleave", () => {
      release("press");
      release("hover");
    });
    const delayed = from("delay");
    if (delayed) {
      timer = window.setTimeout(() => go(delayed), delayed.delay ?? 0);
    }
  }
}

/** The script a published page runs, when it has states to play. */
export const siteStatesScript = () =>
  `(${runSiteStates.toString()})(document,${DEFAULT_DURATION});`;
