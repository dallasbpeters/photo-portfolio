import { Check, Link2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type ChecklistSource,
  DELIVERABLE_PARTS,
  isDeliverablePart,
  KIT_PARTS,
  type KitPart,
} from "../../../config/checklistSources.js";
import type {
  AlignedItem,
  ItemStatus,
} from "../../../config/proposalChecklist.js";

/** A frame on the board in view, as the checklist names it. */
export interface ChecklistFrame {
  id: string;
  label: string;
}

/**
 * The board the Brand panel is open on, for linking a line to a frame. Absent
 * where there is no board (the creative editor): lines link to the kit only.
 */
export interface ChecklistBoard {
  frames: ChecklistFrame[];
  id: string;
  /** The frame selected now, the one "Link to the selected frame" takes. */
  selectedFrame: ChecklistFrame | null;
}

/** The tick, or the empty box it goes in. */
export function Mark({ present }: { present: boolean }) {
  return (
    <span
      aria-hidden
      className={
        present
          ? "brand-checklist__mark brand-checklist__mark--present"
          : "brand-checklist__mark"
      }
    >
      {present ? <Check size={10} strokeWidth={3} /> : null}
    </span>
  );
}

function Missing({ present }: { present: boolean }) {
  return present ? null : (
    <span className="brand-checklist__missing">Missing</span>
  );
}

/** One line under the label: what the line answers to, when it is not a tick. */
function Via({
  board,
  status,
}: {
  board?: ChecklistBoard;
  status: ItemStatus;
}) {
  const { answer, item, present } = status;
  if (answer.kind === "kit") {
    const part = KIT_PARTS[answer.part];
    const where = isDeliverablePart(answer.part)
      ? "Brand deliverables"
      : "Brand kit";
    return (
      <p className="brand-checklist__via">
        {present
          ? `${where}: ${part}`
          : `No ${part} in the ${where.toLowerCase()} yet`}
      </p>
    );
  }
  if (answer.kind !== "frame" || item.source?.kind !== "frame") {
    return null;
  }
  const { boardId } = item.source;
  const name = answer.label || "Untitled frame";
  if (!present) {
    return (
      <p className="brand-checklist__via">
        The linked frame, {name}, was removed
      </p>
    );
  }
  const elsewhere = board?.id !== boardId;
  return (
    <p className="brand-checklist__via">
      Frame: {name}
      {elsewhere ? " (on another board)" : ""}
    </p>
  );
}

const KIT_ONLY = (Object.keys(KIT_PARTS) as KitPart[]).filter(
  (part) => !isDeliverablePart(part)
);

/** One heading of parts in the link menu, the linked one ticked. */
function PartGroup({
  current,
  label,
  onLink,
  parts,
}: {
  current: ChecklistSource | undefined;
  label: string;
  onLink: (source: ChecklistSource) => void;
  parts: readonly KitPart[];
}) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{label}</DropdownMenuLabel>
      {parts.map((part) => (
        <DropdownMenuItem
          key={part}
          onClick={() => onLink({ kind: "kit", part })}
        >
          {KIT_PARTS[part]}
          {current?.kind === "kit" && current.part === part ? (
            <Check
              aria-label="Linked"
              className="brand-checklist__linked"
              size={12}
            />
          ) : null}
        </DropdownMenuItem>
      ))}
    </DropdownMenuGroup>
  );
}

/**
 * The menu that links a line to a deliverable, a kit part, a frame, or a
 * tick by hand.
 */
function LinkMenu({
  board,
  busy,
  item,
  onLink,
}: {
  board?: ChecklistBoard;
  busy: boolean;
  item: AlignedItem;
  onLink: (source: ChecklistSource | undefined) => void;
}) {
  const selected = board?.selectedFrame ?? null;
  const current = item.source;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Link "${item.label}"`}
        disabled={busy}
        look="checklistLink"
        title="Link this line to a deliverable, the brand kit, or a frame"
      >
        <Link2 aria-hidden size={12} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <PartGroup
          current={current}
          label="Brand deliverables"
          onLink={onLink}
          parts={DELIVERABLE_PARTS}
        />
        <DropdownMenuSeparator />
        <PartGroup
          current={current}
          label="Brand kit"
          onLink={onLink}
          parts={KIT_ONLY}
        />
        {board ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Frame on this board</DropdownMenuLabel>
              <DropdownMenuItem
                disabled={!selected}
                onClick={() =>
                  selected &&
                  onLink({
                    boardId: board.id,
                    itemId: selected.id,
                    kind: "frame",
                    label: selected.label,
                  })
                }
              >
                {selected
                  ? `Link to ${selected.label || "the selected frame"}`
                  : "Select a frame on the board first"}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onLink({ kind: "manual" })}>
          Tick it by hand
        </DropdownMenuItem>
        {current ? (
          <DropdownMenuItem onClick={() => onLink(undefined)}>
            Remove the link
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * One promised line: its tick, what it answers to, and the menu to link it.
 * A line is ticked by hand only when nothing else answers it.
 */
export function ChecklistRow({
  board,
  busy,
  canTick,
  onLink,
  onTick,
  status,
}: {
  board?: ChecklistBoard;
  busy: boolean;
  canTick: boolean;
  onLink: (source: ChecklistSource | undefined) => void;
  onTick: () => void;
  status: ItemStatus;
}) {
  const { item, postTypes, present } = status;
  return (
    <li>
      <div className="brand-checklist__line">
        {canTick ? (
          <button
            aria-pressed={present}
            className="brand-checklist__row brand-checklist__row--tick"
            disabled={busy}
            onClick={onTick}
            title={present ? "Mark as missing" : "Mark as here"}
            type="button"
          >
            <Mark present={present} />
            <span className="brand-checklist__label">{item.label}</span>
            <Missing present={present} />
          </button>
        ) : (
          <div className="brand-checklist__row">
            <Mark present={present} />
            <span className="brand-checklist__label">{item.label}</span>
            <Missing present={present} />
          </div>
        )}
        {postTypes.length > 0 ? null : (
          <LinkMenu board={board} busy={busy} item={item} onLink={onLink} />
        )}
      </div>
      <Via board={board} status={status} />
      {postTypes.length > 0 ? (
        <ul className="brand-checklist__types">
          {postTypes.map((type) => (
            <li className="brand-checklist__row" key={type.platform}>
              <Mark present={type.present} />
              <span className="brand-checklist__label">{type.label}</span>
              <Missing present={type.present} />
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
