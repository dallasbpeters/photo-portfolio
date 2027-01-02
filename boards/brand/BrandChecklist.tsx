import { Component, type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  type BrandDeliverables,
  type ChecklistSource,
  isDeliverablePart,
  type KitPart,
  kitPartsOf,
} from "../../config/checklistSources";
import { shownPosts } from "../../config/guideSocialPosts";
import {
  type AlignedItem,
  alignChecklist,
  type ChecklistItem,
  checklistStatus,
  type ItemStatus,
  toChecklist,
} from "../../config/proposalChecklist";
import { brandDeliverables } from "../../services/brandDeliverables";
import {
  type ProposalRecord,
  type ProposalSummary,
  proposalsApi,
} from "../../services/proposalService";
import { FoldSection } from "../creative/FoldSection";
import { useActiveBrand } from "./ActiveBrand";
import { type ChecklistBoard, ChecklistRow } from "./BrandChecklistRow";
import "./BrandChecklist.css";

export type { ChecklistBoard } from "./BrandChecklistRow";

/**
 * The proposal a brand's work answers to: the accepted one, else the newest.
 * A sub-brand with none of its own answers to its parent's, since one
 * proposal often covers both ("viaskai and Pretext launch").
 */
export const proposalFor = (
  proposals: ProposalSummary[],
  kitId: string,
  parentId?: string | null
): ProposalSummary | null => {
  for (const id of [kitId, parentId]) {
    const mine = id ? proposals.filter((p) => p.brandKitId === id) : [];
    const found = mine.find((p) => p.acceptance) ?? mine[0];
    if (found) {
      return found;
    }
  }
  return null;
};

/**
 * Keeps a fault in the checklist to the checklist. It is a list beside the
 * work, so the board is never what pays for it going wrong: the section says
 * so in a line and the rest of the Brand panel carries on.
 */
class ChecklistGuard extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state: { failed: boolean } = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("The deliverables checklist could not be drawn", error);
  }

  render() {
    return this.state.failed ? (
      <p className="brand-checklist__hint">
        The deliverables checklist could not be shown.
      </p>
    ) : (
      this.props.children
    );
  }
}

/** What the section has to show: the proposal, or why there is none. */
type Loaded =
  | { state: "loading" }
  | { state: "none" }
  | { message: string; state: "failed" }
  | {
      /** Unknown when they could not be read: no deliverable line ticks then. */
      deliverables?: BrandDeliverables;
      proposal: ProposalRecord;
      state: "ready";
    };

/**
 * The proposal for a brand, read once when the brand is chosen.
 *
 * A plain fetch held in this component's own state, not the shared cache:
 * nothing else on the board reads a proposal, so there is nothing to share,
 * and the board has no part in when it loads. Each way of having no list is
 * kept apart, so the section can say which it is.
 */
const useBrandProposal = (kitId: string | null, parentId: string | null) => {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  useEffect(() => {
    setLoaded({ state: "loading" });
    if (!kitId) {
      return;
    }
    let live = true;
    const load = async (): Promise<Loaded> => {
      const summary = proposalFor(await proposalsApi.list(), kitId, parentId);
      if (!summary) {
        return { state: "none" };
      }
      const [proposal, deliverables] = await Promise.all([
        proposalsApi.get(summary.slug),
        brandDeliverables(kitId),
      ]);
      return { deliverables, proposal, state: "ready" };
    };
    load()
      .catch(
        (error): Loaded => ({
          message:
            error instanceof Error ? error.message : "The request failed.",
          state: "failed",
        })
      )
      .then((next) => {
        if (live) {
          setLoaded(next);
        }
      });
    return () => {
      live = false;
    };
  }, [kitId, parentId]);
  return [loaded, setLoaded] as const;
};

/**
 * What the brand's proposal promises, on the board where it gets made: each
 * deliverable and each post type, present or missing.
 *
 * A post type is present once a frame has been given that platform's preview
 * (the Social post menu on a selected frame). Any other line answers to the
 * kit part its words name ("Logo suite" to the logos), or to what it was linked
 * to: a kit part, or the frame on a board where the work was made. Only a line
 * nothing answers is ticked by hand. Only the studio sees this: a client has
 * no proposals to list, and the section stays away.
 */
export function BrandChecklist({ board }: { board?: ChecklistBoard }) {
  return (
    <ChecklistGuard>
      <ChecklistBody board={board} />
    </ChecklistGuard>
  );
}

/**
 * Whether a line may be ticked by hand: only when nothing else answers it, or
 * its guessed part is empty (a hand tick then stands in, and can be taken back).
 */
const tickable = (
  { answer }: ItemStatus,
  parts: ReadonlySet<KitPart>
): boolean =>
  answer.kind === "hand" ||
  (answer.kind === "kit" && answer.guessed && !parts.has(answer.part));

