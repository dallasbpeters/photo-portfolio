import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import {
  isDeliverablePart,
  KIT_PARTS,
  type KitPart,
  kitPartsOf,
} from "../../config/checklistSources";
import {
  GUIDE_PLATFORMS,
  type GuidePlatform,
} from "../../config/guideSocialPosts";
import { shownPosts } from "../../config/guideSocialPosts";
import { newItemId, type ProposalDoc } from "../../config/proposal";
import {
  type AlignedItem,
  alignChecklist,
  checklistStatus,
  type LineAnswer,
  toChecklist,
} from "../../config/proposalChecklist";
import { brandDeliverables } from "../../services/brandDeliverables";
import { brandKitsApi } from "../../services/brandKitService";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import "./ProposalChecklist.css";

const PLATFORMS = Object.keys(GUIDE_PLATFORMS) as GuidePlatform[];

/** "2 of 7 missing", or that nothing is. */
const summaryOf = (missing: number, total: number): string => {
  if (total === 0) {
    return "The chosen option lists nothing yet";
  }
  return missing === 0 ? `All ${total} here` : `${missing} of ${total} missing`;
};

/**
 * The proposal's checklist: every line the chosen option promises, ticked or
 * not, and the post types a social line is made of.
 *
 * The lines are read from the option itself, so editing what the option
 * includes edits this list. A line with post types cannot be ticked: it is
 * here when the brand has a post for each one, which is what the canvas
 * shows too.
 */
/**
 * Ticked by hand only when nothing else answers the line: the kit part its
 * words name, or what it was linked to on the canvas.
 */
const tickableByHand = (
  answer: LineAnswer,
  parts: ReadonlySet<KitPart> | undefined
): boolean =>
  answer.kind === "hand" ||
  (answer.kind === "kit" && answer.guessed && !parts?.has(answer.part));

/** Where a line's answer came from, or null when it was ticked by hand. */
const viaText = (answer: LineAnswer): string | null => {
  if (answer.kind === "kit") {
    const where = isDeliverablePart(answer.part) ? "Deliverables" : "Brand kit";
    return `${where}: ${KIT_PARTS[answer.part]}`;
  }
  if (answer.kind === "frame") {
    return `Frame: ${answer.label || "Untitled frame"}`;
  }
  return null;
};

export function ProposalChecklist({
  acceptedOption,
  doc,
  kitId,
  onChange,
  titleClass,
}: {
  /** The option the client took, once they have. */
  acceptedOption: string | null;
  doc: ProposalDoc;
  /** The proposal's brand kit: where its posts are counted. */
  kitId: string | null;
  onChange: (patch: Partial<ProposalDoc>) => void;
  /** The section heading's class, shared with the editor's other sections. */
  titleClass: string;
}) {
  const [line, setLine] = useState("");
  const { data: kit } = useSWR(kitId ? ["kit", kitId] : null, () =>
    brandKitsApi.get(kitId as string)
  );
  const items = alignChecklist(doc, acceptedOption);
  const { data: deliverables } = useSWR(
    kitId ? ["kit-deliverables", kitId] : null,
    () => brandDeliverables(kitId as string)
  );
  const parts = kit ? kitPartsOf(kit.resolvedDoc, deliverables) : undefined;
  const status = checklistStatus(
    items,
    shownPosts(kit?.doc.socialPosts ?? []).map((post) => post.platform),
    { deliverables: kit?.resolvedDoc.deliverables, parts }
  );

  const write = (next: AlignedItem[]) =>
    onChange({ checklist: toChecklist(next) });
  const update = (id: string, patch: Partial<AlignedItem>) =>
    write(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const addLine = () => {
    const label = line.trim();
    if (!label) {
      return;
    }
    write([
      ...items,
      {
        done: false,
        fromProposal: false,
        id: newItemId(),
        label,
        postTypes: [],
      },
    ]);
    setLine("");
  };

  return (
    <section className="proposal-checklist">
      <div className="proposal-checklist__head">
        <h3 className={titleClass}>Checklist</h3>
        <p className="proposal-checklist__summary">
          {summaryOf(status.missing, status.items.length)}
        </p>
      </div>

      <ul className="proposal-checklist__list">
        {status.items.map(({ answer, item, postTypes, present }) => {
          const free = PLATFORMS.filter((p) => !item.postTypes.includes(p));
          const byHand = tickableByHand(answer, parts);
          const via = viaText(answer);
          return (
            <li className="proposal-checklist__item" key={item.id}>
              <div className="proposal-checklist__row">
                <Checkbox
                  aria-label={item.label}
                  checked={present}
                  disabled={!byHand}
                  onChange={(e) => update(item.id, { done: e.target.checked })}
                />
                <span className="proposal-checklist__label">{item.label}</span>
                {via ? (
                  <span className="proposal-checklist__via">{via}</span>
                ) : null}
                <span
                  className={
                    present
                      ? "proposal-checklist__state"
                      : "proposal-checklist__state proposal-checklist__state--missing"
                  }
                >
                  {present ? "Here" : "Missing"}
                </span>
                {free.length > 0 ? (
                  <Select
                    onValueChange={(value) => {
                      if (value) {
                        update(item.id, {
                          postTypes: [
                            ...item.postTypes,
                            value as GuidePlatform,
                          ],
                        });
                      }
                    }}
                    value={null}
                  >
                    <SelectTrigger
                      aria-label={`Add a post type to ${item.label}`}
                      size="sm"
                      width="fit"
                    >
                      <SelectValue placeholder="Add post type" />
                    </SelectTrigger>
                    <SelectContent>
                      {free.map((platform) => (
                        <SelectItem key={platform} value={platform}>
                          {GUIDE_PLATFORMS[platform]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                {item.fromProposal ? null : (
                  <Button
                    aria-label={`Remove ${item.label}`}
                    onClick={() => write(items.filter((i) => i.id !== item.id))}
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 size={14} />
                  </Button>
                )}
              </div>
              {postTypes.length > 0 ? (
                <ul className="proposal-checklist__types">
                  {postTypes.map((type) => (
                    <li
                      className="proposal-checklist__type"
                      key={type.platform}
                    >
                      <span className="proposal-checklist__label">
                        {type.label}
                      </span>
                      <span
                        className={
                          type.present
                            ? "proposal-checklist__state"
                            : "proposal-checklist__state proposal-checklist__state--missing"
                        }
                      >
                        {type.present ? "Here" : "Missing"}
                      </span>
                      <button
                        aria-label={`Remove ${type.label} from ${item.label}`}
                        className="proposal-checklist__drop"
                        onClick={() =>
                          update(item.id, {
                            postTypes: item.postTypes.filter(
                              (p) => p !== type.platform
                            ),
                          })
                        }
                        type="button"
                      >
                        <X size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>

      {kitId ? null : (
        <p className="proposal-checklist__note">
          Choose a brand kit above. Post types are counted from its posts.
        </p>
      )}

      <form
        className="proposal-checklist__add"
        onSubmit={(e) => {
          e.preventDefault();
          addLine();
        }}
      >
        <Input
          aria-label="A line the proposal does not name"
          onChange={(e) => setLine(e.target.value)}
          placeholder="Add a line of your own"
          value={line}
        />
        <Button disabled={!line.trim()} type="submit" variant="ghost">
          <Plus size={14} /> Add line
        </Button>
      </form>
    </section>
  );
}
