import Link04Icon from "@hugeicons-pro/core-stroke-sharp/Link04Icon";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "../kit/Button";
import { Link } from "../kit/Link";
import { Text } from "../kit/Text";
import { useToast } from "../kit/Toast";
import { ArticleIntake } from "./ArticleIntake";
import { ArticleSearch } from "./ArticleSearch";
import { ArticleText } from "./ArticleText";
import { Glyph } from "./Glyph";
import { LinkDialog } from "./LinkDialog";
import { SourceBadge } from "./Provenance";
import {
  articleSections,
  type PaperPassage,
  type PaperSource,
  paperOrigin,
} from "./paperReview";
import { findLoose, isSuggestion, paperPassagesOf } from "./passages";
import { sourceSearch } from "./retrieveArticle";
import { StageTip } from "./StudyTips";
import type { Paper } from "./studyData";
import {
  approvedFindings,
  type EvidenceLink,
  type StudyState,
  type UpdateStudy,
} from "./useStudy";

/** Shorter selections are a slip of the mouse, not a passage. */
const MIN_SELECTION = 12;
const PARAGRAPH = /\n\s*\n/g;
const TRAILING_STOP = /\.$/;

type MarkKind = "linked" | "suggested";

interface Mark {
  end: number;
  kind: MarkKind;
  passage: PaperPassage;
  start: number;
}

/** A passage that is open in the link dialog. */
interface Active {
  passage: PaperPassage;
  suggestion: boolean;
}

/** Selected text waiting for "Link to a finding", placed under the selection. */
interface Pending {
  left: number;
  passage: PaperPassage;
  top: number;
}

/**
 * The highlights in one section. Linked passages win where they overlap a
 * suggestion: what the reviewer chose outranks what Pretext proposed.
 */
function marksFor(
  section: PaperPassage,
  passages: PaperPassage[],
  linked: Set<string>
): Mark[] {
  const candidates: Mark[] = [];
  if (linked.has(section.id)) {
    candidates.push({
      end: section.text.length,
      kind: "linked",
      passage: section,
      start: 0,
    });
  }
  for (const passage of passages) {
    const inSection =
      passage.sectionId === section.id ||
      passage.id.startsWith(`${section.id}-match-`);
    const isLinked = linked.has(passage.id);
    if (!(inSection && (isLinked || isSuggestion(passage)))) {
      continue;
    }
    const found = findLoose(section.text, passage.text);
    if (found) {
      candidates.push({
        ...found,
        kind: isLinked ? "linked" : "suggested",
        passage,
      });
    }
  }
  candidates.sort(
    (a, b) =>
      Number(a.kind === "suggested") - Number(b.kind === "suggested") ||
      a.start - b.start
  );
  const kept: Mark[] = [];
  for (const mark of candidates) {
    if (kept.every((k) => mark.end <= k.start || mark.start >= k.end)) {
      kept.push(mark);
    }
  }
  return kept.sort((a, b) => a.start - b.start);
}

function paragraphsOf(text: string) {
  const ranges: { end: number; start: number }[] = [];
  let start = 0;
  for (const match of text.matchAll(PARAGRAPH)) {
    ranges.push({ end: match.index, start });
    start = match.index + match[0].length;
  }
  ranges.push({ end: text.length, start });
  return ranges.filter((r) => text.slice(r.start, r.end).trim());
}

/** A section's text as paragraphs, its passages highlighted in place. */
/** Sections whose title runs in with their text ("Abstract: …"), not above it. */
const RUN_IN_HEADING = /^abstract$/i;

