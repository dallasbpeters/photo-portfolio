import type {
  ItemSize,
  LayoutItem,
} from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { bumpKey, Choice, Group, Pixels, Row } from "./PageStyleParts";

/**
 * The Style panel's Size and Position groups (PageStylePanel.tsx): how a
 * layer in a stack is sized (Fill, Fit or pixels, with its limits) and
 * where it sits (in the flow, pinned in its group, or sticky).
 */

type Patch = Partial<ReviewConceptElement>;

const SIZE_MODES = [
  { label: "Fill", value: "fill" as const },
  { label: "Fit", value: "fit" as const },
];

function SizeRow({
  label,
  onChange,
  size,
}: {
  label: string;
  onChange: (size: ItemSize | undefined) => void;
  size: ItemSize | undefined;
}) {
  return (
    <Row label={label} set={Boolean(size)}>
      <div className="style-panel__pair">
        <Choice
          label={label}
          onChange={(mode) =>
            onChange(size?.mode === mode ? undefined : { mode })
          }
          options={SIZE_MODES}
          value={
            size?.mode === "fill" || size?.mode === "fit"
              ? size.mode
              : undefined
          }
        />
        <Pixels
          label={label}
          onChange={(value) =>
            onChange(value === undefined ? undefined : { mode: "fixed", value })
          }
          placeholder="Auto"
          value={size?.mode === "fixed" ? size.value : undefined}
        />
      </div>
    </Row>
  );
}

export function SizeGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const item: LayoutItem = element.layoutItem ?? {};
  const set = (patch: Partial<LayoutItem>) => {
    const next = Object.fromEntries(
      Object.entries({ ...item, ...patch }).filter(([, v]) => v !== undefined)
    ) as LayoutItem;
    onChange({ layoutItem: Object.keys(next).length ? next : undefined });
  };
  return (
    <Group
      set={Boolean(
        item.width || item.height || item.maxWidth || item.minHeight
      )}
      title="Size"
    >
      <SizeRow
        label="Width"
        onChange={(width) => set({ width })}
        size={item.width}
      />
      <SizeRow
        label="Height"
        onChange={(height) => set({ height })}
        size={item.height}
      />
      <Row label="Max width" set={item.maxWidth !== undefined}>
        <Pixels
          label="Max width"
          onChange={(maxWidth) => set({ maxWidth })}
          placeholder="None"
          value={item.maxWidth}
        />
      </Row>
      <Row label="Min height" set={item.minHeight !== undefined}>
        <Pixels
          label="Min height"
          onChange={(minHeight) => set({ minHeight })}
          value={item.minHeight}
        />
      </Row>
    </Group>
  );
}

const POSITIONS = [
  { label: "In the flow", value: "relative" as const },
  { label: "Pinned", value: "absolute" as const },
  { label: "Sticky", value: "sticky" as const },
  { label: "Fixed", value: "fixed" as const },
];
const PINS = ["top", "right", "bottom", "left"] as const;
/** A pin may be negative: a layer hung past its group's edge. */
const MAX_PIN = 10_000;

/** Where a layer in a stack sits: in the flow, pinned in its group, sticky. */
export function PositionGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const item: LayoutItem = element.layoutItem ?? {};
  const type = item.position ?? "relative";
  const set = (patch: Partial<LayoutItem>) => {
    const next = Object.fromEntries(
      Object.entries({ ...item, ...patch }).filter(([, v]) => v !== undefined)
    ) as LayoutItem;
    onChange({ layoutItem: Object.keys(next).length ? next : undefined });
  };
  return (
    <Group set={type !== "relative" || Boolean(item.z)} title="Position">
      <Row label="Type" set={type !== "relative"}>
        <Choice
          label="Position type"
          onChange={(position) =>
            set(
              position === "relative"
                ? {
                    bottom: undefined,
                    left: undefined,
                    position: undefined,
                    right: undefined,
                    top: undefined,
                  }
                : { position, top: item.top ?? 0 }
            )
          }
          options={POSITIONS}
          value={type}
        />
      </Row>
      {type === "relative" ? null : (
        <Row label="Pins" set>
          <div className="style-panel__pins">
            {PINS.map((pin) => (
              <input
                aria-label={`Pin ${pin}`}
                key={pin}
                onChange={(e) =>
                  set({
                    [pin]:
                      e.target.value === ""
                        ? undefined
                        : e.target.valueAsNumber,
                  })
                }
                onKeyDown={(e) =>
                  bumpKey(e, (n) => set({ [pin]: n }), -MAX_PIN)
                }
                placeholder="auto"
                step={1}
                title={pin}
                type="number"
                value={item[pin] ?? ""}
              />
            ))}
          </div>
        </Row>
      )}
      <Row label="Z-index" set={Boolean(item.z)}>
        <Pixels
          label="Z-index"
          onChange={(z) => set({ z: z || undefined })}
          unit="z"
          value={item.z}
        />
      </Row>
    </Group>
  );
}
