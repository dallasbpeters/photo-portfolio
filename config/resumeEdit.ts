import type {
  ResumeLayout,
  ResumeNode,
  ResumeNodeType,
} from "./resumeLayout.js";
import type { ResumeTheme } from "./resumeTheme.js";

/**
 * Changes to a resume's layout tree. Each one returns a new layout and leaves
 * the one it was given alone, so the editor can keep a history of them.
 */

/** Ids from the top down to a node. `[]` is the top list itself. */
export type NodePath = readonly string[];

export const NODE_TYPE_LABELS: Record<ResumeNodeType, string> = {
  image: "Picture",
  rule: "Line",
  span: "Run of words",
  text: "Text",
  view: "Box",
};

/** What the "Add" menu offers. A span is added inside a text. */
export const ADDABLE_TYPES: ResumeNodeType[] = [
  "view",
  "text",
  "span",
  "image",
  "rule",
];

export const pathKey = (path: NodePath): string => path.join("/");

export const isContainer = (node: ResumeNode): boolean =>
  node.type === "view" || node.type === "text";

/** The node at a path, or null when a step is missing. */
export const nodeAt = (
  layout: ResumeLayout,
  path: NodePath
): ResumeNode | null => {
  let list = layout.children;
  let found: ResumeNode | null = null;
  for (const id of path) {
    found = list.find((child) => child.id === id) ?? null;
    if (!found) {
      return null;
    }
    list = found.children ?? [];
  }
  return found;
};

/** The child list at a path: the top list for `[]`. */
export const childrenAt = (
  layout: ResumeLayout,
  path: NodePath
): ResumeNode[] =>
  path.length === 0 ? layout.children : (nodeAt(layout, path)?.children ?? []);

type ListEdit = (list: ResumeNode[]) => ResumeNode[];

const editIn = (
  list: ResumeNode[],
  path: NodePath,
  edit: ListEdit
): ResumeNode[] => {
  const [head, ...rest] = path;
  if (head === undefined) {
    return edit(list);
  }
  return list.map((node) => {
    if (node.id !== head) {
      return node;
    }
    const children = editIn(node.children ?? [], rest, edit);
    const { children: _old, ...bare } = node;
    return children.length > 0 ? { ...bare, children } : bare;
  });
};

/** The layout with the child list at `parent` replaced by `edit`'s result. */
const editList = (
  layout: ResumeLayout,
  parent: NodePath,
  edit: ListEdit
): ResumeLayout => ({
  ...layout,
  children: editIn(layout.children, parent, edit),
});

/** `text`, `text2`, `text3`: the first id free among the siblings. */
export const uniqueId = (base: string, siblings: ResumeNode[]): string => {
  const taken = new Set(siblings.map((node) => node.id));
  if (!taken.has(base)) {
    return base;
  }
  let n = 2;
  while (taken.has(`${base}${n}`)) {
    n += 1;
  }
  return `${base}${n}`;
};

/** A new node of a type, ready to show something. */
export const createNode = (type: ResumeNodeType, id: string): ResumeNode => {
  if (type === "text" || type === "span") {
    return { content: { kind: "static", value: "New text" }, id, type };
  }
  if (type === "image") {
    return { id, src: "resume.photo", type };
  }
  return { id, type };
};

/** Adds a node at the end of the list at `parent`. Returns its path too. */
export const insertChild = (
  layout: ResumeLayout,
  parent: NodePath,
  type: ResumeNodeType
): { layout: ResumeLayout; path: NodePath } => {
  const id = uniqueId(type, childrenAt(layout, parent));
  return {
    layout: editList(layout, parent, (list) => [...list, createNode(type, id)]),
    path: [...parent, id],
  };
};

export const removeNode = (
  layout: ResumeLayout,
  path: NodePath
): ResumeLayout => {
  const id = path.at(-1);
  return id === undefined
    ? layout
    : editList(layout, path.slice(0, -1), (list) =>
        list.filter((node) => node.id !== id)
      );
};

/** Moves a node among its siblings: -1 is up, 1 is down. */
export const moveNode = (
  layout: ResumeLayout,
  path: NodePath,
  delta: -1 | 1
): ResumeLayout => {
  const id = path.at(-1);
  return editList(layout, path.slice(0, -1), (list) => {
    const from = list.findIndex((node) => node.id === id);
    const to = from + delta;
    const moved = list[from];
    if (!moved || to < 0 || to >= list.length) {
      return list;
    }
    const next = list.filter((node) => node.id !== id);
    next.splice(to, 0, moved);
    return next;
  });
};

/** Copies a node in place, after the original, under a free id. */
export const duplicateNode = (
  layout: ResumeLayout,
  path: NodePath
): { layout: ResumeLayout; path: NodePath } => {
  const id = path.at(-1);
  const parent = path.slice(0, -1);
  const copyId = uniqueId(id ?? "node", childrenAt(layout, parent));
  return {
    layout: editList(layout, parent, (list) => {
      const at = list.findIndex((node) => node.id === id);
      const original = list[at];
      if (!original) {
        return list;
      }
      const next = [...list];
      next.splice(at + 1, 0, { ...structuredClone(original), id: copyId });
      return next;
    }),
    path: [...parent, copyId],
  };
};

/** Merges `patch` into a node. A key set to undefined is taken off. */
export const patchNode = (
  layout: ResumeLayout,
  path: NodePath,
  patch: Partial<ResumeNode>
): ResumeLayout => {
  const id = path.at(-1);
  return editList(layout, path.slice(0, -1), (list) =>
    list.map((node) => {
      if (node.id !== id) {
        return node;
      }
      const merged: Record<string, unknown> = { ...node, ...patch };
      for (const [key, value] of Object.entries(merged)) {
        if (value === undefined) {
          delete merged[key];
        }
      }
      return merged as unknown as ResumeNode;
    })
  );
};

export interface WalkedNode {
  depth: number;
  node: ResumeNode;
  path: NodePath;
}

/** Every node, parents before children, with its path. */
export const walkLayout = (layout: ResumeLayout): WalkedNode[] => {
  const out: WalkedNode[] = [];
  const visit = (list: ResumeNode[], parent: NodePath) => {
    for (const node of list) {
      const path = [...parent, node.id];
      out.push({ depth: parent.length, node, path });
      visit(node.children ?? [], path);
    }
  };
  visit(layout.children, []);
  return out;
};

/** The rules a layout's nodes name. */
export const rulesUsed = (layout: ResumeLayout): Set<string> =>
  new Set(
    walkLayout(layout).flatMap(({ node }) => (node.style ? [node.style] : []))
  );

/** Theme rules no node names. The page rule is always in use. */
export const unusedRules = (
  layout: ResumeLayout,
  theme: ResumeTheme,
  keep: string
): string[] => {
  const used = rulesUsed(layout);
  return Object.keys(theme).filter((name) => name !== keep && !used.has(name));
};
