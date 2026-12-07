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
  target: HTMLElement
): () => void {
  const measure = () => {
    let share = 0;
    for (const id of ids) {
      for (const layer of root.querySelectorAll(
        `[data-page-layer="${CSS.escape(id)}"]`
      )) {
        const sheet = layer.closest(".page-design__sheet");
        const box = layer.getBoundingClientRect();
        const page = sheet?.getBoundingClientRect();
        if (page && page.width > 0 && box.width > 0) {
          share = Math.max(share, (box.right - page.left) / page.width);
        }
      }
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
  for (const id of ids) {
    for (const layer of root.querySelectorAll(
      `[data-page-layer="${CSS.escape(id)}"]`
    )) {
      observer.observe(layer);
    }
  }
  measure();
  return () => {
    observer.disconnect();
    target.style.removeProperty("--page-nav-open");
  };
}
