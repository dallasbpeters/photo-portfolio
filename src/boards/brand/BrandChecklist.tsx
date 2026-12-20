import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type AlignedItem,
  alignChecklist,
  checklistStatus,
  toChecklist,
} from "../../../config/proposalChecklist.js";
import {
  type ProposalSummary,
  proposalsApi,
} from "../../services/proposalService";
import { useActiveBrand } from "./ActiveBrand";
import "./BrandChecklist.css";

/** The proposal a brand's work answers to: the accepted one, else the newest. */
export const proposalFor = (
  proposals: ProposalSummary[],
  kitId: string
): ProposalSummary | null => {
  const mine = proposals.filter((p) => p.brandKitId === kitId);
  return mine.find((p) => p.acceptance) ?? mine[0] ?? null;
};

/** The tick, or the empty box it goes in. */
function Mark({ present }: { present: boolean }) {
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

/**
 * What the brand's proposal promises, on the board where it gets made: each
 * deliverable and each post type, present or missing.
 *
 * A post type is present once a frame has been given that platform's preview
 * (the Social post menu on a selected frame). A line with no post types is
 * ticked here by hand. Only the studio sees this: a client has no proposals
 * to list, and the section stays away.
 */
export function BrandChecklist() {
  const brand = useActiveBrand();
  const kit = brand?.kit ?? null;
  const studio = Boolean(kit) && !brand?.client;
  const [busy, setBusy] = useState(false);
  const { data: proposals } = useSWR(
    studio ? "proposals" : null,
    () => proposalsApi.list(),
    { shouldRetryOnError: false }
  );
  const summary = kit && proposals ? proposalFor(proposals, kit.id) : null;
  const { data: proposal, mutate } = useSWR(
    summary ? ["proposal", summary.slug] : null,
    () => proposalsApi.get((summary as ProposalSummary).slug)
  );
  if (!(kit && proposal)) {
    return null;
  }

  const option = proposal.acceptance?.option ?? null;
  const status = checklistStatus(
    alignChecklist(proposal.doc, option),
    kit.doc.socialPosts.map((post) => post.platform)
  );
  if (status.items.length === 0) {
    return null;
  }

  /** Ticks a line against the proposal as it is now, not as it was read. */
  const tick = async (item: AlignedItem) => {
    setBusy(true);
    try {
      const fresh = await proposalsApi.get(proposal.slug);
      const next = alignChecklist(
        fresh.doc,
        fresh.acceptance?.option ?? null
      ).map((line) =>
        line.label === item.label ? { ...line, done: !item.done } : line
      );
      const saved = await proposalsApi.update(proposal.slug, {
        doc: { ...fresh.doc, checklist: toChecklist(next) },
      });
      await mutate(saved, { revalidate: false });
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
      <ul className="brand-checklist__list">
        {status.items.map(({ item, postTypes, present }) => (
          <li key={item.id}>
            {postTypes.length > 0 ? (
              <div className="brand-checklist__row">
                <Mark present={present} />
                <span className="brand-checklist__label">{item.label}</span>
                {present ? null : (
                  <span className="brand-checklist__missing">Missing</span>
                )}
              </div>
            ) : (
              <button
                aria-pressed={present}
                className="brand-checklist__row brand-checklist__row--tick"
                disabled={busy}
                onClick={() => void tick(item)}
                title={present ? "Mark as missing" : "Mark as here"}
                type="button"
              >
                <Mark present={present} />
                <span className="brand-checklist__label">{item.label}</span>
                {present ? null : (
                  <span className="brand-checklist__missing">Missing</span>
                )}
              </button>
            )}
            {postTypes.length > 0 ? (
              <ul className="brand-checklist__types">
                {postTypes.map((type) => (
                  <li className="brand-checklist__row" key={type.platform}>
                    <Mark present={type.present} />
                    <span className="brand-checklist__label">{type.label}</span>
                    {type.present ? null : (
                      <span className="brand-checklist__missing">Missing</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
      {status.missingPostTypes.length > 0 ? (
        <p className="brand-checklist__hint">
          To make a post type: select a frame, then choose it under Social post.
        </p>
      ) : null}
    </section>
  );
}