/** The section with a line in place of the list. */
function ChecklistNote({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Deliverables" className="brand-checklist">
      <h4 className="brand-checklist__title">Deliverables</h4>
      <p className="brand-checklist__hint">{children}</p>
    </section>
  );
}

function ChecklistBody({ board }: { board?: ChecklistBoard }) {
  const brand = useActiveBrand();
  const kit = brand?.kit ?? null;
  const studio = Boolean(kit) && !brand?.client;
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useBrandProposal(
    kit && studio ? kit.id : null,
    kit?.parentId ?? null
  );
  if (!(kit && studio) || loaded.state === "loading") {
    return null;
  }
  if (loaded.state === "failed") {
    return (
      <ChecklistNote>
        The proposal could not be read: {loaded.message}
      </ChecklistNote>
    );
  }
  if (loaded.state === "none") {
    return (
      <ChecklistNote>
        No proposal names {kit.name} as its brand kit. Choose it on the
        proposal, under Brand kit.
      </ChecklistNote>
    );
  }
  const { deliverables, proposal } = loaded;

  const option = proposal.acceptance?.option ?? null;
  // The resolved kit, so a sub-brand that follows its parent's palette has
  // one; and the brand's deliverables, so its cards and decks count.
  const parts = kitPartsOf(kit.resolvedDoc, deliverables);
  const status = checklistStatus(
    alignChecklist(proposal.doc, option),
    shownPosts(kit.doc.socialPosts).map((post) => post.platform),
    {
      board: board
        ? { id: board.id, itemIds: new Set(board.frames.map((f) => f.id)) }
        : undefined,
      deliverables: kit.resolvedDoc.deliverables,
      parts,
    }
  );
  const groups = [
    {
      id: "brand-checklist-kit",
      items: status.items.filter(
        (line) =>
          line.answer.kind === "kit" && !isDeliverablePart(line.answer.part)
      ),
      label: "Brand kit",
    },
    {
      id: "brand-checklist-deliverables",
      items: status.items.filter(
        (line) =>
          line.answer.kind === "kit" && isDeliverablePart(line.answer.part)
      ),
      label: "Deliverables",
    },
    {
      id: "brand-checklist-posts",
      items: status.items.filter((line) => line.answer.kind === "posts"),
      label: "Social posts",
    },
    {
      id: "brand-checklist-canvas",
      items: status.items.filter((line) => line.answer.kind === "frame"),
      label: "Canvas frames",
    },
    {
      id: "brand-checklist-other",
      items: status.items.filter((line) => line.answer.kind === "hand"),
      label: "Other items",
    },
  ].filter((group) => group.items.length > 0);
  if (status.items.length === 0) {
    return (
      <ChecklistNote>
        {proposal.title} lists nothing under its option yet.
      </ChecklistNote>
    );
  }

  /** Changes one line against the proposal as it is now, not as it was read. */
  const save = async (
    item: AlignedItem,
    change: Partial<Pick<ChecklistItem, "done" | "source">>
  ) => {
    setBusy(true);
    try {
      const fresh = await proposalsApi.get(proposal.slug);
      const next = alignChecklist(
        fresh.doc,
        fresh.acceptance?.option ?? null
      ).map((line) =>
        line.label === item.label ? { ...line, ...change } : line
      );
      const saved = await proposalsApi.update(proposal.slug, {
        doc: { ...fresh.doc, checklist: toChecklist(next) },
      });
      setLoaded({ deliverables, proposal: saved, state: "ready" });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't save the checklist."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Deliverables" className="brand-checklist">
      <div className="brand-checklist__head">
        <h4 className="brand-checklist__title">Deliverables</h4>
        <span className="brand-checklist__count">
          {status.missing === 0
            ? `All ${status.items.length} here`
            : `${status.missing} missing`}
        </span>
      </div>
      <p className="brand-checklist__source">{proposal.title}</p>
      {groups.map((group) => (
        <FoldSection
          id={group.id}
          key={group.id}
          title={`${group.label} · ${group.items.length}`}
        >
          <ul className="brand-checklist__list">
            {group.items.map((line) => (
              <ChecklistRow
                board={board}
                busy={busy}
                canTick={tickable(line, parts)}
                key={line.item.id}
                onLink={(source: ChecklistSource | undefined) =>
                  void save(line.item, { source })
                }
                onTick={() => void save(line.item, { done: !line.present })}
                status={line}
              />
            ))}
          </ul>
        </FoldSection>
      ))}
      {status.missingPostTypes.length > 0 ? (
        <p className="brand-checklist__hint">
          To make a post type: select a frame, then choose it under Social post.
        </p>
      ) : null}
    </section>
  );
}
