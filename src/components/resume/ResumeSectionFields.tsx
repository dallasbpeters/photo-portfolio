import { HugeiconsIcon } from "@hugeicons/react";
import ArrowDown01Icon from "@hugeicons-pro/core-stroke-standard/ArrowDown01Icon";
import ArrowUp01Icon from "@hugeicons-pro/core-stroke-standard/ArrowUp01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import { Plus } from "lucide-react";
import {
  blankItem,
  MAX_ITEMS,
  type ResumeItem,
  type ResumeSection,
} from "../../../config/resumePage";
import { Button } from "../ui/button";
import { ResumeText, ResumeTextArea } from "./ResumeControls";

/** Moves the entry at `index` by one place, up (-1) or down (1). */
export const moved = <T,>(list: T[], index: number, by: -1 | 1): T[] => {
  const to = index + by;
  if (to < 0 || to >= list.length) {
    return list;
  }
  const next = [...list];
  [next[index], next[to]] = [next[to] as T, next[index] as T];
  return next;
};

export function ResumeOrderButtons({
  index,
  label,
  length,
  onMove,
  onRemove,
}: {
  index: number;
  label: string;
  length: number;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <span className="resume-order">
      <Button
        aria-label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <HugeiconsIcon icon={ArrowUp01Icon} size={14} />
      </Button>
      <Button
        aria-label={`Move ${label} down`}
        disabled={index === length - 1}
        onClick={() => onMove(1)}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} />
      </Button>
      <Button
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        size="icon-xs"
        tone="danger"
        type="button"
        variant="ghost"
      >
        <HugeiconsIcon icon={Delete02Icon} size={14} />
      </Button>
    </span>
  );
}

/** The fields one item has, by the kind of section it is in. */
function ItemFields({
  item,
  kind,
  onChange,
}: {
  item: ResumeItem;
  kind: ResumeSection["kind"];
  onChange: (item: ResumeItem) => void;
}) {
  const set = (key: keyof ResumeItem) => (value: string) =>
    onChange({ ...item, [key]: value });

  if (kind === "skills") {
    return (
      <>
        <ResumeText
          label="Group"
          onChange={set("title")}
          placeholder="Design"
          value={item.title}
          wide
        />
        <ResumeTextArea
          hint="Separate skills with commas."
          label="Skills"
          onChange={set("detail")}
          placeholder="Interaction design, Prototyping, Research"
          rows={2}
          value={item.detail}
        />
      </>
    );
  }

  if (kind === "list") {
    return (
      <>
        <ResumeText label="Name" onChange={set("title")} value={item.title} />
        <ResumeText
          label="Detail"
          onChange={set("org")}
          placeholder="Issuer, level or note"
          value={item.org}
        />
        <ResumeText label="Date" onChange={set("end")} value={item.end} />
      </>
    );
  }

  return (
    <>
      <ResumeText label="Title" onChange={set("title")} value={item.title} />
      <ResumeText label="Organization" onChange={set("org")} value={item.org} />
      <ResumeText label="Place" onChange={set("place")} value={item.place} />
      <div className="resume-group__pair">
        <ResumeText label="From" onChange={set("start")} value={item.start} />
        <ResumeText
          label="To"
          onChange={set("end")}
          placeholder="Now"
          value={item.end}
        />
      </div>
      <ResumeTextArea
        hint="One line per bullet."
        label="Highlights"
        onChange={set("detail")}
        value={item.detail}
      />
    </>
  );
}

const ITEM_WORD: Record<ResumeSection["kind"], string> = {
  entries: "entry",
  list: "line",
  skills: "skill group",
  text: "",
};

/** A section's own words: its text, or its items, each movable. */
export function ResumeSectionFields({
  onChange,
  section,
}: {
  onChange: (section: ResumeSection) => void;
  section: ResumeSection;
}) {
  if (section.kind === "text") {
    return (
      <ResumeTextArea
        hint="A blank line starts a new paragraph."
        label="Text"
        onChange={(text) => onChange({ ...section, text })}
        rows={5}
        value={section.text}
      />
    );
  }

  const word = ITEM_WORD[section.kind];
  const setItems = (items: ResumeItem[]) => onChange({ ...section, items });

  return (
    <div className="resume-items">
      {section.items.map((item, index) => (
        <div className="resume-item" key={item.id}>
          <div className="resume-item__head">
            <span className="resume-item__name">
              {item.title || `New ${word}`}
            </span>
            <ResumeOrderButtons
              index={index}
              label={item.title || word}
              length={section.items.length}
              onMove={(by) => setItems(moved(section.items, index, by))}
              onRemove={() =>
                setItems(section.items.filter((i) => i.id !== item.id))
              }
            />
          </div>
          <div className="resume-item__fields">
            <ItemFields
              item={item}
              kind={section.kind}
              onChange={(next) =>
                setItems(
                  section.items.map((i) => (i.id === item.id ? next : i))
                )
              }
            />
          </div>
        </div>
      ))}
      {section.items.length < MAX_ITEMS ? (
        <Button
          onClick={() => setItems([...section.items, blankItem()])}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Plus size={14} />
          Add {word}
        </Button>
      ) : null}
    </div>
  );
}