function SectionText({
  lead,
  marks,
  text,
}: {
  /** Put before the first paragraph's text: a run-in title. */
  lead?: ReactNode;
  marks: Mark[];
  text: string;
}) {
  return paragraphsOf(text).map((para, index) => {
    const nodes: ReactNode[] = index === 0 && lead ? [lead] : [];
    let at = para.start;
    for (const mark of marks) {
      const start = Math.max(mark.start, para.start);
      const end = Math.min(mark.end, para.end);
      if (end <= start) {
        continue;
      }
      if (start > at) {
        nodes.push(<ArticleText key={at} text={text.slice(at, start)} />);
      }
      const label =
        mark.kind === "linked"
          ? "Linked passage. Click to change its findings"
          : "Suggested by Pretext. Click to confirm or reject";
      nodes.push(
        <mark
          className="full-text__mark"
          data-kind={mark.kind}
          data-passage-id={mark.passage.id}
          key={`${mark.passage.id}-${start}`}
          title={label}
        >
          <ArticleText text={text.slice(start, end)} />
        </mark>
      );
      at = end;
    }
    if (at < para.end) {
      nodes.push(<ArticleText key={at} text={text.slice(at, para.end)} />);
    }
    return (
      <Text
        as="p"
        className="full-text__para"
        key={para.start}
        variant="body-serif"
      >
        {nodes}
      </Text>
    );
  });
}

/** The two highlight colors, and how to make the second. */
function Legend() {
  return (
    <div className="full-text__legend">
      <span className="full-text__key" data-kind="suggested">
        Suggested by Pretext
      </span>
      <span className="full-text__key" data-kind="linked">
        Linked to a finding
      </span>
      <Text as="span" variant="small">
        Select any text to link it to a finding.
      </Text>
    </div>
  );
}

const sectionOf = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(
    "[data-section-id]"
  );

/** Where the paper came from, so unverified text is never mistaken (Vin #158). */
function ProvenanceBadge({
  manual,
  source,
}: {
  manual?: boolean;
  source?: PaperSource;
}) {
  return <SourceBadge source={paperOrigin({ manual }, source)} />;
}

