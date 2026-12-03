/**
 * The pinned Stage Menu module paints its sheets in a portal, back to front.
 * The dialog ID ties the stack to this trigger when several menus share a page.
 * Serialized into Framer's isolated document, so keep this function self-contained.
 */
export function observeStageMenuSheets(
  root: HTMLElement,
  links: unknown,
  preview = true
) {
  if (!Array.isArray(links)) {
    return;
  }
  const images = links.map((link) => {
    const value = link?.sectionImage;
    if (typeof value !== "string" || !value.trim()) {
      return "";
    }
    try {
      const url = new URL(value, root.ownerDocument.baseURI);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  });
  const texts = links.map((link) =>
    typeof link?.sectionText === "string" ? link.sectionText.trim() : ""
  );
  const hasSections = !!root.ownerDocument.querySelector(".site-section[id]");
  if (!(hasSections || images.some(Boolean) || texts.some(Boolean))) {
    return;
  }
  const painted = new Set<HTMLElement>();
  const doc = root.ownerDocument;
  const card = doc.createElement("div");
  card.setAttribute("aria-hidden", "true");
  card.dataset.stageSectionImage = "";
  card.style.cssText =
    "position:absolute;inset:0;z-index:2147483000;pointer-events:none;border-radius:inherit;background-position:center;background-size:cover;background-repeat:no-repeat";
  card.inert = true;
  card.style.height = "100dvh";
  card.style.overflow = "hidden";
  let current: Element | null = null;
  const getDialog = () => {
    const id = root
      .querySelector(".stm-trigger")
      ?.getAttribute("aria-controls");
    return id ? doc.getElementById(id) : null;
  };
  let hovered: Element | null = null;
  const fillCard = (
    image: string,
    content: HTMLElement | null,
    text: string
  ) => {
    card.replaceChildren();
    card.style.backgroundImage = image ? `url(${JSON.stringify(image)})` : "";
    card.style.backgroundColor = getComputedStyle(doc.body).backgroundColor;
    if (content) {
      const copy = content.cloneNode(true) as HTMLElement;
      copy.removeAttribute("id");
      copy.style.cssText +=
        ";position:relative;inset:auto;min-height:100%;box-sizing:border-box";
      copy.style.color = getComputedStyle(content).color;
      copy.style.fontFamily = getComputedStyle(content).fontFamily;
      card.append(copy);
    }
    if (text) {
      const overlay = doc.createElement("p");
      overlay.textContent = text;
      overlay.style.cssText =
        "position:absolute;inset:auto 6% 6%;margin:0;color:white;background:#161616;padding:.6em 1em;white-space:pre-line";
      card.append(overlay);
    }
  };
  const show = () => {
    const dialog = getDialog();
    const items = Array.from(dialog?.querySelectorAll(".stm-link") ?? []);
    const selected =
      hovered && items.includes(hovered)
        ? hovered
        : doc.activeElement?.closest(".stm-link");
    const index = selected ? items.indexOf(selected) : -1;
    const image = images[index];
    const href = selected?.getAttribute("href") ?? "";
    const section = href.startsWith("#")
      ? doc.getElementById(href.slice(1))
      : null;
    const content = section?.matches(".site-section") ? section : null;
    const text = texts[index];
    const main = doc.getElementById("main");
    if (
      !(
        preview &&
        (image || text || content) &&
        main &&
        root.querySelector('.stm-trigger[aria-expanded="true"]')
      )
    ) {
      card.remove();
      return;
    }
    if (current !== selected) {
      current = selected ?? null;
      fillCard(image, content, text);
    }
    if (card.parentElement !== main) {
      main.append(card);
    }
  };
  const updateHover = (event: PointerEvent) => {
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
  const paint = () => {
    show();
    const stack = getDialog()?.closest(".stm-layer")?.previousElementSibling;
    if (!stack?.classList.contains("stm-layer")) {
      return;
    }
    const sheets = Array.from(
      stack.querySelectorAll<HTMLElement>(".stm-spine")
    ).reverse();
    painted.clear();
    sheets.forEach((sheet, index) => {
      const image = images[index];
      if (!image) {
        return;
      }
      sheet.style.backgroundImage = `url(${JSON.stringify(image)})`;
      sheet.style.backgroundPosition = "center";
      sheet.style.backgroundSize = "cover";
      sheet.style.backgroundRepeat = "no-repeat";
      painted.add(sheet);
    });
  };
  const observer = new MutationObserver(paint);
  observer.observe(doc.body, {
    attributeFilter: ["aria-controls", "aria-expanded"],
    attributes: true,
    childList: true,
    subtree: true,
  });
  doc.addEventListener("pointerover", updateHover);
  doc.addEventListener("pointerout", updateHover);
  doc.addEventListener("focusin", afterFocus);
  doc.addEventListener("focusout", afterFocus);
  paint();
  return () => {
    disposed = true;
    observer.disconnect();
    doc.removeEventListener("pointerover", updateHover);
    doc.removeEventListener("pointerout", updateHover);
    doc.removeEventListener("focusin", afterFocus);
    doc.removeEventListener("focusout", afterFocus);
    card.remove();
    for (const sheet of painted) {
      for (const property of [
        "background-image",
        "background-size",
        "background-position",
        "background-repeat",
      ]) {
        sheet.style.removeProperty(property);
      }
    }
  };
}
