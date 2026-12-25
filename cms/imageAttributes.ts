import Image from "@tiptap/extension-image";

/**
 * Image formatting shared by the editor and the public page.
 *
 * The stored document is ProseMirror JSON that the site renders itself, so
 * anything the editor can set has to be understood at both ends — an alignment
 * only the editor honours would look right while writing and wrong once
 * published.
 */

export type ImageAlign = "left" | "center" | "right" | "full";

export const IMAGE_ALIGNMENTS: ImageAlign[] = [
  "left",
  "center",
  "right",
  "full",
];

export const isImageAlign = (value: unknown): value is ImageAlign =>
  typeof value === "string" && (IMAGE_ALIGNMENTS as string[]).includes(value);

/** Width as a percentage of the column. Null means the alignment decides. */
export const IMAGE_WIDTHS = [25, 50, 75, 100] as const;

const DATA_PREFIX = /^data-/;
const DASH_LETTER = /-([a-z])/g;

/**
 * A string attribute kept in a `data-` attribute. The node attribute is the
 * camel-cased name without the prefix ("data-frame-id" is `frameId`). Absent
 * means null, and null is left off the rendered element.
 */
const dataAttribute = (name: string) => {
  const key = name
    .replace(DATA_PREFIX, "")
    .replace(DASH_LETTER, (_, letter: string) => letter.toUpperCase());
  return {
    default: null,
    parseHTML: (element: HTMLElement) => element.getAttribute(name),
    renderHTML: (attributes: Record<string, unknown>) => {
      const value = attributes[key];
      return value === null || value === undefined
        ? {}
        : { [name]: String(value) };
    },
  };
};

/**
 * Image with alignment and width.
 *
 * Stored as plain attributes rather than wrapper nodes, so an existing document
 * keeps working: an image saved before this simply has no align attribute and
 * falls back to the previous full-width behaviour.
 */
export const FormattedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-align") ?? "center",
        renderHTML: (attributes) => ({ "data-align": attributes.align }),
      },
      // A canvas frame put in as a picture (FramePicker): which board and
      // frame it is, and the frame's fingerprint when it was drawn, so the
      // editor can draw it again when the frame changes (useFrameFollow).
      frameBoard: dataAttribute("data-frame-board"),
      frameId: dataAttribute("data-frame-id"),
      frameKey: dataAttribute("data-frame-key"),
      width: {
        default: null,
        parseHTML: (element) => {
          const raw = element.getAttribute("data-width");
          return raw ? Number(raw) : null;
        },
        renderHTML: (attributes) =>
          attributes.width ? { "data-width": String(attributes.width) } : {},
      },
    };
  },
});

/**
 * Layout for one image, used by the editor's stylesheet and the page renderer.
 *
 * "full" deliberately ignores the width: it means edge to edge, and pairing it
 * with a percentage would be contradictory.
 */
export const imageLayout = (
  align: ImageAlign,
  width: number | null
): { className: string; style: React.CSSProperties } => {
  if (align === "full") {
    return { className: "w-full", style: {} };
  }

  const style: React.CSSProperties = {
    width: width ? `${width}%` : "100%",
  };

  if (align === "left") {
    return { className: "mr-auto ml-0", style };
  }
  if (align === "right") {
    return { className: "mr-0 ml-auto", style };
  }
  return { className: "mx-auto", style };
};
