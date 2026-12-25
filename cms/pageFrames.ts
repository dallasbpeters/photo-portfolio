/**
 * Canvas frame pictures inside a page's saved content (the editor's JSON).
 *
 * A frame put in a page is an image node marked with its board, its frame and
 * the frame's fingerprint when it was drawn (FramePicker, frameImage.ts).
 * These read and change those nodes in the saved JSON, for the board editor,
 * which updates pages without opening them (usePageFrameSync.ts).
 */

interface DocNode {
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  type?: string;
}

/** Where a picture came from when it was put in before frames were marked. */
const LEGACY_FRAME_FILE = "/pages/frames/";

export interface FrameNodeRef {
  /** The picture's caption, which an unmarked frame picture was given. */
  alt: string;
  frameBoard: string | null;
  frameId: string | null;
  frameKey: string | null;
  src: string;
}

const refOf = (attrs: Record<string, unknown>): FrameNodeRef => ({
  alt: typeof attrs.alt === "string" ? attrs.alt : "",
  frameBoard: typeof attrs.frameBoard === "string" ? attrs.frameBoard : null,
  frameId: typeof attrs.frameId === "string" ? attrs.frameId : null,
  frameKey: typeof attrs.frameKey === "string" ? attrs.frameKey : null,
  src: typeof attrs.src === "string" ? attrs.src : "",
});

/** Whether an image is a canvas frame: marked, or one of our frame files. */
const isFramePicture = (ref: FrameNodeRef): boolean =>
  Boolean(ref.frameBoard && ref.frameId) || ref.src.includes(LEGACY_FRAME_FILE);

/** Every canvas frame picture in a page. */
export const framePicturesIn = (doc: unknown): FrameNodeRef[] => {
  const found: FrameNodeRef[] = [];
  const walk = (node: DocNode) => {
    if (node.type === "image" && node.attrs) {
      const ref = refOf(node.attrs);
      if (isFramePicture(ref)) {
        found.push(ref);
      }
    }
    for (const child of node.content ?? []) {
      walk(child);
    }
  };
  if (doc && typeof doc === "object") {
    walk(doc as DocNode);
  }
  return found;
};

/**
 * The page with each frame picture given new attributes, where `change`
 * answers some; null when nothing changed.
 */
export const withFramePictures = (
  doc: unknown,
  change: (ref: FrameNodeRef) => Record<string, string> | null
): unknown => {
  let changed = false;
  const walk = (node: DocNode): DocNode => {
    let next = node;
    if (node.type === "image" && node.attrs) {
      const ref = refOf(node.attrs);
      const attrs = isFramePicture(ref) ? change(ref) : null;
      if (attrs) {
        changed = true;
        next = { ...node, attrs: { ...node.attrs, ...attrs } };
      }
    }
    return next.content ? { ...next, content: next.content.map(walk) } : next;
  };
  if (!doc || typeof doc !== "object") {
    return null;
  }
  const result = walk(doc as DocNode);
  return changed ? result : null;
};
