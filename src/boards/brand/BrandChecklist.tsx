import { Check } from "lucide-react";
import { Component, type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  type AlignedItem,
  alignChecklist,
  checklistStatus,
  toChecklist,
} from "../../../config/proposalChecklist.js";
import {
  type ProposalRecord,
  type ProposalSummary,
  proposalsApi,
} from "../../services/proposalService";
import { useActiveBrand } from "./ActiveBrand";
import "./BrandChecklist.css";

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
  | { proposal: ProposalRecord; state: "ready" };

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
      return summary
        ? { proposal: await proposalsApi.get(summary.slug), state: "ready" }
        : { state: "none" };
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
 * (the Social post menu on a selected frame). A line with no post types is
 * ticked here by hand. Only the studio sees this: a client has no proposals
 * to list, and the section stays away.
 */
export function BrandChecklist() {
  return (
    <ChecklistGuard>
      <ChecklistBody />
    </ChecklistGuard>
  );
}

/** The section with a line in place of the list. */
function ChecklistNote({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Deliverables" className="brand-checklist">
      <h4 className="brand-checklist__title">Deliverables</h4>
      <p className="brand-checklist__hint">{children}</p>
    </section>
  );
}

function ChecklistBody() {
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
  const { proposal } = loaded;

  const option = proposal.acceptance?.option ?? null;
  const status = checklistStatus(
    alignChecklist(proposal.doc, option),
    kit.doc.socialPosts.map((post) => post.platform)
  );
  if (status.items.length === 0) {
    return (
      <ChecklistNote>
        {proposal.title} lists nothing under its option yet.
      </ChecklistNote>
    );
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
      setLoaded({ proposal: saved, state: "ready" });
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
