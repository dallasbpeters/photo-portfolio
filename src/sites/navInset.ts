/**
 * Measures the side navs a page docks on its left (config/pageNavInset.ts)
 * as drawn, and sets --page-nav-open on `target`: how far the page's
 * sections stand in, as a share of the page's width. Followed as the nav
 * folds, opens or the page resizes. Self-contained: it also runs on the
 * published page, as a script (siteDocument.ts). Returns a stop.
 */
export function runNavInset(
  root: ParentNode,
  ids: string[],
  target: HTMLElement,
  barIds: string[] = []
): () => void {
  // The top bars' lowest edge, in screen pixels below the page's top: where
  // an app shell's sections start (--page-shell-top).
  const barsBottom = () => {
    let bottom = 0;
    for (const id of barIds) {
      for (const layer of root.querySelectorAll(
        `[data-page-layer="${CSS.escape(id)}"]`
      )) {
        const sheet = layer.closest(".page-design__sheet");
        const drawn = layer.querySelector(".concept-navbar") ?? layer;
        const box = drawn.getBoundingClientRect();
        const page = sheet?.getBoundingClientRect();
        if (page && box.height > 0) {
          bottom = Math.max(bottom, box.bottom - page.top);
        }
      }
    }
    return bottom;
  };
  const measure = () => {
    const top = barsBottom();
    if (top > 0) {
      target.style.setProperty("--page-shell-top", `${Math.ceil(top)}px`);
    } else {
      target.style.removeProperty("--page-shell-top");
      target.style.removeProperty("--page-shell-height");
    }
    let share = 0;
    // The window's height in the page's own units (the sheet is scaled to
    // fit): an app shell's side nav is one window tall (--page-shell-height).
    let windowHeight = 0;
    for (const id of ids) {
      for (const layer of root.querySelectorAll(
        `[data-page-layer="${CSS.escape(id)}"]`
      )) {
        const sheet = layer.closest<HTMLElement>(".page-design__sheet");
        const box = layer.getBoundingClientRect();
        const page = sheet?.getBoundingClientRect();
        if (sheet && page && page.width > 0 && box.width > 0) {
          share = Math.max(share, (box.right - page.left) / page.width);
          windowHeight = innerHeight / (page.width / sheet.offsetWidth);
        }
      }
    }
    if (windowHeight > 0) {
      target.style.setProperty(
        "--page-shell-height",
        `${Math.ceil(windowHeight)}px`
      );
    }
    if (share > 0) {
      target.style.setProperty(
        "--page-nav-open",
        `${(Math.min(share, 0.5) * 100).toFixed(3)}%`
      );
    } else {
      target.style.removeProperty("--page-nav-open");
    }
  };
  const observer = new ResizeObserver(measure);
  for (const id of [...ids, ...barIds]) {
    for (const layer of root.querySelectorAll(
      `[data-page-layer="${CSS.escape(id)}"]`
    )) {
      observer.observe(layer);
    }
  }
  measure();
  addEventListener("resize", measure);
  return () => {
    removeEventListener("resize", measure);
    observer.disconnect();
    target.style.removeProperty("--page-nav-open");
    target.style.removeProperty("--page-shell-top");
  };
}