export function Reader({
  onOpenFinding,
  paper,
  state,
  update,
}: {
  onOpenFinding: (findingId: string) => void;
  paper: Paper;
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const body = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const findings = approvedFindings(state);
  const sections = articleSections(paper, state);
  const passages = paperPassagesOf(paper, state);
  const excerpts = passages.filter((p) => !(p.sectionId || isSuggestion(p)));
  const paperLinks = state.links.filter((l) => l.paperId === paper.id);
  const linked = new Set(paperLinks.map((l) => l.passageId));
  const source = state.paperSources[paper.id];
  const citation = [
    source?.journal || paper.journal,
    source?.published || paper.year,
  ]
    .filter(Boolean)
    .join(" · ");
  const labelOf = (id: string) =>
    (findings.find((f) => f.id === id)?.label ?? "a finding").replace(
      TRAILING_STOP,
      ""
    );

  const marks = sections.flatMap((s) =>
    marksFor(s, passages, linked).map((m) => ({ ...m, sectionId: s.id }))
  );
  const marksIn = (sectionId: string) =>
    marks.filter((m) => m.sectionId === sectionId);
  const open = (mark: Mark) =>
    setActive({ passage: mark.passage, suggestion: mark.kind === "suggested" });

  const select = () => {
    const selection = window.getSelection();
    const box = body.current?.getBoundingClientRect();
    const text = selection?.toString().trim() ?? "";
    const from = sectionOf(selection?.anchorNode ?? null);
    const to = sectionOf(selection?.focusNode ?? null);
    const section = sections.find((s) => s.id === from?.dataset.sectionId);
    if (
      !(selection && box && section && from === to) ||
      text.length < MIN_SELECTION
    ) {
      setPending(null);
      return;
    }
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    setPending({
      left: rect.left - box.left + rect.width / 2,
      passage: {
        heading: section.heading,
        id: crypto.randomUUID(),
        sectionId: section.id,
        text,
      },
      top: rect.bottom - box.top + 6,
    });
  };

  // Selecting text and clicking a highlight are handled on the article as a
  // whole; the section buttons are the keyboard route to the same dialog.
  const handlers = useRef({ marks, open, select });
  handlers.current = { marks, open, select };
  useEffect(() => {
    const node = body.current;
    if (!node) {
      return;
    }
    const onSelect = () => handlers.current.select();
    const onClick = (event: MouseEvent) => {
      const id = (event.target as Element | null)?.closest<HTMLElement>(
        "[data-passage-id]"
      )?.dataset.passageId;
      const mark = handlers.current.marks.find((m) => m.passage.id === id);
      if (mark && !window.getSelection()?.toString().trim()) {
        handlers.current.open(mark);
      }
    };
    node.addEventListener("mouseup", onSelect);
    node.addEventListener("keyup", onSelect);
    node.addEventListener("click", onClick);
    return () => {
      node.removeEventListener("mouseup", onSelect);
      node.removeEventListener("keyup", onSelect);
      node.removeEventListener("click", onClick);
    };
  }, []);

  /** Links the passage to exactly the ticked findings, with an undo. */
  const save = (passage: PaperPassage, ticked: string[]) => {
    const current = state.links.filter((l) => l.passageId === passage.id);
    const removed = current.filter((l) => !ticked.includes(l.findingId));
    const added: EvidenceLink[] = ticked
      .filter((id) => !current.some((l) => l.findingId === id))
      .map((findingId) => ({
        findingId,
        id: crypto.randomUUID(),
        paperId: paper.id,
        passageId: passage.id,
      }));
    if (!(added.length || removed.length)) {
      return;
    }
    const isSection = sections.some((s) => s.id === passage.id);
    update((s) => {
      const stored = s.paperPassages[paper.id] ?? paperPassagesOf(paper, s);
      const keep =
        isSection || stored.some((p) => p.id === passage.id)
          ? stored
          : [...stored, passage];
      return {
        ...s,
        links: [
          ...s.links.filter((l) => !removed.some((r) => r.id === l.id)),
          ...added,
        ],
        paperPassages: { ...s.paperPassages, [paper.id]: keep },
      };
    });
    let message = `Passage linked to ${added.length} findings.`;
    if (!added.length) {
      message = "Passage unlinked.";
    } else if (added.length === 1) {
      message = `Passage linked to “${labelOf(added[0].findingId)}”.`;
    }
    toast(message, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          links: [
            ...s.links.filter((l) => !added.some((a) => a.id === l.id)),
            ...removed,
          ],
        })),
    });
  };

  const reject = (passage: PaperPassage) => {
    update((s) => ({
      ...s,
      paperPassages: {
        ...s.paperPassages,
        [paper.id]: (
          s.paperPassages[paper.id] ?? paperPassagesOf(paper, s)
        ).filter((p) => p.id !== passage.id),
      },
    }));
    toast("Suggestion rejected.", {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          paperPassages: {
            ...s.paperPassages,
            [paper.id]: [...(s.paperPassages[paper.id] ?? []), passage],
          },
        })),
    });
  };

  const remove = () => {
    update((s) => ({
      ...s,
      removedReviewPapers: [...new Set([...s.removedReviewPapers, paper.id])],
    }));
    toast("Paper removed from Full Text Review.", {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          removedReviewPapers: s.removedReviewPapers.filter(
            (id) => id !== paper.id
          ),
        })),
    });
  };

  const linkBadges = (ids: string[]) => {
    const findingIds = [
      ...new Set(
        paperLinks
          .filter((l) => ids.includes(l.passageId))
          .map((l) => l.findingId)
      ),
    ];
    return findingIds.length ? (
      <div className="full-text__passage-meta">
        {findingIds.map((id) => (
          <Button
            key={id}
            leadingIcon={<Glyph icon={Link04Icon} />}
            onClick={() => onOpenFinding(id)}
            variant="no-border-text"
          >
            Linked to “{labelOf(id)}”
          </Button>
        ))}
      </div>
    ) : null;
  };

  return (
    <article aria-label="Reader" className="full-text__reader">
      <header className="full-text__reader-head">
        <div className="full-text__actions">
          {Boolean(citation) && <Text variant="small">{citation}</Text>}
          <ProvenanceBadge manual={paper.manual} source={source} />
        </div>
        <Text as="h1" variant="h4">
          {paper.title}
        </Text>
        {Boolean(source?.authors || paper.authors) && (
          <Text>{source?.authors || paper.authors}</Text>
        )}
        <Link href={source?.url ?? sourceSearch(paper.title)} target="_blank">
          {source?.url ? "View source" : "Find source"}
        </Link>
      </header>
      {sections.length ? (
        <>
          <ArticleSearch body={body} />
          <Legend />
          <StageTip id="full-text-highlights">
            Click a yellow passage to confirm or reject Pretext's suggestion.
            Select any other text to link it yourself.
          </StageTip>
        </>
      ) : (
        <ArticleIntake
          onSave={(value) =>
            update((s) => ({
              ...s,
              paperSources: {
                ...s.paperSources,
                [paper.id]: { ...s.paperSources[paper.id], ...value },
              },
            }))
          }
          paper={paper}
        />
      )}
      {!(paper.manual || source?.text) && sections.length > 0 && (
        <Text variant="small">Sample full text</Text>
      )}
      <div className="full-text__body" ref={body}>
        {excerpts.map((p) => (
          <section className="full-text__passage" key={p.id}>
            <div className="full-text__passage-head">
              <Text as="h3" variant="h4">
                {p.heading}
              </Text>
              <Button
                onClick={() => setActive({ passage: p, suggestion: false })}
                variant="no-border-text"
              >
                Link excerpt
              </Button>
            </div>
            <Text
              as="p"
              className="full-text__para"
              data-linked={linked.has(p.id) || undefined}
              variant="body-serif"
            >
              <ArticleText text={p.text} />
            </Text>
            {linkBadges([p.id])}
          </section>
        ))}
        {sections.map((s) => {
          const ids = [
            s.id,
            ...passages.filter((p) => p.sectionId === s.id).map((p) => p.id),
          ];
          const runIn = RUN_IN_HEADING.test(s.heading.trim());
          return (
            <section
              aria-labelledby={`${s.id}-h`}
              className="full-text__passage"
              data-section-id={s.id}
              key={s.id}
            >
              <div className="full-text__passage-head">
                {runIn ? null : (
                  <Text as="h3" id={`${s.id}-h`} variant="h4">
                    {s.heading}
                  </Text>
                )}
                {marksIn(s.id)
                  .filter((m) => m.kind === "suggested")
                  .map((m, n) => (
                    <Button
                      key={m.passage.id}
                      onClick={() => open(m)}
                      variant="no-border-text"
                    >
                      Review suggestion{" "}
                      {marksIn(s.id).filter((x) => x.kind === "suggested")
                        .length > 1
                        ? n + 1
                        : ""}
                    </Button>
                  ))}
                <Button
                  aria-label={`Link the whole of ${s.heading} to a finding`}
                  disabled={!findings.length}
                  onClick={() => setActive({ passage: s, suggestion: false })}
                  variant="no-border-text"
                >
                  Link section
                </Button>
              </div>
              <SectionText
                lead={
                  runIn ? (
                    <strong
                      className="full-text__run-in"
                      id={`${s.id}-h`}
                      key="lead"
                    >
                      {s.heading}:{" "}
                    </strong>
                  ) : undefined
                }
                marks={marksIn(s.id)}
                text={s.text}
              />
              {linkBadges(ids)}
            </section>
          );
        })}
        {pending ? (
          <div
            className="full-text__selection"
            style={{ left: pending.left, top: pending.top }}
          >
            <Button
              disabled={!findings.length}
              leadingIcon={<Glyph icon={Link04Icon} />}
              onClick={() => {
                setActive({ passage: pending.passage, suggestion: false });
                setPending(null);
              }}
              onMouseDown={(event) => event.preventDefault()}
              variant="ghost"
            >
              Link to a finding
            </Button>
          </div>
        ) : null}
      </div>
      <div className="full-text__foot">
        <Button onClick={remove} variant="no-border-danger">
          Remove from Full Text Review
        </Button>
      </div>
      {active ? (
        <LinkDialog
          findings={findings}
          linkedTo={state.links
            .filter((l) => l.passageId === active.passage.id)
            .map((l) => l.findingId)}
          onClose={() => setActive(null)}
          onReject={
            active.suggestion ? () => reject(active.passage) : undefined
          }
          onSave={(ticked) => save(active.passage, ticked)}
          passage={active.passage}
          suggestedFor={active.suggestion ? active.passage.findingIds : []}
        />
      ) : null}
    </article>
  );
}
