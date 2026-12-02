import {
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "../../../config/reviewConcept.js";

/**
 * Kinds whose words are typed straight onto the canvas on a double click.
 * All but running text hold one line, so Enter finishes rather than breaks.
 */
const IN_PLACE: ReadonlySet<ReviewConceptElementKind> = new Set([
  "badge",
  "button",
  "label",
  "link",
  "tag",
  "text",
]);
const oneLine = (kind: ReviewConceptElementKind) => kind !== "text";

/** The type a drawn node is set in, so the words don't jump on edit. */
const TYPE_PROPS = [
  "color",
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "letterSpacing",
  "lineHeight",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "textAlign",
  "textTransform",
] as const;

/**
 * The node a layer's words are drawn in: the first that holds them as text.
 * Each kind draws its words at its own depth (a button's sit in a span), and
 * finding them in the DOM keeps every kind's view free of editing hooks.
 */
const wordsNode = (node: Element): HTMLElement | null => {
  const holds = [...node.childNodes].some(
    (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim()
  );
  if (holds && node instanceof HTMLElement) {
    return node;
  }
  for (const child of node.children) {
    const found = wordsNode(child);
    if (found) {
      return found;
    }
  }
  return null;
};

/** A field as tall as the words in it, as the drawn words would be. */
const grow = (field: HTMLTextAreaElement) => {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
};

/**
 * Which layer's words are being typed on the canvas. `open` starts typing
 * when the layer is one that takes it; `done` keeps what was typed.
 */
export function useTextTyping(
  layers: ReviewConceptElement[],
  selected: string | null,
  patch: (patch: { text: string }, followStyle: boolean, id: string) => void
) {
  const [typing, setTyping] = useState<string | null>(null);
  const editing =
    typing === selected
      ? (layers.find((el) => el.id === typing) ?? null)
      : null;
  return {
    done: (text: string | null) => {
      if (text !== null && typing) {
        patch({ text }, false, typing);
      }
      setTyping(null);
    },
    editing,
    open: (el: ReviewConceptElement) => {
      if (!IN_PLACE.has(el.kind)) {
        return false;
      }
      setTyping(el.id);
      return true;
    },
  };
}

/**
 * A layer's words typed in place, Framer-style: the drawn words hide and an
 * editable copy in the same type sits exactly over them. Enter (⌘Enter for
 * running text), Escape or clicking away keeps what was typed.
 */
export function PageTextEdit({
  id,
  kind,
  onDone,
  page,
  text,
}: {
  id: string;
  kind: ReviewConceptElementKind;
  /** What was typed, or null when nothing changed. */
  onDone: (text: string | null) => void;
  page: { width: number };
  text: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const done: RefObject<boolean> = useRef(false);
  // The effect below outlives renders; it must keep with the latest props.
  const latestFinish: RefObject<(typed?: string) => void> = useRef(() => {
    // Replaced on every render.
  });
  useLayoutEffect(() => {
    const editor = field.current;
    const sheet = editor?.closest(".page-design__sheet");
    const layer = sheet?.querySelector(
      `[data-concept-id="${CSS.escape(id)}"], [data-page-layer="${CSS.escape(id)}"]`
    );
    const drawn = layer ? wordsNode(layer) : null;
    if (!(editor && sheet && drawn)) {
      return;
    }
    const scale = sheet.getBoundingClientRect().width / page.width || 1;
    const at = drawn.getBoundingClientRect();
    const origin = sheet.getBoundingClientRect();
    const look = getComputedStyle(drawn);
    for (const prop of TYPE_PROPS) {
      editor.style[prop] = look[prop];
    }
    editor.style.left = `${(at.left - origin.left) / scale}px`;
    editor.style.top = `${(at.top - origin.top) / scale}px`;
    editor.style.width = `${at.width / scale}px`;
    editor.style.minHeight = `${at.height / scale}px`;
    grow(editor);
    drawn.style.visibility = "hidden";
    editor.focus();
    editor.select();
    return () => {
      drawn.style.visibility = "";
      // A click on empty canvas deselects, which unmounts the field before
      // it blurs: keep what was typed then too.
      latestFinish.current(editor.value);
    };
  }, [id, page.width]);
  const finish = (typed = field.current?.value ?? text) => {
    if (done.current) {
      return;
    }
    done.current = true;
    onDone(typed === text ? null : typed);
  };
  latestFinish.current = finish;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Every key is the text's, not the canvas's: no nudging or deleting.
    event.stopPropagation();
    const ends =
      event.key === "Escape" ||
      (event.key === "Enter" && (event.metaKey || event.ctrlKey)) ||
      (event.key === "Enter" && !event.shiftKey && oneLine(kind));
    if (ends) {
      event.preventDefault();
      finish();
    }
  };
  return (
    <div
      className="page-builder__guides page-builder__text-layer"
      style={{ width: page.width }}
    >
      <textarea
        aria-label="Edit text"
        className="page-builder__text-edit"
        defaultValue={text}
        onBlur={() => finish()}
        onInput={(event) => grow(event.currentTarget)}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => event.stopPropagation()}
        ref={field}
        rows={1}
        spellCheck
      />
    </div>
  );
}
