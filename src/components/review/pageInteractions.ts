import type {
  PageInteraction,
  PageInteractions,
} from "../../../config/pageInteractions.js";

/** What a state host (ComponentStateView, siteStates.ts) is asked to do. */
export interface PageStateRequest {
  duration?: number;
  /** Move to the variant after the current one, wrapping round. */
  next?: boolean;
  /** Go back to where the matching held change came from. */
  release?: boolean;
  to?: number;
}

export const PAGE_STATE_EVENT = "page-state";

/**
 * Plays a page's interactions (config/pageInteractions.ts) on drawn sheets:
 * the builder's Preview and the published site run this same function, the
 * site as source text, so it names nothing from outside itself. Each sheet
 * (the site draws one per layout) gets its own listeners. Returns a cleanup.
 *
 * Hover and press hold: their change is undone when the pointer leaves or
 * lets go. Click, scroll into view and load stay.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: one self-contained function, because a published page runs its source text
export function runPageInteractions(
  root: ParentNode,
  data: PageInteractions,
  win: Window
): () => void {
  const undo: (() => void)[] = [];
  const sheets = Array.from(
    root.querySelectorAll<HTMLElement>(".page-design__sheet")
  );
  for (const sheet of sheets) {
    const layer = (id: string) =>
      sheet.querySelector<HTMLElement>(`[data-page-layer="${CSS.escape(id)}"]`);
    const setHidden = (el: HTMLElement, hide: boolean) => {
      el.toggleAttribute("inert", hide);
      if (hide) {
        el.setAttribute("data-ix-hidden", "");
      } else {
        el.removeAttribute("data-ix-hidden");
      }
    };
    for (const id of data.hidden ?? []) {
      const el = layer(id);
      if (el) {
        setHidden(el, true);
        undo.push(() => setHidden(el, false));
      }
    }
    const ask = (
      el: HTMLElement,
      request: {
        duration?: number;
        next?: boolean;
        release?: boolean;
        to?: number;
      }
    ) =>
      el
        .querySelector("[data-state-host]")
        ?.dispatchEvent(new CustomEvent("page-state", { detail: request }));
    /** Runs a rule; returns how to put it back, for held triggers. */
    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: part of the self-contained runtime above
    const act = (rule: PageInteraction): (() => void) | undefined => {
      const target = layer(rule.target);
      if (!target) {
        return;
      }
      const { duration } = rule;
      if (rule.action === "scrollTo") {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (rule.action === "variant" || rule.action === "next") {
        ask(
          target,
          rule.action === "next"
            ? { duration, next: true }
            : { duration, to: rule.variant ?? 0 }
        );
        return () => ask(target, { duration, release: true });
      }
      const was = target.hasAttribute("data-ix-hidden");
      if (duration !== undefined) {
        target.style.setProperty("--ix-duration", `${duration}ms`);
      }
      setHidden(
        target,
        rule.action === "toggle" ? !was : rule.action === "hide"
      );
      return () => setHidden(target, was);
    };
    for (const rule of data.rules) {
      const source = layer(rule.source);
      if (!source) {
        continue;
      }
      const timers: number[] = [];
      const run = (then?: (back: () => void) => void) => {
        const go = () => {
          const back = act(rule);
          if (back && then) {
            then(back);
          }
        };
        if (rule.delay) {
          timers.push(win.setTimeout(go, rule.delay));
        } else {
          go();
        }
      };
      const listen = (type: string, fn: () => void) => {
        source.addEventListener(type, fn);
        undo.push(() => source.removeEventListener(type, fn));
      };
      if (rule.on === "click") {
        source.style.cursor = "pointer";
        listen("click", () => run());
      } else if (rule.on === "hover" || rule.on === "press") {
        let back: (() => void) | null = null;
        const start = () => {
          if (!back) {
            run((b) => {
              back = b;
            });
          }
        };
        const end = () => {
          for (const t of timers.splice(0)) {
            win.clearTimeout(t);
          }
          back?.();
          back = null;
        };
        listen(rule.on === "hover" ? "pointerenter" : "pointerdown", start);
        listen(rule.on === "hover" ? "pointerleave" : "pointerup", end);
        if (rule.on === "press") {
          listen("pointerleave", end);
        }
      } else if (rule.on === "inView" && "IntersectionObserver" in win) {
        const io = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              io.disconnect();
              run();
            }
          },
          { threshold: 0.25 }
        );
        io.observe(source);
        undo.push(() => io.disconnect());
      } else {
        run();
      }
      undo.push(() => {
        for (const t of timers) {
          win.clearTimeout(t);
        }
      });
    }
  }
  return () => {
    for (const fn of undo.reverse()) {
      fn();
    }
  };
}

const LT = /</g;

/** The script a published page runs, when it has interactions. */
export const pageInteractionsScript = (data: PageInteractions) =>
  `(${runPageInteractions.toString()})(document,${JSON.stringify(data).replace(LT, "\\u003c")},window);`;

/** Hidden layers fade; the builder has the same in PageDesignView.css. */
export const INTERACTION_CSS =
  ".page-design__component{transition:opacity var(--ix-duration,200ms) ease-out}.page-design__component[data-ix-hidden],[data-page-layer][data-ix-hidden]{opacity:0;pointer-events:none}.page-design__layer-link{display:contents;color:inherit;text-decoration:inherit}";
