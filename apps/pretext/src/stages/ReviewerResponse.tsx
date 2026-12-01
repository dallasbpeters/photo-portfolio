import { useEffect, useState } from "react";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Input } from "../kit/Input";
import { Select } from "../kit/Select";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import posthog from "../posthog";
import { downloadText } from "./downloadText";
import {
  CATEGORY_LABELS,
  changesBySection,
  compileLetter,
  extractComments,
  included,
  MAX_COMMENTS,
  MAX_LETTERS,
  newLetter,
  newRound,
  readyForLetter,
  SAMPLE_LETTER,
  sectionOptions,
  sectionTitle,
  triage,
  typedComment,
} from "./reviewRound";
import {
  type ReviewCategory,
  type ReviewComment,
  type ReviewRound,
  type StudyState,
  setDone,
  type UpdateStudy,
} from "./useStudy";
import "./ReviewerResponse.css";

const categoryOptions = (
  Object.entries(CATEGORY_LABELS) as [ReviewCategory, string][]
).map(([value, label]) => ({ label, value }));

/** Fields whose change withdraws an approval and dates the letter. */
const REVIEWED_FIELDS: (keyof ReviewComment)[] = [
  "reply",
  "change",
  "category",
];

/** Sent by the Status panel's Begin Reviewer Response. */
export const BEGIN_REVIEW_EVENT = "pretext:begin-review";
// Set when the request comes before the form is on screen (e.g. from Setup).
let beginPending = false;

/** Opens the start form, switching the Drafting view to it if needed. */
export function beginReviewerResponse() {
  beginPending = true;
  window.dispatchEvent(new Event(BEGIN_REVIEW_EVENT));
}

