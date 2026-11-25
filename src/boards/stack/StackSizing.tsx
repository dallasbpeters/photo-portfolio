import { itemSizing, stackSizing } from "../../../config/stackFlow";
import type {
  ItemSizes,
  ItemSizing,
  StackConfig,
  StackJustify,
  StackSizing,
} from "../../../config/stackLayout";
import type { BoardItem } from "../../types";
import { Toggle } from "./StackToggle";

/**
 * Sizing in an auto layout, as Figma names it: the stack's own width and
 * height hug its items or stay as set, and its items are spread along it;
 * each item hugs its content, fills the room, or keeps its own size.
 */

const JUSTIFY: [StackJustify, string, string][] = [
  ["start", "Start", "Items at the start, the room after them"],
  ["center", "Centre", "Items in the middle"],
  ["end", "End", "Items at the end"],
  ["between", "Between", "The room shared out between the items"],
];

const SIZE_TITLE: Record<ItemSizing | StackSizing, string> = {
  fill: "Takes the room the stack has",
  fixed: "Keeps the size it has",
  hug: "Fits what is in it",
};
const SIZE_LABEL: Record<ItemSizing | StackSizing, string> = {
  fill: "Fill",
  fixed: "Fixed",
  hug: "Hug",
};

function SizeRow<T extends ItemSizing | StackSizing>({
  choices,
  label,
  onChange,
  value,
}: {
  choices: T[];
  label: string;
  onChange: (value: T) => void;
  value: T;
}) {
  return (
    <span className="stack-controls__field">
      <span className="stack-controls__label">{label}</span>
      <span className="stack-controls__choices">
        {choices.map((c) => (
          <Toggle
            key={c}
            label={SIZE_TITLE[c]}
            onClick={() => onChange(c)}
            pressed={value === c}
          >
            {SIZE_LABEL[c]}
          </Toggle>
        ))}
      </span>
    </span>
  );
}

/** The stack's own width and height, and how its items spread along it. */
export function StackSizeRows({
  setLayout,
  stack,
}: {
  setLayout: (layout: Partial<StackConfig>) => void;
  stack: StackConfig;
}) {
  const justify = stack.justify ?? "start";
  return (
    <fieldset className="stack-controls__row">
      <legend className="stack-controls__heading">Size</legend>
      <SizeRow
        choices={["hug", "fixed"] as StackSizing[]}
        label="Width"
        onChange={(sizeW) => setLayout({ sizeW })}
        value={stackSizing(stack, "w")}
      />
      <SizeRow
        choices={["hug", "fixed"] as StackSizing[]}
        label="Height"
        onChange={(sizeH) => setLayout({ sizeH })}
        value={stackSizing(stack, "h")}
      />
      <span className="stack-controls__field">
        <span className="stack-controls__label">Justify</span>
        <span className="stack-controls__choices">
          {JUSTIFY.map(([value, label, title]) => (
            <Toggle
              key={value}
              label={title}
              onClick={() => setLayout({ justify: value })}
              pressed={justify === value}
            >
              {label}
            </Toggle>
          ))}
        </span>
      </span>
    </fieldset>
  );
}

/** How one item a stack holds is sized in it, written to the stack. */
export function ItemSizeRows({
  holder,
  item,
  onPatchHolder,
}: {
  holder: { config: StackConfig; item: BoardItem };
  item: BoardItem;
  onPatchHolder: (patch: Partial<BoardItem>) => void;
}) {
  const { config } = holder;
  const isText = item.kind === "text" || item.kind === "note";
  const set = (side: keyof ItemSizes, value: ItemSizing) =>
    onPatchHolder({
      config: {
        ...holder.item.config,
        stack: {
          ...config,
          items: {
            ...config.items,
            [item.id]: { ...config.items?.[item.id], [side]: value },
          },
        },
      },
    });
  const all: ItemSizing[] = ["hug", "fill", "fixed"];
  return (
    <fieldset className="stack-controls__row">
      <legend className="stack-controls__heading">In auto layout</legend>
      <SizeRow
        choices={all}
        label="Width"
        onChange={(v) => set("w", v)}
        value={itemSizing(config, item, "w")}
      />
      {isText ? (
        <p className="stack-controls__note">Height always fits the words.</p>
      ) : (
        <SizeRow
          choices={all}
          label="Height"
          onChange={(v) => set("h", v)}
          value={itemSizing(config, item, "h")}
        />
      )}
    </fieldset>
  );
}
