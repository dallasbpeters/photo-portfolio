/**
 * Copy element: pick a part of any web page and copy it as HTML with its
 * styles, to paste into the page builder (⌘V), as Paper's extension does.
 *
 * Injected into the page by background.js. Hover outlines the element under
 * the pointer; ↑ and ↓ step out to its parent and back in; click (or Enter)
 * copies it; Escape stops. Every box's computed styles are written onto it
 * inline, pictures and links get full addresses, and scripts are left out,
 * so the copy looks the same wherever it is drawn. The page builder reads
 * it back as layers (src/boards/pages/htmlImport.ts).
 *
 * It runs in each frame of the page as well (background.js): a section
 * library such as BYQ draws its sections in frames from another site. The
 * frame's own picker picks inside it; a copy made in one frame stops them all.
 */
(() => {
  if (window.__boardCopyPicker) {
    return;
  }
  window.__boardCopyPicker = true;

  /** The styles a copy keeps: layout, box, type and surface. */
  const KEEP = [
    "display",
    "flex-direction",
    "flex-wrap",
    "justify-content",
    "align-items",
    "align-self",
    "flex-grow",
    "flex-shrink",
    "flex-basis",
    "gap",
    "row-gap",
    "column-gap",
    "grid-template-columns",
    "grid-template-rows",
    "grid-column",
    "grid-row",
    "box-sizing",
    "width",
    "height",
    "min-height",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "color",
    "background-color",
    "background-image",
    "background-size",
    "background-position",
    "border-top-width",
    "border-right-width",
    "border-bottom-width",
    "border-left-width",
    "border-top-style",
    "border-right-style",
    "border-bottom-style",
    "border-left-style",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-right-radius",
    "border-bottom-left-radius",
    "box-shadow",
    "opacity",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "text-decoration-line",
    "white-space",
    "object-fit",
    "visibility",
  ];
  const DROP = "script, noscript, iframe, object, embed, template, link, style";
  const FRAMES = new Set(["IFRAME", "FRAME"]);

  const box = document.createElement("div");
  box.style.cssText =
    "position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #3b6cff;background:#3b6cff22;border-radius:2px;transition:all 60ms";
  const tag = document.createElement("div");
  tag.style.cssText =
    "position:fixed;z-index:2147483647;pointer-events:none;font:12px/1.3 system-ui,sans-serif;color:#fff;background:#3b6cff;padding:3px 6px;border-radius:3px;white-space:nowrap";
  document.documentElement.append(box, tag);

  let current = null;
  /** Elements stepped out of with ↑, to step back in with ↓. */
  const trail = [];

  const show = (el) => {
    current = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, {
      height: `${r.height}px`,
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
    });
    const name = el.tagName.toLowerCase();
    tag.textContent = `${name}${el.id ? `#${el.id}` : ""} · ${Math.round(r.width)}×${Math.round(r.height)} · click to copy, ↑ parent, Esc to stop`;
    Object.assign(tag.style, {
      left: `${Math.max(4, r.left)}px`,
      top: `${r.top > 28 ? r.top - 26 : r.bottom + 4}px`,
    });
  };

  const notice = (text) => {
    tag.textContent = text;
    box.style.display = "none";
    setTimeout(stop, 1400);
  };

  /** The element, cloned with its styles written onto every box. */
  const serialize = (el) => {
    const clone = el.cloneNode(true);
    const originals = [el, ...el.querySelectorAll("*")];
    const copies = [clone, ...clone.querySelectorAll("*")];
    originals.forEach((original, i) => {
      const copy = copies[i];
      if (!(copy instanceof Element)) {
        return;
      }
      const s = getComputedStyle(original);
      copy.setAttribute(
        "style",
        KEEP.map((p) => `${p}:${s.getPropertyValue(p)}`).join(";")
      );
      for (const attr of [...copy.attributes]) {
        if (attr.name.startsWith("on") || attr.name === "class") {
          copy.removeAttribute(attr.name);
        }
      }
      if (original instanceof HTMLImageElement) {
        copy.setAttribute("src", original.currentSrc || original.src);
        copy.removeAttribute("srcset");
        copy.removeAttribute("sizes");
        copy.removeAttribute("loading");
      }
      if (original instanceof HTMLAnchorElement) {
        copy.setAttribute("href", original.href);
      }
    });
    for (const gone of clone.querySelectorAll(DROP)) {
      gone.remove();
    }
    // The copy sits where the page put it, not where the box was.
    clone.style.setProperty("margin", "0");
    const width = Math.round(el.getBoundingClientRect().width);
    return {
      html: `<div data-board-copy="1" data-board-width="${width}" data-board-window="${document.documentElement.clientWidth}" data-board-url="${location.href.replace(/"/g, "&quot;")}">${clone.outerHTML}</div>`,
      text: el.innerText ?? "",
    };
  };

  const framed = window.top !== window;
  /** Tells the other frames' pickers to stop. */
  const done = () => {
    try {
      chrome.runtime.sendMessage({ to: "picker-done" });
    } catch {
      // The extension was reloaded: nothing else to stop.
    }
  };
  const said = (ok) =>
    notice(
      ok
        ? "Copied. Paste it into the page builder with ⌘V."
        : "Couldn't copy here. Try another element."
    );

  const copy = (el) => {
    const { html, text } = serialize(el);
    let wrote = false;
    const onCopy = (event) => {
      event.preventDefault();
      event.clipboardData.setData("text/html", html);
      event.clipboardData.setData("text/plain", text);
      wrote = true;
    };
    document.addEventListener("copy", onCopy, true);
    const ok = document.execCommand("copy") && wrote;
    document.removeEventListener("copy", onCopy, true);
    if (ok) {
      said(true);
      done();
      return;
    }
    // A frame from another site may not write the clipboard: the extension
    // does, with the HTML as text, which the page builder reads the same.
    chrome.runtime
      .sendMessage({ text: html, to: "picker-copy" })
      .then((answer) => {
        said(Boolean(answer?.ok));
        done();
      })
      .catch(() => said(false));
  };

  /** Out of sight while the pointer is elsewhere (another frame). */
  const hide = () => {
    box.style.display = "none";
    tag.style.display = "none";
    current = null;
  };
  const onMove = (event) => {
    const el = document.elementFromPoint(event.clientX, event.clientY);
    // A frame is picked from inside, by its own picker.
    if (el && FRAMES.has(el.tagName)) {
      hide();
      return;
    }
    box.style.display = "";
    tag.style.display = "";
    if (el && el !== box && el !== tag && el !== current) {
      trail.length = 0;
      show(el);
    }
  };
  const swallow = (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  };
  const onClick = (event) => {
    swallow(event);
    if (current) {
      copy(current);
    }
  };
  const onKey = (event) => {
    if (event.key === "Escape") {
      swallow(event);
      stop();
      done();
    } else if (event.key === "ArrowUp" && current?.parentElement) {
      swallow(event);
      if (current.parentElement !== document.documentElement) {
        trail.push(current);
        show(current.parentElement);
      }
    } else if (event.key === "ArrowDown" && trail.length) {
      swallow(event);
      show(trail.pop());
    } else if (event.key === "Enter" && current) {
      swallow(event);
      copy(current);
    }
  };

  function stop() {
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("mousedown", swallow, true);
    document.removeEventListener("mouseup", swallow, true);
    document.removeEventListener("keydown", onKey, true);
    document.documentElement.removeEventListener("mouseleave", hide);
    box.remove();
    tag.remove();
    window.__boardCopyPicker = false;
    window.__boardCopyStop = undefined;
  }
  window.__boardCopyStop = stop;

  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("mousedown", swallow, true);
  document.addEventListener("mouseup", swallow, true);
  document.addEventListener("keydown", onKey, true);
  document.documentElement.addEventListener("mouseleave", hide);
  if (framed) {
    hide();
  } else {
    tag.textContent =
      "Point at what to copy. Click to copy, ↑ parent, Esc to stop";
    Object.assign(tag.style, { left: "12px", top: "12px" });
  }
})();
