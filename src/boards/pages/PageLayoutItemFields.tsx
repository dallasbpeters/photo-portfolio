import type {
  ItemPosition,
  ItemSize,
  ItemSizeMode,
  LayoutItem,
} from "../../../config/conceptLayoutItem.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { PageNumber, PageSegmented, PageSelect } from "./PageFields";

const AUTO = "auto";

const SIZE_OPTIONS: { label: string; title: string; value: string }[] = [
  { label: "Auto", title: "Its natural size", value: AUTO },
  { label: "Fit", title: "Hugs what it holds", value: "fit" },
  { label: "Fill", title: "Takes the room left", value: "fill" },
  { label: "px", title: "A fixed size in pixels", value: "fixed" },
  { label: "%", title: "A share of what holds it", value: "relative" },
];

const POSITION_OPTIONS = [
  { label: "In the stack", value: "relative" },
  { label: "Absolute in group", value: "absolute" },
  { label: "Sticky", value: "sticky" },
];

const LIMITS = [
  ["minWidth", "Min W"],
  ["maxWidth", "Max W"],
  ["minHeight", "Min H"],
  ["maxHeight", "Max H"],
] as const;

const OFFSETS = [
  ["top", "Top"],
  ["right", "Right"],
  ["bottom", "Bottom"],
  ["left", "Left"],
] as const;

/** Drops unset keys, so a cleared setting leaves nothing behind. */
const settled = (item: LayoutItem): LayoutItem | undefined => {
  const kept = Object.fromEntries(
    Object.entries(item).filter(([, value]) => value !== undefined)
  ) as LayoutItem;
  return Object.keys(kept).length ? kept : undefined;
};

function SizeField({
  label,
  onChange,
  size,
}: {
  label: string;
  onChange: (size: ItemSize | undefined) => void;
  size: ItemSize | undefined;
}) {
  const measured = size?.mode === "fixed" || size?.mode === "relative";
  return (
    <div className="size-field">
      <PageSegmented
        label={label}
        onChange={(mode) =>
          onChange(
            mode === AUTO
              ? undefined
              : {
                  mode: mode as ItemSizeMode,
                  ...(mode === "fixed" ? { value: size?.value ?? 200 } : {}),
                  ...(mode === "relative" ? { value: 100 } : {}),
                }
          )
        }
        options={SIZE_OPTIONS}
        value={size?.mode ?? AUTO}
      />
      {measured ? (
        <PageNumber
          label={`${label} ${size.mode === "relative" ? "%" : "px"}`}
          max={size.mode === "relative" ? 100 : 12_000}
          min={size.mode === "relative" ? 1 : 0}
          onChange={(value) => onChange({ ...size, value })}
          value={size.value ?? 0}
        />
      ) : null}
    </div>
  );
}

/**
 * A layer's size and position inside its group, Framer style: each axis
 * Auto, Fit, Fill, Fixed or a percent of the group, with limits, and in
 * the stack, pinned in the group, or sticky as the page scrolls.
 */
export function PageLayoutItemFields({
  element,
  onChange,
  sizeOnly = false,
  positionOnly = false,
}: {
  element: ReviewConceptElement;
  onChange: (layoutItem: LayoutItem | undefined) => void;
  /** Width, height and their limits only: an item in a section's flow. */
  sizeOnly?: boolean;
  /**
   * No width or height, nor the limits the Style panel's Size sets (max
   * width, min height): set there (PageStylePanel).
   */
  positionOnly?: boolean;
}) {
  const item = element.layoutItem ?? {};
  const set = (patch: Partial<LayoutItem>) =>
    onChange(settled({ ...item, ...patch }));
  const positioned = item.position && item.position !== "relative";
  return (
    <>
      {positionOnly ? null : (
        <>
          <SizeField
            label="Width"
            onChange={(width) => set({ width })}
            size={item.width}
          />
          <SizeField
            label="Height"
            onChange={(height) => set({ height })}
            size={item.height}
          />
        </>
      )}
      <div className="page-builder__numbers">
        {LIMITS.filter(
          ([key]) =>
            !(positionOnly && (key === "maxWidth" || key === "minHeight"))
        ).map(([key, label]) => (
          <PageNumber
            key={key}
            label={label}
            onChange={(value) => set({ [key]: value || undefined })}
            value={item[key] ?? 0}
          />
        ))}
      </div>
      {sizeOnly ? null : (
        <>
          <PageSelect
            label="Position"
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
                  : {
                      position: position as ItemPosition,
                      top: item.top ?? 0,
                      ...(position === "absolute"
                        ? { left: item.left ?? 0 }
                        : {}),
                    }
              )
            }
            options={POSITION_OPTIONS}
            value={item.position ?? "relative"}
          />
          {positioned ? (
            <div className="page-builder__numbers">
              {OFFSETS.map(([key, label]) => (
                <PageNumber
                  key={key}
                  label={label}
                  min={-12_000}
                  onChange={(value) => set({ [key]: value })}
                  value={item[key] ?? 0}
                />
              ))}
            </div>
          ) : null}
          <PageNumber
            label="Z index"
            max={100}
            min={-100}
            onChange={(z) => set({ z: z || undefined })}
            value={item.z ?? 0}
          />
        </>
      )}
    </>
  );
}
