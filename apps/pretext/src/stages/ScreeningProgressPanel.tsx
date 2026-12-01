import Add01Icon from "@hugeicons-pro/core-stroke-sharp/Add01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import Eraser01Icon from "@hugeicons-pro/core-stroke-sharp/Eraser01Icon";
import FileDownloadIcon from "@hugeicons-pro/core-stroke-sharp/FileDownloadIcon";
import FileValidationIcon from "@hugeicons-pro/core-stroke-sharp/FileValidationIcon";
import { useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Input } from "../kit/Input";
import { Panel } from "../kit/Panel";
import { Tag } from "../kit/Tag";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { go, projectPath } from "../navigation";
import { Glyph } from "./Glyph";
import "./ScreeningProgressPanel.css";
import { Alert } from "../kit/Alert";
import { TopicNotes } from "./TopicNotes";
import {
  exportSearchLog,
  knownPaper,
  paperCatalog,
  setTopicStatuses,
  topicStatuses,
} from "./topicEvidence";
import {
  type StudyState,
  setDone,
  shortlisted,
  type UpdateStudy,
} from "./useStudy";

function AddKnownPaper({
  state,
  update,
  topicId,
}: {
  state: StudyState;
  update: UpdateStudy;
  topicId: string;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [article, setArticle] = useState("");
  const add = () => {
    const name = title.trim();
    if (!name) {
      return;
    }
    const candidate = knownPaper(name, article.trim());
    update((s) => {
      const existing = paperCatalog(s).find(
        (p) => p.title.toLowerCase() === name.toLowerCase()
      );
      const paper = existing ?? candidate;
      const next = setTopicStatuses(s, topicId, {
        ...topicStatuses(s, topicId),
        [paper.id]: "shortlisted",
      });
      return {
        ...next,
        knownPapers: existing ? s.knownPapers : [...s.knownPapers, paper],
        removedReviewPapers: s.removedReviewPapers.filter(
          (id) => id !== paper.id
        ),
      };
    });
    setOpen(false);
  };
  return (
    <Dialog
      footer={
        <>
          <Button onClick={() => setOpen(false)} variant="ghost">
            Cancel
          </Button>
          <Button disabled={!title.trim()} onClick={add}>
            Add to shortlist
          </Button>
        </>
      }
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setTitle("");
          setArticle("");
        }
      }}
      open={open}
      title="Add a known paper"
      trigger={
        <Button leadingIcon={<Glyph icon={Add01Icon} />} variant="ghost">
          Add a known paper
        </Button>
      }
      variant="drawer"
    >
      <Input
        label="Paper title"
        onValueChange={setTitle}
        showLabel
        value={title}
        variant="text-field"
      />
      {!paperCatalog(state).some(
        (p) => p.title.toLowerCase() === title.trim().toLowerCase()
      ) && (
        <Textarea
          className="known-paper__article"
          description={wordCount(article)}
          label="Article text (optional)"
          onValueChange={setArticle}
          placeholder="Paste the article text: abstract, methods, results…"
          showLabel
          value={article}
        />
      )}
    </Dialog>
  );
}

const WORDS = /\S+/g;

/** "1,240 words", or a hint while it is empty. */
const wordCount = (text: string) => {
  const words = text.match(WORDS)?.length ?? 0;
  return words
    ? `${words.toLocaleString()} ${words === 1 ? "word" : "words"}`
    : "Pasted text is used to check the paper against your findings.";
};

