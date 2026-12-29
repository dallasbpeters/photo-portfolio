import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { BoardItem } from "../../types";
import {
  currentChoiceOf,
  currentSizeOf,
  resizeDocument,
  sizeGroupsFor,
  TURN,
} from "./resizeDocument";

const CURRENT = "current";

/**
 * The document's size in the editor title, as a menu: pick another size, or
 * turn it sideways, and the design is laid out again at that size. Undo
 * from the message puts it back.
 */
export function DocumentSize({
  frame,
  items,
  onChange,
}: {
  frame: BoardItem;
  items: BoardItem[];
  onChange: (next: BoardItem[]) => void;
}) {
  const now = currentSizeOf(frame);
  const choice = currentChoiceOf(frame);
  const pick = (value: string) => {
    const before = items;
    const out = resizeDocument(items, frame, value);
    if (!out) {
      return;
    }
    onChange(out.items);
    toast.success(
      `Resized to ${out.size.label} · ${out.size.w}×${out.size.h}`,
      {
        action: { label: "Undo", onClick: () => onChange(before) },
      }
    );
  };
  return (
    <Select
      onValueChange={(value) => {
        if (typeof value === "string" && value !== CURRENT) {
          pick(value);
        }
      }}
      value={choice?.id ?? CURRENT}
    >
      <SelectTrigger aria-label="Document size" size="sm" tone="board">
        <SelectValue>
          {choice ? `${choice.label} · ` : ""}
          {now.w}×{now.h}px
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {choice ? null : (
          <SelectItem value={CURRENT}>
            Now · {now.w}×{now.h}px
          </SelectItem>
        )}
        <SelectItem value={TURN}>
          Turn sideways · {now.h}×{now.w}px
        </SelectItem>
        <SelectSeparator />
        {sizeGroupsFor(frame).map(({ group, sizes }) => (
          <SelectGroup key={group}>
            <SelectLabel>{group}</SelectLabel>
            {sizes.map((size) => (
              <SelectItem key={size.id} value={size.id}>
                {size.label} · {size.w}×{size.h}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
