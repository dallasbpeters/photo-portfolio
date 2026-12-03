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
  if (!images.some(Boolean)) {
    return;
  }
  const painted = new Set<HTMLElement>();
  const doc = root.ownerDocument;
  const card = doc.createElement("div");
  card.setAttribute("aria-hidden", "true");
  card.dataset.stageSectionImage = "";
  card.style.cssText =
    "position:absolute;inset:0;z-index:2147483000;pointer-events:none;border-radius:inherit;background-position:center;background-size:cover;background-repeat:no-repeat";
  const getDialog = () => {
    const id = root
      .querySelector(".stm-trigger")
      ?.getAttribute("aria-controls");
    return id ? doc.getElementById(id) : null;
  };
  let hovered: Element | null = null;
  const show = () => {
    const dialog = getDialog();
    const items = Array.from(dialog?.querySelectorAll(".stm-link") ?? []);
    const selected =
      hovered && items.includes(hovered)
        ? hovered
        : doc.activeElement?.closest(".stm-link");
    const image = selected ? images[items.indexOf(selected)] : undefined;
    const main = doc.getElementById("main");
    if (
      !(
        preview &&
        image &&
        main &&
        root.querySelector('.stm-trigger[aria-expanded="true"]')
      )
    ) {
      card.remove();
      return;
    }
    card.style.backgroundImage = `url(${JSON.stringify(image)})`;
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