export function ScreeningProgressPanel({
  project,
  state,
  update,
  topicId,
  topicName,
  open,
  onOpenChange,
}: {
  project: string;
  state: StudyState;
  update: UpdateStudy;
  topicId: string;
  topicName: string;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const decisions = Object.values(topicStatuses(state, topicId));
  const { toast } = useToast();
  // Clearing keeps what it cleared, so the toast's Undo puts it back.
  const clearEvidence = () => {
    const cleared = topicStatuses(state, topicId);
    update((s) => setTopicStatuses(s, topicId, {}));
    toast("Topic evidence cleared.", {
      actionLabel: "Undo",
      onAction: () =>
        update((s) =>
          setTopicStatuses(s, topicId, {
            ...cleared,
            ...topicStatuses(s, topicId),
          })
        ),
    });
  };
  const count = (status: string) =>
    decisions.filter((value) => value === status).length;
  const pending =
    decisions.length -
    count("shortlisted") -
    count("excluded") -
    count("reviewed");
  const total = shortlisted(state).length;
  return (
    <Panel
      className="study-panel study-panel--right screening-progress"
      // Continue sits in the footer so it stays in view; the header holds
      // only the title.
      footer={
        <div className="study-panel__actions">
          <Button
            onClick={() => {
              if (total) {
                update((s) => setDone(s, 2, true));
              }
              go(projectPath(project, "full-text"));
            }}
            trailingIcon={<Glyph icon={ArrowRight01Icon} />}
            variant={total ? "primary" : "ghost"}
          >
            Continue to Full Text Review
          </Button>
          {total ? null : (
            <Text variant="small">
              Shortlist a paper first, or add one directly in Full Text Review.
            </Text>
          )}
        </div>
      }
      onOpenChange={onOpenChange}
      open={open}
      title="Screening Progress"
      toggleSide="left"
      variant="workspace"
    >
      <div className="screening-progress__sections">
        <section>
          {topicId && topicId !== "project" ? (
            <>
              <Text variant="small">
                Your decisions on the selected finding or topic.
              </Text>
              <Tag variant="shortlisted">
                {count("shortlisted")} shortlisted
              </Tag>
              <Tag variant="excluded">{count("excluded")} excluded</Tag>
              <Tag variant="not-reviewed">{pending} unreviewed</Tag>
            </>
          ) : (
            <Text variant="small">
              Progress appears once you select a Key finding or topic.
            </Text>
          )}
        </section>
        <section>
          <Text as="h3" variant="section-heading">
            Full Text Review
          </Text>
          <Text className="screening-progress__total" variant="small">
            <Glyph icon={FileValidationIcon} /> {total} unique project{" "}
            {total === 1 ? "paper" : "papers"} shortlisted
          </Text>
          {total === 0 && (
            <Alert variant="info">
              No papers are shortlisted. You can still add a paper directly in
              Full Text Review.
            </Alert>
          )}
        </section>
        <section>
          <Text as="h3" variant="section-heading">
            Add Evidence
          </Text>
          <Text variant="small">
            Can’t find a paper? Add it directly to this topic’s shortlist.
          </Text>
          <AddKnownPaper state={state} topicId={topicId} update={update} />
        </section>
        {topicId && topicId !== "project" ? (
          <section>
            <Text as="h3" variant="section-heading">
              Notes and history
            </Text>
            <TopicNotes
              key={topicId}
              project={project}
              state={state}
              topicId={topicId}
              topicName={topicName}
            />
          </section>
        ) : null}
        <section>
          <Text as="h3" variant="section-heading">
            Records
          </Text>
          <Button
            disabled={!state.searchLog.length}
            leadingIcon={<Glyph icon={FileDownloadIcon} />}
            onClick={() => exportSearchLog(state.searchLog)}
            title={
              state.searchLog.length
                ? "A CSV of every search across findings and topics: database, date, query and record counts"
                : "Nothing to export until a search has run"
            }
            variant="no-border-text"
          >
            Export search log (CSV)
          </Button>
        </section>
        <section>
          <Text as="h3" variant="section-heading">
            Start Again
          </Text>
          <Dialog
            confirmLabel="Clear evidence"
            description={topicName}
            onConfirm={clearEvidence}
            title="Clear evidence for this topic?"
            trigger={
              <Button
                disabled={!decisions.length}
                leadingIcon={<Glyph icon={Eraser01Icon} />}
                variant="ghost-danger"
              >
                Clear topic evidence
              </Button>
            }
          />
        </section>
      </div>
    </Panel>
  );
}
