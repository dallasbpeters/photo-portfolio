import { ArrowDownWideNarrow, Plus, Trash2 } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { BrandKitDoc } from "../../config/brandKit";
import { PIN_KINDS } from "../../config/pinKinds";
import {
  PIN_LABELS,
  type ReviewImage,
  type ReviewPin,
} from "../../config/review";
import { MAX_REVIEW_CONCEPTS } from "../../config/reviewConcept";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { PinWcagFields } from "./PinWcagFields";
import { proposalLabelClass } from "./proposalStyles";
import { ReviewPinConcepts } from "./ReviewPinConcepts";
import { ReviewRichField } from "./ReviewRichText";
import { readingOrder } from "./reviewEditing";

/** The note kinds with their labels, so the closed menu shows "Issue", not "issue". */
const KIND_ITEMS = PIN_KINDS.map((k) => ({ label: PIN_LABELS[k], value: k }));

const moved = (ids: string[], id: string, to: number): string[] => {
  const next = ids.filter((other) => other !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
  return next;
};

/**
 * The notes on one screen, numbered as they are on the picture. Selecting a
 * row highlights its pin and the other way round, so a note can be found
 * from either side.
 *
 * A note's number is its place in this list, so reordering the list is how
 * the pins are renumbered. The number is the drag handle — the rows are full
 * of text fields, and a draggable row would steal every text selection — and,
 * focused, it moves with the arrow keys for anyone not dragging.
 */
export function ReviewPinList({
  pins,
  conceptLimit = MAX_REVIEW_CONCEPTS,
  brandDoc,
  image,
  firstNumber,
  selected,
  onAddRecommendation,
  onSelect,
  onUpdate,
  onRemove,
  onReorder,
}: {
  pins: ReviewPin[];
  /** Concept slots available across this screen, after other screens. */
  conceptLimit?: number;
  brandDoc?: BrandKitDoc | null;
  /** The picture, so "top to bottom" can tell a line from the next one. */
  image: ReviewImage | null;
  firstNumber: number;
  selected: string | null;
  onAddRecommendation?: () => void;
  onSelect: (id: string) => void;
  onUpdate: (id: string, next: Partial<ReviewPin>) => void;
  onRemove: (id: string) => void;
  /** The new order, once, when a drag or a key press settles. */
  onReorder: (ids: string[]) => void;
}) {
  const ids = pins.map((pin) => pin.id);
  // While a drag is in flight the list shows this order, and only the drop
  // writes it: one undo step and one save, not one per row crossed.
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  const [grabbed, setGrabbed] = useState<string | null>(null);
  const dragged = useRef<string | null>(null);
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const shown = dragOrder
    ? dragOrder.flatMap((id) => pins.find((pin) => pin.id === id) ?? [])
    : pins;

  // A pin added or removed mid-drag ends the drag rather than fighting it.
  const idKey = ids.join();
  useEffect(() => {
    if (idKey) {
      setDragOrder(null);
    }
  }, [idKey]);

  useEffect(() => {
    if (selected) {
      rowRefs.current
        .get(selected)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selected]);

  const drop = () => {
    if (dragOrder && dragOrder.join() !== ids.join()) {
      onReorder(dragOrder);
    }
    dragged.current = null;
    setGrabbed(null);
    setDragOrder(null);
  };

  const onHandleKey = (e: KeyboardEvent, id: string, index: number) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!by) {
      return;
    }
    e.preventDefault();
    const next = moved(ids, id, index + by);
    if (next.join() !== ids.join()) {
      onReorder(next);
    }
  };

  const inReadingOrder = readingOrder(pins, image);
  const isInOrder = inReadingOrder.join() === ids.join();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        {pins.length > 1 ? (
          <p className="text-sm text-white/60">
            Drag a number to reorder. The pins renumber to match.
          </p>
        ) : (
          <p className="text-sm text-white/60">
            {pins.length === 0 ? "No notes yet." : null}
          </p>
        )}
        <div className="flex items-center gap-2">
          {onAddRecommendation ? (
            <Button onClick={onAddRecommendation} type="button" variant="ghost">
              <Plus size={14} /> Add recommendation
            </Button>
          ) : null}
          {pins.length > 1 ? (
            <Button
              disabled={isInOrder}
              onClick={() => onReorder(inReadingOrder)}
              title="Renumber the notes in the order the pins read down the picture"
              type="button"
              variant="ghost"
            >
              <ArrowDownWideNarrow size={14} />
              Number top to bottom
            </Button>
          ) : null}
        </div>
      </div>
      <ol className="space-y-3">
        {shown.map((pin, i) => (
          // biome-ignore lint/a11y/noNoninteractiveElementInteractions: HTML5 drag needs its handlers on the dragged element; the keyboard path is the arrow keys on the number
          <li
            className={`space-y-2 rounded-md border p-3 ${
              selected === pin.id
                ? "border-white/40 bg-white/4"
                : "border-white/10"
            } ${grabbed === pin.id ? "opacity-50" : ""}`}
            draggable={grabbed === pin.id}
            key={pin.id}
            onDragEnd={drop}
            onDragOver={(e) => {
              // Without preventDefault the browser refuses the drop and
              // animates the row back to where it started.
              e.preventDefault();
              const held = dragged.current;
              if (held && held !== pin.id) {
                setDragOrder((order) =>
                  moved(order ?? ids, held, (order ?? ids).indexOf(pin.id))
                );
              }
            }}
            onDragStart={(e) => {
              dragged.current = pin.id;
              e.dataTransfer.effectAllowed = "move";
              setDragOrder(ids);
            }}
            onDrop={(e) => e.preventDefault()}
            ref={(node) => {
              if (node) {
                rowRefs.current.set(pin.id, node);
              } else {
                rowRefs.current.delete(pin.id);
              }
            }}
          >
            <div className="flex items-center gap-2">
              <button
                aria-label={`Note ${firstNumber + i}. Drag, or press up or down, to move it`}
                className="flex size-7 shrink-0 cursor-grab items-center justify-center rounded-full border border-white/30 font-semibold text-white text-xs active:cursor-grabbing"
                onClick={() => onSelect(pin.id)}
                onKeyDown={(e) => onHandleKey(e, pin.id, i)}
                // Arms the row only while the number is held, so pressing in a
                // text field never starts a drag.
                onPointerDown={() => setGrabbed(pin.id)}
                onPointerUp={() => {
                  if (!dragged.current) {
                    setGrabbed(null);
                  }
                }}
                type="button"
              >
                {firstNumber + i}
              </button>
              <Input
                aria-label={`Note ${firstNumber + i} title`}
                onChange={(e) => onUpdate(pin.id, { title: e.target.value })}
                onFocus={() => onSelect(pin.id)}
                placeholder="What's here"
                size="lg"
                value={pin.title}
              />
              <Select
                items={KIND_ITEMS}
                onValueChange={(value) => {
                  if (value !== null) {
                    onUpdate(pin.id, { kind: value as ReviewPin["kind"] });
                  }
                }}
                value={pin.kind}
              >
                <SelectTrigger
                  aria-label={`Note ${firstNumber + i} kind`}
                  size="lg"
                  width="fit"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIN_KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {PIN_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                aria-label={`Remove note ${firstNumber + i}`}
                onClick={() => onRemove(pin.id)}
                type="button"
                variant="ghost"
              >
                <Trash2 size={14} />
              </Button>
            </div>
            <div className="space-y-1" onFocusCapture={() => onSelect(pin.id)}>
              <p className={proposalLabelClass}>Note</p>
              <ReviewRichField
                ariaLabel={`Note ${firstNumber + i} text`}
                compact
                onChange={(body) => onUpdate(pin.id, { body })}
                value={pin.body}
              />
            </div>
            {pin.kind === "accessibility" ? (
              <PinWcagFields
                label={`note ${firstNumber + i}`}
                onChange={(wcag) => onUpdate(pin.id, { wcag })}
                wcag={pin.wcag}
              />
            ) : null}
            {pin.kind === "recommendation" ||
            (pin.concepts?.length ?? 0) > 0 ? (
              <ReviewPinConcepts
                brandDoc={brandDoc}
                concepts={pin.concepts}
                maxConcepts={Math.max(
                  pin.concepts?.length ?? 0,
                  conceptLimit -
                    pins.reduce(
                      (total, other) =>
                        total +
                        (other.id === pin.id
                          ? 0
                          : (other.concepts?.length ?? 0)),
                      0
                    )
                )}
                onUpdate={onUpdate}
                pinId={pin.id}
              />
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
