import type { StageCards } from "./stageCardMarkup";

/** Serialized into the component frame. Card HTML has already been escaped by the renderer. */
export function observeStageMenuSheets(
  root: HTMLElement,
  links: unknown,
  preview = true,
  cards?: StageCards
) {
  const rows = Array.isArray(links) ? links : [];
  const doc = root.ownerDocument;
  const images = rows.map((row) => {
    try {
      // A Studio background shows in place of the card image.
      const url = new URL(row?.sectionStudio?.url || row?.sectionImage);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  });
  if (!(cards || images.some(Boolean))) {
    return;
  }
  // A Stage header sits beside the page's layouts, not in one: its cards go
  // on the sheet that is showing (one per layout: desktop, tablet, phone).
  const page =
    root.closest<HTMLElement>(".page-design__sheet") ??
    Array.from(doc.querySelectorAll<HTMLElement>(".page-design__sheet")).find(
      (sheet) => sheet.getClientRects().length > 0
    ) ??
    root.parentElement;
  const trigger = () => root.querySelector<HTMLElement>(".stm-trigger");
  const dialog = () =>
    doc.getElementById(trigger()?.getAttribute("aria-controls") ?? "");
  const nativeLinks = ".stm-link:not([data-stage-home])";
  const card = doc.createElement("div");
  const home = doc.createElement("li");
  const painted = new Set<HTMLElement>();
  let active = -1;
  let shown: number | undefined;
  let hovered: Element | null = null;
  let openingColor = "";
  let activeColor = "";
  let closing = false;
  let disposed = false;
  let focusCard = false;

  const sheets = () => {
    const stack = dialog()?.closest(".stm-layer")?.previousElementSibling;
    return stack?.classList.contains("stm-layer")
      ? Array.from(stack.querySelectorAll<HTMLElement>(".stm-spine")).reverse()
      : [];
  };
  function colorAt(index: number) {
    if (index < 0) {
      return openingColor;
    }
    const sheet = sheets()[index];
    return sheet ? getComputedStyle(sheet).backgroundColor : activeColor;
  }
  function draw(index: number, color: string) {
    if (shown !== index) {
      const template = doc.createElement("template");
      template.innerHTML =
        (index < 0 ? cards?.front : cards?.items[index]) ?? "";
      card.replaceChildren(template.content);
      card.style.backgroundImage = images[index]
        ? `url(${JSON.stringify(images[index])})`
        : "";
      shown = index;
      card.scrollTop = 0;
    }
    card.style.backgroundColor = color;
    return card.childElementCount > 0 || Boolean(images[index]);
  }
  function place(parent: HTMLElement, before: ChildNode | null) {
    if (card.parentElement === parent) {
      return;
    }
    // Moving a live shader frame atomically preserves its canvas through the transition.
    if (
      card.isConnected &&
      parent.isConnected &&
      typeof parent.moveBefore === "function"
    ) {
      parent.moveBefore(card, before);
    } else {
      parent.insertBefore(card, before);
    }
  }
  function showPage() {
    if (!(page && draw(active, activeColor))) {
      card.remove();
      return;
    }
    card.className = "";
    card.inert = false;
    card.removeAttribute("aria-hidden");
    card.removeAttribute("data-stage-section-image");
    card.dataset.stageFront = "";
    card.toggleAttribute("data-stage-selected", active >= 0);
    place(page, page.firstChild);
    if (focusCard) {
      focusCard = false;
      const heading = card.querySelector<HTMLElement>("h1,h2") ?? card;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }
  function offerHome(overlay: HTMLElement) {
    const first = overlay.querySelector<HTMLAnchorElement>(nativeLinks);
    if (active < 0 || !first) {
      home.remove();
      return;
    }
    const list = first.closest("ul");
    if (!list || home.parentElement === list) {
      return;
    }
    const link = first.cloneNode(false) as HTMLAnchorElement;
    link.removeAttribute("id");
    link.removeAttribute("aria-current");
    link.removeAttribute("target");
    link.removeAttribute("aria-label");
    link.href = "#";
    link.dataset.stageHome = "";
    link.textContent = "Home";
    home.replaceChildren(link);
    list.append(home);
  }
  function inspectIndex(overlay: HTMLElement) {
    const focused = doc.activeElement?.closest(".stm-link");
    const item = hovered ?? focused;
    if (!(item && overlay.contains(item))) {
      return active;
    }
    if (home.contains(item)) {
      return -1;
    }
    const index = Array.from(overlay.querySelectorAll(nativeLinks)).indexOf(
      item
    );
    return index < 0 ? active : index;
  }
  function showCover(overlay: HTMLElement, host: HTMLElement) {
    const index = closing ? active : inspectIndex(overlay);
    if (!((preview || closing) && draw(index, colorAt(index)))) {
      card.remove();
      return;
    }
    card.className = "stage-card-peek";
    card.inert = true;
    card.setAttribute("aria-hidden", "true");
    card.removeAttribute("data-stage-front");
    card.removeAttribute("data-stage-selected");
    card.dataset.stageSectionImage = "";
    place(host, null);
  }
  function show() {
    const overlay = dialog();
    const expanded = trigger()?.getAttribute("aria-expanded") === "true";
    if (overlay && (expanded || closing)) {
      offerHome(overlay);
      const cover = overlay.previousElementSibling;
      const host =
        cover instanceof HTMLElement ? cover : doc.getElementById("main");
      if (host) {
        showCover(overlay, host);
        return;
      }
    }
    hovered = null;
    closing = false;
    showPage();
  }
  function onClick(event: MouseEvent) {
    const anchor =
      event.target instanceof Element
        ? event.target.closest(".stm-link")
        : null;
    const overlay = dialog();
    if (
      !(anchor && overlay?.contains(anchor)) ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const index = Array.from(overlay.querySelectorAll(nativeLinks)).indexOf(
      anchor
    );
    if (!(home.contains(anchor) || cards?.items[index] || images[index])) {
      return;
    }
    const close =
      overlay.querySelector<HTMLButtonElement>(".stm-close") ?? trigger();
    if (!close) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    active = index;
    activeColor = colorAt(index);
    closing = true;
    focusCard = true;
    show();
    close.click();
  }
  function paint() {
    for (const [index, sheet] of sheets().entries()) {
      const image = images[index];
      if (!image || painted.has(sheet)) {
        continue;
      }
      sheet.style.backgroundImage = `url(${JSON.stringify(image)})`;
      sheet.style.backgroundSize = "cover";
      sheet.style.backgroundPosition = "center";
      painted.add(sheet);
    }
    for (const sheet of painted) {
      if (!sheet.isConnected) {
        painted.delete(sheet);
      }
    }
    show();
  }
  function onHover(event: PointerEvent) {
    const target =
      event.type === "pointerout" ? event.relatedTarget : event.target;
    hovered = target instanceof Element ? target.closest(".stm-link") : null;
    show();
  }
  const afterFocus = () =>
    queueMicrotask(() => {
      if (!disposed) {
        show();
      }
    });
  if (page) {
    openingColor = getComputedStyle(page).backgroundColor;
  }
  const observer = new MutationObserver(paint);
  observer.observe(doc.body, {
    attributeFilter: ["aria-controls", "aria-expanded"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  doc.addEventListener("pointerover", onHover);
  doc.addEventListener("pointerout", onHover);
  doc.addEventListener("focusin", afterFocus);
  doc.addEventListener("focusout", afterFocus);
  doc.addEventListener("click", onClick, true);
  paint();
  return () => {
    disposed = true;
    observer.disconnect();
    doc.removeEventListener("pointerover", onHover);
    doc.removeEventListener("pointerout", onHover);
    doc.removeEventListener("focusin", afterFocus);
    doc.removeEventListener("focusout", afterFocus);
    doc.removeEventListener("click", onClick, true);
    card.remove();
    home.remove();
    for (const sheet of painted) {
      for (const key of [
        "background-image",
        "background-size",
        "background-position",
      ]) {
        sheet.style.removeProperty(key);
      }
    }
  };
}
