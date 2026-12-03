import type { StageCards } from "./stageCardMarkup";
/** Serialized into the component frame. Only parent-rendered, escaped card markup enters templates. */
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
      const url = new URL(row?.sectionImage);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  });
  if (!(cards || images.some(Boolean))) {
    return;
  }
  const fragment = (html: string) => {
    const template = doc.createElement("template");
    template.innerHTML = html;
    return template.content;
  };
  const front = doc.createElement("div");
  if (cards?.front) {
    front.dataset.stageFront = "";
    front.append(fragment(cards.front));
    (root.closest(".page-design__sheet") ?? root.parentElement)?.prepend(front);
  }
  const peek = doc.createElement("div");
  peek.className = "stage-card-peek";
  peek.setAttribute("aria-hidden", "true");
  peek.dataset.stageSectionImage = "";
  peek.inert = true;
  peek.style.zIndex = "2147483000";
  const trigger = () => root.querySelector<HTMLElement>(".stm-trigger");
  const dialog = () =>
    doc.getElementById(trigger()?.getAttribute("aria-controls") ?? "");
  const owned = new Map<HTMLElement, HTMLElement | null>();
  let hovered: Element | null = null;
  let current = -2;
  let pinned = -1;
  let pinnedLink: Element | null = null;
  let surface: HTMLElement | null = null;
  let owner: HTMLElement | null = null;
  peek.setAttribute("role", "region");

  function resetSelection() {
    pinnedLink?.removeAttribute("aria-current");
    if (surface) {
      surface.setAttribute("aria-hidden", "true");
    }
    owner?.removeAttribute("aria-owns");
    surface = null;
    owner = null;
    pinnedLink = null;
    pinned = -1;
    peek.inert = true;
    peek.setAttribute("aria-hidden", "true");
    peek.removeAttribute("data-stage-selected");
    peek.removeAttribute("tabindex");
  }

  // The visible front sheet is the animated cover beside Framer's dialog.
  // The transformed #main behind that opaque cover is inert while the menu is open.
  function cover() {
    const overlay = dialog();
    const candidate = overlay?.previousElementSibling;
    return overlay?.parentElement?.classList.contains("stm-layer") &&
      candidate instanceof HTMLElement
      ? candidate
      : null;
  }
  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor =
      event.target instanceof Element
        ? event.target.closest(".stm-link")
        : null;
    const items = Array.from(dialog()?.querySelectorAll(".stm-link") ?? []);
    const index = anchor ? items.indexOf(anchor) : -1;
    if (!cards?.items[index]) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    resetSelection();
    pinned = index;
    pinnedLink = anchor;
    anchor?.setAttribute("aria-current", "true");
    surface = cover();
    surface?.removeAttribute("aria-hidden");
    owner = dialog();
    if (owner) {
      peek.id = `${owner.id}-active-card`;
      owner.setAttribute("aria-owns", peek.id);
    }
    peek.inert = false;
    peek.removeAttribute("aria-hidden");
    peek.setAttribute("aria-label", anchor?.textContent?.trim() || "Section");
    peek.dataset.stageSelected = "";
    peek.tabIndex = 0;
    show();
  };
  function sheets() {
    const stack = dialog()?.closest(".stm-layer")?.previousElementSibling;
    return stack?.classList.contains("stm-layer")
      ? Array.from(stack.querySelectorAll<HTMLElement>(".stm-spine")).reverse()
      : [];
  }
  function sheetColor(index: number) {
    const sheet = sheets()[index];
    return sheet
      ? getComputedStyle(sheet).backgroundColor
      : getComputedStyle(doc.body).backgroundColor;
  }
  function selectedIndex() {
    const items = Array.from(dialog()?.querySelectorAll(".stm-link") ?? []);
    const target =
      hovered && items.includes(hovered)
        ? hovered
        : doc.activeElement?.closest(".stm-link");
    return target ? items.indexOf(target) : -1;
  }
  function fillPeek(
    index: number,
    html: string | undefined,
    image: string | undefined,
    main: HTMLElement
  ) {
    peek.replaceChildren();
    if (html) {
      peek.append(fragment(html));
    }
    peek.style.backgroundImage = image ? `url(${JSON.stringify(image)})` : "";
    peek.style.backgroundSize = "cover";
    peek.style.backgroundPosition = "center";
    peek.style.backgroundColor =
      index < 0 ? getComputedStyle(main).backgroundColor : sheetColor(index);
  }
  const removePeek = () => {
    peek.remove();
    current = -2;
  };
  const show = () => {
    const host = cover() ?? doc.getElementById("main");
    if (!host || trigger()?.getAttribute("aria-expanded") !== "true") {
      if (pinned >= 0) {
        resetSelection();
      }
      removePeek();
      return;
    }
    displayCard(host);
  };
  function displayCard(host: HTMLElement) {
    if (!preview && pinned < 0) {
      removePeek();
      return;
    }
    const index = pinned >= 0 ? pinned : selectedIndex();
    const html = index < 0 ? cards?.front : cards?.items[index];
    const image = images[index];
    if (!(html || image)) {
      removePeek();
      return;
    }
    if (current !== index) {
      fillPeek(index, html, image, host);
      peek.scrollTop = 0;
      current = index;
    }
    if (peek.parentElement !== host) {
      host.append(peek);
    }
  }
  const keepCardOpen = (event: Event) => {
    if (pinned >= 0) {
      event.stopPropagation();
    }
  };
  // Leave default scrolling, keyboard activation and the card's own links in place.
  for (const name of ["pointerdown", "pointerup", "click"]) {
    peek.addEventListener(name, keepCardOpen);
  }
  const paint = () => {
    for (const [index, sheet] of sheets().entries()) {
      if (owned.has(sheet)) {
        continue;
      }
      const image = images[index],
        html = cards?.items[index];
      if (image) {
        sheet.style.backgroundImage = `url(${JSON.stringify(image)})`;
        sheet.style.backgroundSize = "cover";
        sheet.style.backgroundPosition = "center";
      }
      let copy: HTMLElement | null = null;
      if (html) {
        copy = doc.createElement("div");
        copy.className = "stage-card-peek";
        copy.inert = true;
        const content = fragment(html);
        // Covered sheets keep their text and image. Only the exposed card plays its GPU shader.
        for (const frame of content.querySelectorAll("iframe")) {
          frame.remove();
        }
        copy.append(content);
        sheet.prepend(copy);
      }
      owned.set(sheet, copy);
    }
    for (const sheet of owned.keys()) {
      if (!sheet.isConnected) {
        owned.delete(sheet);
      }
    }
    show();
  };
  const onHover = (event: PointerEvent) => {
    const target =
      event.type === "pointerout" ? event.relatedTarget : event.target;
    hovered = target instanceof Element ? target.closest(".stm-link") : null;
    show();
  };
  let disposed = false;
  const afterFocus = () =>
    queueMicrotask(() => {
      if (!disposed) {
        show();
      }
    });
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
    peek.remove();
    front.remove();
    resetSelection();
    for (const [sheet, copy] of owned) {
      copy?.remove();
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
