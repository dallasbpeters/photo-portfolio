/**
 * Tabs that filter a CMS list (CmsList.filterTabs): a tab shows the list's
 * items whose value (data-cms-tag) reads as the tab's name, and a tab named
 * "All…" shows them all. A count in brackets after a name, "Read deeply
 * (4)", is not part of it. The tab marked current when the page is drawn
 * filters first.
 *
 * Self-contained: it also runs on the published page, as a script
 * (siteDocument.ts), where the tabs have no React of their own. Returns a
 * stop.
 */
export function runCmsTabs(root: Document | HTMLElement): () => void {
  // Declared in here, not at the top of the module, because the published
  // page runs this function as a script on its own. Plain string work, not a
  // regex, so nothing needs to live at the top of the module.
  const withoutCount = (value: string) => {
    const text = value.trimEnd();
    const open = text.lastIndexOf("(");
    if (open < 0 || !text.endsWith(")")) {
      return value;
    }
    const digits = text.slice(open + 1, -1);
    const isCount =
      digits.length > 0 &&
      [...digits].every((char) => char >= "0" && char <= "9");
    return isCount ? text.slice(0, open) : value;
  };
  const name = (value: string) => withoutCount(value).trim().toLowerCase();
  const show = (nav: Element, option: string) => {
    const all = name(option).startsWith("all");
    for (const tab of nav.querySelectorAll<HTMLElement>(".concept-tabs__tab")) {
      if (tab.dataset.option === option) {
        tab.setAttribute("aria-current", "page");
      } else {
        tab.removeAttribute("aria-current");
      }
    }
    const lists = (nav.getAttribute("data-cms-filters") ?? "")
      .split(" ")
      .filter(Boolean);
    for (const list of lists) {
      for (const item of root.querySelectorAll<HTMLElement>(
        `[data-cms-list="${CSS.escape(list)}"]`
      )) {
        item.hidden = !(
          all || name(item.dataset.cmsTag ?? "") === name(option)
        );
      }
    }
  };
  const click = (event: Event) => {
    const tab =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>(".concept-tabs__tab")
        : null;
    const nav = tab?.closest("[data-cms-filters]");
    if (tab && nav && tab.dataset.option !== undefined) {
      show(nav, tab.dataset.option);
    }
  };
  for (const nav of root.querySelectorAll("[data-cms-filters]")) {
    const current = nav.querySelector<HTMLElement>(
      '.concept-tabs__tab[aria-current="page"]'
    );
    if (current?.dataset.option !== undefined) {
      show(nav, current.dataset.option);
    }
  }
  root.addEventListener("click", click);
  return () => root.removeEventListener("click", click);
}