function StartRound({
  number,
  onStart,
}: {
  number: number;
  onStart: (title: string, notes: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  // The Status panel's Begin Reviewer Response opens this form.
  useEffect(() => {
    const begin = () => {
      beginPending = false;
      setOpen(true);
      requestAnimationFrame(() =>
        document
          .getElementById("reviewer-response-start")
          ?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    };
    if (beginPending) {
      begin();
    }
    window.addEventListener(BEGIN_REVIEW_EVENT, begin);
    return () => window.removeEventListener(BEGIN_REVIEW_EVENT, begin);
  }, []);
  if (!open) {
    return (
      <Card id="reviewer-response-start" title="Reviews received?">
        <Text>
          Add the reviewer letters, triage and reply to each comment, and
          Pretext compiles your approved replies into a response letter. The
          submitted version is kept as the record of what was reviewed.
        </Text>
        <div className="stage-actions stage-actions--start">
          <Button onClick={() => setOpen(true)}>Begin Reviewer Response</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card id="reviewer-response-start" title={`Start round ${number}`}>
      <form
        className="review__form"
        onSubmit={(event) => {
          event.preventDefault();
          onStart(title.trim(), notes.trim());
        }}
      >
        <Input
          description="The response letter uses it on its Manuscript line."
          label="Manuscript title as submitted"
          onValueChange={setTitle}
          showLabel
          value={title}
          variant="text-field"
        />
        <Textarea
          label="Notes (optional)"
          onValueChange={setNotes}
          rows={2}
          showLabel
          value={notes}
        />
        <div className="stage-actions stage-actions--start">
          <Button type="submit">{`Start round ${number}`}</Button>
          <Button onClick={() => setOpen(false)} variant="ghost">
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Letters({
  round,
  onChange,
}: {
  round: ReviewRound;
  onChange: (round: ReviewRound) => void;
}) {
  const [pasting, setPasting] = useState(false);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const full = round.letters.length >= MAX_LETTERS;
  const add = (letterName: string, letterText: string) => {
    onChange({
      ...round,
      letters: [...round.letters, newLetter(letterName, letterText)],
    });
    setPasting(false);
    setName("");
    setText("");
  };
  return (
    <section aria-labelledby="review-letters" className="review__step">
      <Text as="h3" id="review-letters" variant="h4">
        Reviewer letters
      </Text>
      <Text variant="small">
        Add every decision letter this version received, up to {MAX_LETTERS}.
        Scanned letters and margin notes aren’t read; paste those comments in.
      </Text>
      {round.letters.map((letter) => (
        <Card key={letter.id}>
          <div className="review__row">
            <Text variant="body">{letter.name}</Text>
            {round.confirmed ? null : (
              <Button
                onClick={() =>
                  onChange({
                    ...round,
                    comments: round.comments.filter(
                      (c) => c.letterId !== letter.id
                    ),
                    letters: round.letters.filter((l) => l.id !== letter.id),
                  })
                }
                variant="no-border-text"
              >
                Remove
              </Button>
            )}
          </div>
          <Text className="review__excerpt" variant="small">
            {letter.text.slice(0, 160)}
            {letter.text.length > 160 ? "…" : ""}
          </Text>
        </Card>
      ))}
      {pasting ? (
        <Card title="Paste a letter">
          <form
            className="review__form"
            onSubmit={(event) => {
              event.preventDefault();
              if (text.trim()) {
                add(name.trim() || `Letter ${round.letters.length + 1}`, text);
              }
            }}
          >
            <Input
              label="Letter name"
              onValueChange={setName}
              placeholder={`Letter ${round.letters.length + 1}`}
              showLabel
              value={name}
              variant="text-field"
            />
            <Textarea
              description="Start each reviewer’s part with a line such as “Reviewer 1”, and number their points."
              label="Letter text"
              onValueChange={setText}
              rows={8}
              showLabel
              value={text}
            />
            <div className="stage-actions stage-actions--start">
              <Button disabled={!text.trim()} type="submit">
                Add letter
              </Button>
              <Button onClick={() => setPasting(false)} variant="ghost">
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      {round.confirmed || pasting ? null : (
        <div className="stage-actions stage-actions--start">
          <Button disabled={full} onClick={() => setPasting(true)}>
            Paste a letter
          </Button>
          {round.letters.length ? null : (
            <Button
              onClick={() => add("Decision letter", SAMPLE_LETTER)}
              variant="ghost"
            >
              Use the sample letter
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function ExtractedComments({
  round,
  onChange,
}: {
  round: ReviewRound;
  onChange: (round: ReviewRound) => void;
}) {
  const extracted = round.comments.length > 0;
  const set = (id: string, patch: Partial<ReviewComment>) =>
    onChange({
      ...round,
      comments: round.comments.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  return (
    <section aria-labelledby="review-extract" className="review__step">
      <Text as="h3" id="review-extract" variant="h4">
        Extract comments
      </Text>
      <div className="stage-actions stage-actions--start">
        <Button
          disabled={!round.letters.length}
          onClick={() =>
            onChange({
              ...round,
              comments: [
                ...extractComments(round.letters),
                ...round.comments.filter((c) => c.typed),
              ].slice(0, MAX_COMMENTS),
            })
          }
          variant={extracted ? "ghost" : "primary"}
        >
          {extracted ? "Re-extract comments" : "Extract comments"}
        </Button>
      </div>
      {extracted ? (
        <Text variant="small">
          Check each comment against its letter, especially its section: a
          comment filed under the wrong section is triaged against the wrong
          text. Re-extracting discards edits to extracted comments.
        </Text>
      ) : null}
      {round.comments.map((c, index) => (
        <Card key={c.id} title={`Comment ${index + 1}`}>
          <div className="review__form">
            <Textarea
              label="Comment"
              onValueChange={(text) => set(c.id, { text })}
              rows={3}
              showLabel
              value={c.text}
            />
            <div className="review__pair">
              <Input
                label="Reviewer"
                onValueChange={(reviewer) => set(c.id, { reviewer })}
                showLabel
                value={c.reviewer}
                variant="text-field"
              />
              <Select
                label="Section"
                onValueChange={(section) => set(c.id, { section })}
                options={sectionOptions}
                showLabel
                value={c.section}
              />
            </div>
            <div>
              <Button
                onClick={() =>
                  onChange({
                    ...round,
                    comments: round.comments.filter((x) => x.id !== c.id),
                  })
                }
                variant="no-border-text"
              >
                Remove
              </Button>
            </div>
          </div>
        </Card>
      ))}
      {extracted ? (
        <div className="stage-actions stage-actions--start">
          <Button
            disabled={round.comments.length >= MAX_COMMENTS}
            onClick={() =>
              onChange({
                ...round,
                comments: [
                  ...round.comments,
                  typedComment(round.letters[0]?.id ?? ""),
                ],
              })
            }
            variant="ghost"
          >
            Add a comment
          </Button>
          <Button
            disabled={!round.comments.some((c) => c.text.trim())}
            onClick={() =>
              onChange({
                ...round,
                comments: round.comments.filter((c) => c.text.trim()),
                confirmed: true,
              })
            }
          >
            Confirm comments and start triage
          </Button>
        </div>
      ) : null}
      {extracted ? (
        <Text variant="small">
          Confirming is final: afterwards comments can’t be added, edited, or
          removed, only left out of the letter.
        </Text>
      ) : null}
    </section>
  );
}

function CommentStatus({ comment }: { comment: ReviewComment }) {
  if (comment.omitted) {
    return <Badge variant="paused">Left out</Badge>;
  }
  if (comment.approved) {
    return <Badge variant="success">Approved</Badge>;
  }
  if (comment.category) {
    return <Badge variant="info">{CATEGORY_LABELS[comment.category]}</Badge>;
  }
  return <Badge variant="optional">Not triaged</Badge>;
}

function Triage({
  round,
  state,
  onComment,
}: {
  round: ReviewRound;
  state: StudyState;
  onComment: (id: string, patch: Partial<ReviewComment>) => void;
}) {
  const [selected, setSelected] = useState(round.comments[0]?.id ?? "");
  const comment =
    round.comments.find((c) => c.id === selected) ?? round.comments[0];
  const index = round.comments.indexOf(comment);
  const done = included(round).filter((c) => c.approved).length;
  if (!comment) {
    return null;
  }
  const draft = () => {
    onComment(comment.id, {
      ...triage(comment, state),
      previousReply: comment.reply || undefined,
    });
    posthog.capture("reviewer_comment_triaged");
  };
  return (
    <section aria-labelledby="review-triage" className="review__step">
      <div className="review__row">
        <Text as="h3" id="review-triage" variant="h4">
          Triage and replies
        </Text>
        <Badge variant="info">{`${done} of ${included(round).length} replies approved`}</Badge>
      </div>
      <div className="review__triage">
        <ol aria-label="Comments" className="review__list">
          {round.comments.map((c, i) => (
            <li key={c.id}>
              <button
                aria-current={c.id === comment.id ? "true" : undefined}
                className="review__list-item"
                onClick={() => setSelected(c.id)}
                type="button"
              >
                <span className="review__list-head">
                  <span>{`${i + 1}. ${c.reviewer}`}</span>
                  <CommentStatus comment={c} />
                </span>
                <span className="review__list-text">{c.text}</span>
              </button>
            </li>
          ))}
        </ol>
        <Card
          className="review__detail"
          footer={
            <div className="stage-actions stage-actions--start">
              <Button
                disabled={comment.omitted || !comment.reply.trim()}
                onClick={() =>
                  onComment(comment.id, { approved: !comment.approved })
                }
                variant={comment.approved ? "ghost" : "positive"}
              >
                {comment.approved ? "Approved: withdraw" : "Approve reply"}
              </Button>
              <Button
                onClick={() =>
                  onComment(comment.id, {
                    approved: false,
                    omitted: !comment.omitted,
                  })
                }
                variant="ghost"
              >
                {comment.omitted ? "Include in letter" : "Leave out of letter"}
              </Button>
              {index < round.comments.length - 1 ? (
                <Button
                  onClick={() => setSelected(round.comments[index + 1].id)}
                  variant="no-border-text"
                >
                  Next comment
                </Button>
              ) : null}
            </div>
          }
          title={`Comment ${index + 1} · ${comment.reviewer} · ${sectionTitle(comment.section)}`}
        >
          <Text className="review__quote">{comment.text}</Text>
          <Textarea
            description="Optional. Your position, for example “We disagree: the analysis was prespecified in the SAP.”"
            label="Guidance for rework"
            onValueChange={(guidance) => onComment(comment.id, { guidance })}
            rows={2}
            showLabel
            value={comment.guidance}
          />
          <div className="stage-actions stage-actions--start">
            <Button onClick={draft} variant="ghost">
              {comment.category
                ? "Rework with my guidance"
                : "Triage and draft reply"}
            </Button>
            {comment.previousReply ? (
              <Button
                onClick={() =>
                  onComment(comment.id, {
                    previousReply: undefined,
                    reply: comment.previousReply ?? "",
                  })
                }
                variant="no-border-text"
              >
                Restore my previous reply
              </Button>
            ) : null}
          </div>
          <Select
            label="Category"
            onValueChange={(category) =>
              onComment(comment.id, { category: category as ReviewCategory })
            }
            options={categoryOptions}
            placeholder="Set category"
            showLabel
            value={comment.category ?? null}
          />
          <Textarea
            label="Reply"
            onValueChange={(reply) => onComment(comment.id, { reply })}
            rows={5}
            showLabel
            value={comment.reply}
          />
          {comment.sources.length ? (
            <Text variant="small">
              {`Drafted from: ${comment.sources.join("; ")}`}
            </Text>
          ) : null}
          <Textarea
            description="Internal: never printed in the letter. It becomes the rework guidance for this section."
            label="Manuscript change"
            onValueChange={(change) => onComment(comment.id, { change })}
            rows={2}
            showLabel
            value={comment.change}
          />
        </Card>
      </div>
    </section>
  );
}

function ResponseLetter({
  round,
  onChange,
  onApply,
}: {
  round: ReviewRound;
  onChange: (round: ReviewRound) => void;
  onApply: () => void;
}) {
  const ready = readyForLetter(round);
  const generate = () => {
    onChange({ ...round, letter: compileLetter(round), letterStale: false });
    posthog.capture("response_letter_generated");
  };
  const changes = changesBySection(round);
  return (
    <section aria-labelledby="review-letter" className="review__step">
      <Text as="h3" id="review-letter" variant="h4">
        Response letter
      </Text>
      {round.letter ? null : (
        <Text variant="small">
          {ready
            ? "Every reply in the letter is approved."
            : "Approve a reply for every comment in the letter, or leave it out, to generate the letter."}
        </Text>
      )}
      {round.letterStale ? (
        <Text role="status" variant="small">
          A reply changed after the letter was generated. Regenerate it before
          exporting.
        </Text>
      ) : null}
      <div className="stage-actions stage-actions--start">
        <Button disabled={!ready} onClick={generate}>
          {round.letter ? "Regenerate" : "Generate response letter"}
        </Button>
        {round.letter ? (
          <Button
            disabled={round.letterStale}
            onClick={() =>
              downloadText(
                `response-letter-round-${round.number}.txt`,
                round.letter ?? ""
              )
            }
            variant="ghost"
          >
            Export letter
          </Button>
        ) : null}
      </div>
      {round.letter ? (
        <Card>
          <pre className="review__letter">{round.letter}</pre>
        </Card>
      ) : null}
      {round.letter ? (
        <Card
          footer={
            <div className="stage-actions stage-actions--start">
              <Button disabled={!changes.length} onClick={onApply}>
                Apply changes in Manuscript Drafting
              </Button>
            </div>
          }
          title="Manuscript changes to apply"
        >
          {changes.length ? (
            <ul className="review__changes">
              {changes.map(({ section, changes: list }) => (
                <li key={section.value}>
                  <Text variant="label">{section.label}</Text>
                  <ul>
                    {list.map((c) => (
                      <li key={c.id}>
                        <Text variant="small">{c.change}</Text>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <Text>No approved reply carries a change note.</Text>
          )}
        </Card>
      ) : null}
    </section>
  );
}

/** The changes a round asks for, shown above the Plan once it is applied. */
export function ReviewChanges({ round }: { round: ReviewRound }) {
  const changes = changesBySection(round);
  if (!(round.letter && changes.length)) {
    return null;
  }
  return (
    <Card title={`Reviewer changes from round ${round.number}`}>
      <Text variant="small">
        Rework each section below with these notes as guidance, then approve the
        revised manuscript for export.
      </Text>
      <ul className="review__changes">
        {changes.map(({ section, changes: list }) => (
          <li key={section.value}>
            <Text variant="label">{section.label}</Text>
            <ul>
              {list.map((c) => (
                <li key={c.id}>
                  <Text variant="small">{c.change}</Text>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * Reviewer Response, after the manuscript is submitted: start a round, add
 * the letters, extract and confirm comments, triage and approve replies,
 * then compile the response letter and the manuscript changes.
 */
export function ReviewerResponse({
  state,
  update,
}: {
  state: StudyState;
  update: UpdateStudy;
}) {
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const round = state.review;
  const setRound = (next: ReviewRound | undefined) =>
    update((s) => ({ ...s, review: next }));
  if (!round) {
    return (
      <StartRound
        number={1}
        onStart={(title, notes) => {
          setRound(newRound(1, title, notes));
          posthog.capture("review_round_started");
          toast("Round 1 started. The submitted version is locked.");
        }}
      />
    );
  }
  const onComment = (id: string, patch: Partial<ReviewComment>) =>
    update((s) => {
      if (!s.review) {
        return s;
      }
      const withdraws = REVIEWED_FIELDS.some((key) => key in patch);
      return {
        ...s,
        review: {
          ...s.review,
          comments: s.review.comments.map((c) =>
            c.id === id
              ? { ...c, ...(withdraws ? { approved: false } : {}), ...patch }
              : c
          ),
          letterStale: Boolean(s.review.letter),
        },
      };
    });
  return (
    <section aria-labelledby="review-title" className="review">
      <header className="review__head">
        <Text as="h2" id="review-title" variant="h3">
          {`Reviewer Response · Round ${round.number}`}
        </Text>
        <Text variant="small">
          {round.title
            ? `Manuscript: ${round.title}. `
            : "No manuscript title yet: the letter will have no Manuscript line. "}
          The submitted version is locked as the record of what was reviewed.
        </Text>
      </header>
      <Letters onChange={setRound} round={round} />
      {round.confirmed ? null : (
        <ExtractedComments onChange={setRound} round={round} />
      )}
      {round.confirmed ? (
        <Triage onComment={onComment} round={round} state={state} />
      ) : null}
      {round.confirmed ? (
        <ResponseLetter
          onApply={() => {
            update((s) => ({ ...setDone(s, 4, false), submitted: false }));
            toast("Revised copy open. The changes are listed above the Plan.");
          }}
          onChange={setRound}
          round={round}
        />
      ) : null}
      <div className="review__delete">
        {confirmDelete ? (
          <>
            <Text variant="small">
              This deletes the round’s letters, comments, replies, and letter.
              It can’t be undone.
            </Text>
            <div className="stage-actions stage-actions--start">
              <Button
                onClick={() => {
                  setRound(undefined);
                  setConfirmDelete(false);
                  toast(`Round ${round.number} deleted.`);
                }}
                variant="ghost-danger"
              >
                Delete round
              </Button>
              <Button onClick={() => setConfirmDelete(false)} variant="ghost">
                Keep round
              </Button>
            </div>
          </>
        ) : (
          <Button
            onClick={() => setConfirmDelete(true)}
            variant="no-border-text"
          >
            Delete this round
          </Button>
        )}
      </div>
    </section>
  );
}
