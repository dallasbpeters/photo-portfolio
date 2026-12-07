/**
 * A side panel's fold button on the published page, which carries no React:
 * a click takes the panel's inner part out, as Base UI's Collapsible does in
 * the builder (ConceptPanelPreview.tsx), and a second click puts it back. The
 * page's CSS reads the same marks the builder sets: the inner part there or
 * not, aria-expanded on the button and data-closed on the panel.
 * Self-contained: it runs as a script (siteDocument.ts).
 */
export function runPanelToggles(root: Document): void {
  const folded = new WeakMap<Element, Element>();
  root.addEventListener("click", (event) => {
    const trigger =
      event.target instanceof Element
        ? event.target.closest(".concept-panel__trigger")
        : null;
    const panel = trigger?.closest(".concept-panel");
    if (!(trigger && panel)) {
      return;
    }
    event.preventDefault();
    const inner = panel.querySelector(":scope > .concept-panel__inner");
    if (inner?.hasAttribute("hidden")) {
      inner.removeAttribute("hidden");
      trigger.setAttribute("aria-expanded", "true");
      panel.setAttribute("data-open", "");
      panel.removeAttribute("data-closed");
      return;
    }
    if (inner) {
      folded.set(panel, inner);
      inner.remove();
      trigger.setAttribute("aria-expanded", "false");
      panel.setAttribute("data-closed", "");
      panel.removeAttribute("data-open");
      return;
    }
    const kept = folded.get(panel);
    if (kept) {
      panel.prepend(kept);
      trigger.setAttribute("aria-expanded", "true");
      panel.setAttribute("data-open", "");
      panel.removeAttribute("data-closed");
    }
  });
}
