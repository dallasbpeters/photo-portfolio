import { useLayoutEffect, useRef } from "react";
import { isRich, plainOf } from "../../../config/richText";
import { textStyleCss } from "../../../config/textStyle";
import type { BoardItem } from "../../types";
import { useTextFont } from "../hooks/useTextFont";
import { useVerticalAlign } from "../hooks/useVerticalAlign";
import { RichTextField } from "../richText/RichTextField";
import { RichWords } from "../richText/RichWords";
import { textFitOf } from "./textFit";
import { useFitText } from "./useFitText";

/**
 * A text layer on the artboard, rich text included (config/richText.ts).
 *
 * The text box underneath is kept, always: it is what sets the layer's size
 * (useFitText), places its words vertically (useVerticalAlign) and what the
 * exports read the type from. It holds the words as they read, marks gone.
 * Rich words are drawn over it in the same type, and the box's own glyphs
 * are made see-through (never its colour, which the exports read).
 *
 * Typing is done in a TipTap editor laid over the box, with a toolbar above
 * it: bold, italic, lists, links.
 */

const CLASSES = "creative__text text-body text-body--plain";

/** The words drawn over the box, nudged down as far as the box's words are. */
function RichOverlay({
  box,
  item,
}: {
  box: React.RefObject<HTMLTextAreaElement | null>;
  item: BoardItem;
}) {
  const own = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const over = own.current;
    if (!(el && over)) {
      return;
    }
    // Vertical alignment pads the box's top: the words over it follow.
    const copy = () => {
      over.style.paddingTop = getComputedStyle(el).paddingTop;
    };
    copy();
    const watch = new MutationObserver(copy);
    watch.observe(el, { attributeFilter: ["style"], attributes: true });
    return () => watch.disconnect();
  }, [box]);
  return (
    <div
      aria-hidden
      className={`${CLASSES} rich-words`}
      ref={own}
      style={textStyleCss(item)}
    >
      <RichWords text={item.body ?? ""} />
    </div>
  );
}

export function LayerText({
  editing,
  item,
  onChange,
  onDone,
  onFit,
  textRef,
}: {
  editing: boolean;
  item: BoardItem;
  onChange: (body: string) => void;
  onDone: () => void;
  onFit?: (patch: Partial<BoardItem>) => void;
  textRef: (el: HTMLElement | null) => void;
}) {
  useTextFont(item.textStyle);
  const own = useRef<HTMLTextAreaElement | null>(null);
  useVerticalAlign(own, item);
  useFitText(own, item, onFit);
  const fit = textFitOf(item);
  const body = item.body ?? "";
  const rich = isRich(body);
  const hidden = editing || rich;
  return (
    <>
      <textarea
        className={CLASSES}
        readOnly
        ref={(el) => {
          own.current = el;
          textRef(el);
        }}
        style={{
          ...textStyleCss(item),
          pointerEvents: "none",
          // See-through glyphs, its colour kept for the exports to read.
          ...(hidden ? { WebkitTextFillColor: "transparent" } : {}),
        }}
        tabIndex={-1}
        value={rich ? plainOf(body) : body}
        wrap={fit === "both" ? "off" : "soft"}
      />
      {rich && !editing ? <RichOverlay box={own} item={item} /> : null}
      {editing ? (
        <RichTextField
          autoFocus
          className={CLASSES}
          inline
          label="Text"
          onChange={onChange}
          onDone={onDone}
          style={textStyleCss(item)}
          value={body}
        />
      ) : null}
    </>
  );
}
