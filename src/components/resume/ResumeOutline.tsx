import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import type { CSSProperties } from "react";
import {
  ADDABLE_TYPES,
  isContainer,
  NODE_TYPE_LABELS,
  type NodePath,
  nodeAt,
  pathKey,
  walkLayout,
} from "../../../config/resumeEdit";
import type {
  ResumeLayout,
  ResumeNodeType,
} from "../../../config/resumeLayout";
import { Button } from "../ui/button";
import { OptionSelect } from "../ui/option-select";

/**
 * The layout as a tree: every node, indented under what holds it. A click
 * picks a node (the sheet shows it, and the settings follow); the row's own
 * buttons move it, copy it and delete it.
 */

export interface OutlineActions {
  add: (parent: NodePath, type: ResumeNodeType) => void;
  duplicate: (path: NodePath) => void;
  move: (path: NodePath, delta: -1 | 1) => void;
  remove: (path: NodePath) => void;
  select: (path: NodePath) => void;
}

const ADD_OPTIONS = ADDABLE_TYPES.map((type) => ({
  label: NODE_TYPE_LABELS[type],
  value: type,
}));

/** Where a new node goes: into the picked box or text, else beside it. */
const parentFor = (layout: ResumeLayout, selected: NodePath): NodePath => {
  const node = nodeAt(layout, selected);
  if (!node) {
    return [];
  }
  return isContainer(node) ? selected : selected.slice(0, -1);
};

/** Brings the picked row into view: a pick on the sheet can be far down. */
const showRow = (row: HTMLLIElement | null) =>
  row?.scrollIntoView({ block: "nearest" });

export function ResumeOutline({
  actions,
  layout,
  selected,
}: {
  actions: OutlineActions;
  layout: ResumeLayout;
  selected: NodePath;
}) {
  const rows = walkLayout(layout);
  const current = pathKey(selected);
  const parent = parentFor(layout, selected);
  return (
    <div className="resume-outline">
      <div className="resume-outline__add">
        <OptionSelect
          aria-label="Add a node"
          onValueChange={(type) => actions.add(parent, type as ResumeNodeType)}
          options={ADD_OPTIONS}
          placeholder={
            parent.length > 0 ? `Add inside ${parent.at(-1)}` : "Add at the top"
          }
          tone="inherit"
          value=""
          width="full"
        />
      </div>
      <ul className="resume-outline__list">
        {rows.map(({ depth, node, path }) => {
          const key = pathKey(path);
          const isCurrent = key === current;
          return (
            <li
              className={
                isCurrent
                  ? "resume-outline__row resume-outline__row--current"
                  : "resume-outline__row"
              }
              key={key}
              ref={isCurrent ? showRow : undefined}
              style={{ "--outline-depth": depth } as CSSProperties}
            >
              <button
                aria-current={isCurrent ? "true" : undefined}
                className="resume-outline__pick"
                onClick={() => actions.select(path)}
                type="button"
              >
                <span className="resume-outline__id">{node.id}</span>
                <span className="resume-outline__type">
                  {NODE_TYPE_LABELS[node.type]}
                  {node.repeat ? " · repeats" : ""}
                </span>
              </button>
              {isCurrent ? (
                <span className="resume-outline__tools">
                  <Button
                    aria-label="Move up"
                    onClick={() => actions.move(path, -1)}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    aria-label="Move down"
                    onClick={() => actions.move(path, 1)}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    aria-label="Duplicate"
                    onClick={() => actions.duplicate(path)}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  >
                    <Copy aria-hidden />
                  </Button>
                  <Button
                    aria-label="Delete"
                    onClick={() => actions.remove(path)}
                    size="icon-xs"
                    tone="danger"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
