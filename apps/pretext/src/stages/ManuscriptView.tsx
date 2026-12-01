import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Edit02Icon from "@hugeicons-pro/core-stroke-sharp/Edit02Icon";
import NoteEditIcon from "@hugeicons-pro/core-stroke-sharp/NoteEditIcon";
import { useEffect, useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Link } from "../kit/Link";
import { RichTextEditor, toEditorHtml } from "../kit/RichTextEditor";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { citedPapers, type DraftView } from "./DraftingPanels";
import { Glyph } from "./Glyph";
import { markGenerated, SectionProvenance } from "./Provenance";
import { SkeletonRows } from "./StageParts";
import { withSourceRecord } from "./sourceUpdates";
import {
  aiDrafts,
  contributionRoleOptions,
  DRAFTED_WORDS,
  manuscriptSections,
  type SectionId,
  wordCount,
} from "./studyData";
import {
  approvedFindings,
  reviewPapers,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";
import "./ManuscriptView.css";

/**
 * The Full manuscript: the saved draft read through in manuscript order, as
 * Pretext shows it. Each section says its status and word count; an empty
 * one offers Start writing and Generate now. A thesis chapter opens with the
 * Statement of Contribution and closes with the AI Use Statement, both
 * assembled rather than written.
 */

const AI_MS = 900;

interface SectionStatus {
  /** Why Generate now is unavailable, or null when it can run. */
  blocker: string | null;
  label: string;
  /** The blocker is fixed in Thesis Context, so the note links there. */
  needsThesis: boolean;
}

const interpretationsOf = (state: StudyState) =>
  approvedFindings(state)
    .map((f) => state.interpretations[f.id])
    .filter(Boolean);

export const sectionStatus = (
  state: StudyState,
  id: SectionId
): SectionStatus => {
  const needsThesis = state.setup.contributionRoles.length === 0;
  const thesisNote = needsThesis
    ? "Tick at least one contribution role in Thesis Context to generate this chapter."
    : null;
  const words = wordCount(state.sections[id]);
  // A section with text says how far it has got; the blockers below only
  // stop a section from being generated.
  if (words) {
    return {
      blocker: null,
      label: words >= DRAFTED_WORDS ? "Drafted" : "In progress",
      needsThesis,
    };
  }
  if (
    id === "summary" &&
    !(state.sections.results && state.sections.discussion)
  ) {
    return {
      blocker:
        thesisNote ??
        "The Chapter Summary needs the Results and Discussion drafted first.",
      label: "Waiting for dependencies",
      needsThesis,
    };
  }
  if (id === "discussion" && interpretationsOf(state).length === 0) {
    return {
      blocker:
        thesisNote ??
        "The Discussion needs a Key finding with an approved Interpretation.",
      label: "Needs an approved Interpretation",
      needsThesis,
    };
  }
  if (needsThesis) {
    return { blocker: thesisNote, label: "Needs Thesis Context", needsThesis };
  }
  return { blocker: null, label: "Ready to generate", needsThesis };
};

/** "a, b and c"; with `separator` "; " for items that hold commas. */
const joinList = (parts: string[], separator = ", ") => {
  if (parts.length < 2) {
    return parts[0] ?? "";
  }
  const glue = separator === ", " ? " and " : "; and ";
  return `${parts.slice(0, -1).join(separator)}${glue}${parts.at(-1)}`;
};

/** Built from the roles ticked in Thesis Context, never assumed. */
function ContributionStatement({ state }: { state: StudyState }) {
  const { contributionNote, contributionRoles } = state.setup;
  const roles = contributionRoleOptions
    .filter((r) => contributionRoles.includes(r.value))
    .map((r) => r.label.toLowerCase());
  return (
    <section className="manuscript__statement">
      <Text as="h3" variant="h3">
        Statement of Contribution
      </Text>
      <Text variant="body-serif">
        {roles.length
          ? `The author ${joinList(roles)}. ${contributionNote}`.trim()
          : "No contribution roles ticked yet. This statement is built from the roles you tick in Thesis Context."}
      </Text>
    </section>
  );
}

/** Built from what the project's stages record, near the end of the draft. */
function AiUseStatement({ state }: { state: StudyState }) {
  const steps = [
    state.done[0] ? "summarising the study context" : null,
    state.done[1] ? "drafting findings from the result tables" : null,
    state.done[2]
      ? "proposing background topics; building literature searches; screening search results"
      : null,
    state.links.length
      ? "selecting full-text passages and drafting interpretations"
      : null,
    state.backgroundTopics.some((t) => t.accepted)
      ? "synthesising the background literature"
      : null,
  ].filter((step): step is string => step !== null);
  return (
    <section className="manuscript__statement">
      <Text as="h3" variant="h3">
        AI Use Statement
      </Text>
      <Text variant="body-serif">
        {steps.length
          ? `AI-assisted writing tools were used in preparing this chapter for: ${joinList(steps, "; ")}. The author reviewed and approved all findings and interpretations included in this chapter.`
          : "No AI-assisted steps are recorded for this chapter yet."}
      </Text>
    </section>
  );
}

function ManuscriptReferences({ state }: { state: StudyState }) {
  const cited = citedPapers(state);
  const list = reviewPapers(state).filter((p) => cited.includes(p.id));
  return (
    <section className="manuscript__statement" id="manuscript-references">
      <Text as="h3" variant="h3">
        References
      </Text>
      {list.length ? (
        <ol className="manuscript__references">
          {list.map((p) => (
            <li key={p.id}>
              <Text variant="body-serif">
                {p.authors} ({p.year ?? "n.d."}). {p.title}.{" "}
                <em>{p.journal}</em>.
              </Text>
            </li>
          ))}
        </ol>
      ) : (
        <Text variant="small">
          No cited references yet. They are built from the citations the draft
          uses.
        </Text>
      )}
    </section>
  );
}

const savedTime = new Intl.DateTimeFormat(undefined, {
  hour: "2-digit",
  minute: "2-digit",
});

interface SectionProps {
  editing: boolean;
  history: string[];
  id: SectionId;
  number: number;
  onStartWriting: () => void;
  onView: (view: DraftView) => void;
  /** Keeps the text a change replaces, for History. */
  remember: (id: SectionId, text: string) => void;
  state: StudyState;
  title: string;
  update: UpdateStudy;
}

/** Save state, Rework, History and where the section stands, in one row. */
function SectionMeta({
  blocker,
  label,
  onRework,
  onToggleHistory,
  savedAt,
  showHistory,
  words,
}: {
  blocker: string | null;
  label: string;
  /** Present once the section has text and nothing else is under way. */
  onRework?: () => void;
  onToggleHistory: () => void;
  savedAt: string | null;
  showHistory: boolean;
  words: number;
}) {
  return (
    <div className="manuscript__meta">
      <Text aria-live="polite" as="span" variant="small">
        {savedAt ? `Saved · ${savedAt}` : "Saved automatically"}
      </Text>
      {onRework ? (
        <Button
          disabled={blocker !== null}
          leadingIcon={<Glyph icon={NoteEditIcon} />}
          onClick={onRework}
          title={blocker ?? "Write a new version of this section"}
          variant="ghost"
        >
          Rework section
        </Button>
      ) : null}
      <Button
        aria-expanded={showHistory}
        onClick={onToggleHistory}
        variant="no-border-text"
      >
        History
      </Button>
      <Text as="span" variant="small">
        {label}
      </Text>
      <Text as="span" className="manuscript__count" variant="small">
        {words} words
      </Text>
    </div>
  );
}

function ManuscriptSection({
  editing,
  history,
  id,
  number,
  onStartWriting,
  onView,
  remember,
  state,
  title,
  update,
}: SectionProps) {
  const { toast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [proposal, setProposal] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const text = state.sections[id] ?? "";
  const words = wordCount(text);
  const status = sectionStatus(state, id);
  const set = (value: string) => {
    update((s) => ({ ...s, sections: { ...s.sections, [id]: value } }));
    setSavedAt(savedTime.format(new Date()));
  };

  useEffect(() => {
    if (!generating) {
      return;
    }
    const timer = window.setTimeout(() => {
      setGenerating(false);
      setProposal(aiDrafts[id]);
    }, AI_MS);
    return () => window.clearTimeout(timer);
  }, [generating, id]);

  const accept = () => {
    if (proposal === null) {
      return;
    }
    const previous = text;
    if (previous) {
      remember(id, previous);
    }
    set(proposal);
    // A reworked section is written from today's sources: its updates clear.
    update((s) => withSourceRecord(markGenerated(s, id), id));
    setProposal(null);
    // A rework that disappoints is one step to reverse, not a trip to History.
    toast(
      previous
        ? `${title} reworked. Check it against your findings.`
        : `${title} accepted. Check it against your findings.`,
      previous ? { actionLabel: "Undo", onAction: () => set(previous) } : {}
    );
  };

  const interpretations = interpretationsOf(state);
  let body = (
    <div className="manuscript__empty">
      <Text variant="body-serif">No draft content yet.</Text>
    </div>
  );
  if (generating) {
    body = <SkeletonRows label={`Generating ${title}`} rows={3} />;
  } else if (proposal !== null) {
    body = (
      <div className="manuscript__proposal">
        <Text as="h4" variant="section-heading">
          Review generated section
        </Text>
        <RichTextEditor
          label={`Proposed ${title}`}
          onValueChange={setProposal}
          showLabel
          value={proposal}
        />
        <div className="drafting__actions">
          <Button onClick={() => setProposal(null)} variant="ghost">
            Discard proposal
          </Button>
          <Button onClick={accept}>Accept new content</Button>
        </div>
      </div>
    );
  } else if (editing) {
    body = (
      <div className="manuscript__edit">
        <RichTextEditor
          description={`${words} words · a section counts as drafted at ${DRAFTED_WORDS}`}
          id={`manuscript-text-${id}`}
          label={title}
          onValueChange={set}
          placeholder={`Write the ${title.toLowerCase()}…`}
          value={text}
        />
        {id === "discussion" ? (
          <div className="drafting__actions">
            <Button
              disabled={!interpretations.length}
              leadingIcon={<Glyph icon={NoteEditIcon} />}
              onClick={() => {
                set(
                  [
                    toEditorHtml(text),
                    ...interpretations.map((i) => toEditorHtml(i ?? "")),
                  ]
                    .filter(Boolean)
                    .join("")
                );
                toast(
                  `${interpretations.length} interpretation(s) inserted from Full Text Review.`
                );
              }}
              variant="no-border"
            >
              Insert interpretations
            </Button>
          </div>
        ) : null}
      </div>
    );
  } else if (text) {
    body = (
      <RichTextEditor
        className="manuscript__prose"
        editable={false}
        label={title}
        value={text}
      />
    );
  }

  const empty = !(text || generating || proposal !== null || editing);
  return (
    <section className="manuscript__section" id={`manuscript-${id}`}>
      <div className="manuscript__section-head">
        <Text as="h3" variant="h3">
          {number}. {title}
        </Text>
        <SectionProvenance id={id} state={state} />
        {empty ? (
          <div className="drafting__actions">
            <Button onClick={onStartWriting} variant="no-border-text">
              Start writing
            </Button>
            <Button
              disabled={status.blocker !== null}
              onClick={() => setGenerating(true)}
              title={status.blocker ?? undefined}
              variant="no-border-text"
            >
              Generate now
            </Button>
          </div>
        ) : null}
      </div>
      <SectionMeta
        blocker={status.blocker}
        label={status.label}
        onRework={
          text && !(generating || proposal !== null || editing)
            ? () => setGenerating(true)
            : undefined
        }
        onToggleHistory={() => setShowHistory((open) => !open)}
        savedAt={savedAt}
        showHistory={showHistory}
        words={words}
      />
      {showHistory ? (
        <div className="manuscript__history">
          {history.length ? (
            history.map((earlier, i) => (
              <div className="manuscript__history-row" key={earlier}>
                <Text variant="small">
                  Version {history.length - i}: {earlier.slice(0, 120)}
                  {earlier.length > 120 ? "…" : ""}
                </Text>
                <Button
                  onClick={() => {
                    remember(id, text);
                    set(earlier);
                    toast(`${title} restored to an earlier version.`);
                  }}
                  variant="no-border-text"
                >
                  Restore
                </Button>
              </div>
            ))
          ) : (
            <Text variant="small">No earlier versions of this section.</Text>
          )}
        </div>
      ) : null}
      {status.blocker && empty ? (
        <div className="manuscript__note">
          <Text variant="small">{status.blocker}</Text>
          {status.needsThesis ? (
            <Link
              href="#thesis-context"
              onClick={(e) => {
                e.preventDefault();
                onView("setup");
              }}
            >
              Go to Thesis Context
            </Link>
          ) : null}
        </div>
      ) : null}
      {body}
    </section>
  );
}

export function ManuscriptView({
  focus,
  onView,
  state,
  update,
}: {
  /** The section chosen in the left panel, scrolled to. */
  focus: SectionId | "references";
  onView: (view: DraftView) => void;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState<Partial<Record<SectionId, string[]>>>(
    {}
  );
  const remember = (id: SectionId, text: string) =>
    setHistory((h) => ({ ...h, [id]: [text, ...(h[id] ?? [])] }));
  const complete = manuscriptSections.every((m) => state.sections[m.id]);

  useEffect(() => {
    document
      .getElementById(`manuscript-${focus}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus]);

  const startWriting = (id: SectionId) => {
    setEditing(true);
    window.requestAnimationFrame(() =>
      document.getElementById(`manuscript-text-${id}`)?.focus()
    );
  };

  return (
    <div className="manuscript">
      <header className="manuscript__head">
        <div>
          <Text as="h2" variant="h2">
            Full manuscript
          </Text>
          <Text variant="lead">
            Read the current saved draft continuously in manuscript order.
          </Text>
        </div>
        <div className="drafting__actions manuscript__head-actions">
          <Button
            leadingIcon={<Glyph icon={Edit02Icon} />}
            onClick={() => setEditing((on) => !on)}
            variant="ghost"
          >
            {editing ? "Done editing" : "Edit manuscript"}
          </Button>
          <Dialog
            confirmLabel="Start editorial pass"
            description="One editorial pass over the whole manuscript for clarity, cohesion and concision. You compare the result before anything changes."
            onConfirm={() =>
              toast("Editorial pass finished. Nothing needed changing.")
            }
            title="Check and Draft"
            trigger={
              <Button
                disabled={!complete}
                leadingIcon={<Glyph icon={AiMagicIcon} />}
                title={complete ? undefined : "Every section needs text first."}
                variant="ghost"
              >
                Check and Draft
              </Button>
            }
          >
            <Textarea
              label="Guidance (optional)"
              placeholder="Reduce repetition and use consistent terminology."
              rows={3}
              showLabel
            />
          </Dialog>
        </div>
      </header>
      <div className="manuscript__page">
        <ContributionStatement state={state} />
        {manuscriptSections.map((m, i) => (
          <ManuscriptSection
            editing={editing}
            history={history[m.id] ?? []}
            id={m.id}
            key={m.id}
            number={i + 1}
            onStartWriting={() => startWriting(m.id)}
            onView={onView}
            remember={remember}
            state={state}
            title={m.title}
            update={update}
          />
        ))}
        <AiUseStatement state={state} />
        <ManuscriptReferences state={state} />
      </div>
    </div>
  );
}
