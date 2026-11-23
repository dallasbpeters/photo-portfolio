import ArrowLeft01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowLeft01Icon";
import ArrowRight01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowRight01Icon";
import CheckmarkCircle02Icon from "@hugeicons-pro/core-stroke-sharp/CheckmarkCircle02Icon";
import CircleIcon from "@hugeicons-pro/core-stroke-sharp/CircleIcon";
import { useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { PaperFavourite } from "./PaperFavourite";
import { articleSections, scanPassages } from "./paperReview";
import { isSuggestion, paperPassagesOf } from "./passages";
import {
  approvedFindings,
  reviewPapers,
  type StudyState,
  toggleIn,
  type UpdateStudy,
} from "./useStudy";

/** Why reviewing and scanning are off: there is nothing to read yet. */
const NEEDS_TEXT =
  "Add the article's full text first: upload the PDF or paste the text.";

export function PaperToolbar({
  selectedId,
  state,
  update,
  onSelect,
}: {
  selectedId: string;
  state: StudyState;
  update: UpdateStudy;
  onSelect: (id: string) => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [excerpt, setExcerpt] = useState("");
  const list = reviewPapers(state);
  const paper = list.find((p) => p.id === selectedId) ?? list[0];
  const sections = paper ? articleSections(paper, state) : [];
  const index = list.findIndex((p) => p.id === paper?.id);
  const favourite = !!paper && state.favouritePapers.includes(paper.id);
  const reviewed = !!paper && state.readPapers.includes(paper.id);
  const passages = paper ? paperPassagesOf(paper, state) : [];
  const findings = approvedFindings(state);
  const topics = state.backgroundTopics.filter((t) => t.accepted);
  const links = state.links.filter((l) => l.paperId === paper?.id);
  const findingIds = new Set([
    ...passages.flatMap((p) => p.findingIds ?? []),
    ...links.map((l) => l.findingId),
  ]);
  const topicIds = new Set(passages.flatMap((p) => p.topicIds ?? []));
  const linkedIds = new Set(links.map((l) => l.passageId));
  const suggested = passages.filter(
    (p) => isSuggestion(p) && !linkedIds.has(p.id)
  ).length;
  const add = () => {
    if (!paper) {
      return;
    }
    const passage = {
      heading: "Excerpt",
      id: crypto.randomUUID(),
      text: excerpt.trim(),
    };
    update((s) => ({
      ...s,
      paperPassages: {
        ...s.paperPassages,
        [paper.id]: [
          ...(s.paperPassages[paper.id] ?? paperPassagesOf(paper, s)),
          passage,
        ],
      },
    }));
    setOpen(false);
  };
  const scan = () => {
    if (!paper) {
      return;
    }
    const matches = scanPassages(sections, findings, topics);
    const ids = new Set(matches.map((p) => p.id));
    update((s) => ({
      ...s,
      paperPassages: {
        ...s.paperPassages,
        [paper.id]: [
          // Scanning again replaces the suggestions not yet confirmed.
          ...(s.paperPassages[paper.id] ?? []).filter(
            (p) =>
              !(ids.has(p.id) || isSuggestion(p)) ||
              s.links.some((l) => l.passageId === p.id)
          ),
          ...matches.filter((m) => !s.links.some((l) => l.passageId === m.id)),
        ],
      },
    }));
    toast(
      matches.length
        ? `Found ${matches.length} matching passage${matches.length === 1 ? "" : "s"}.`
        : "No passages matched the current findings or topics."
    );
  };
  return (
    <div
      aria-label="Paper review"
      className="full-text__toolbar"
      role="toolbar"
    >
      <div className="full-text__actions">
        <Text variant="small">
          {paper ? `Paper ${index + 1} of ${list.length}` : "No papers"}
        </Text>
        <Button
          aria-label="Previous paper"
          disabled={index <= 0}
          onClick={() => onSelect(list[index - 1].id)}
          variant="no-border"
        >
          <Glyph icon={ArrowLeft01Icon} />
        </Button>
        <Button
          aria-label="Next paper"
          disabled={index >= list.length - 1}
          onClick={() => onSelect(list[index + 1].id)}
          variant="no-border"
        >
          <Glyph icon={ArrowRight01Icon} />
        </Button>
      </div>
      <Text variant="small">
        {suggested} suggested · {linkedIds.size} linked ·{" "}
        {findings.filter((f) => findingIds.has(f.id)).length}/{findings.length}{" "}
        findings · {topics.filter((t) => topicIds.has(t.id)).length}/
        {topics.length} topics
      </Text>
      <div className="full-text__actions">
        <PaperFavourite
          label="Favourite paper"
          paperId={paper?.id}
          pressed={favourite}
          update={update}
          variant="ghost"
        />
        <Button
          aria-pressed={reviewed}
          disabled={!sections.length}
          leadingIcon={
            <Glyph icon={reviewed ? CheckmarkCircle02Icon : CircleIcon} />
          }
          onClick={() =>
            paper &&
            update((s) => ({
              ...s,
              readPapers: toggleIn(s.readPapers, paper.id, !reviewed),
            }))
          }
          title={sections.length ? undefined : NEEDS_TEXT}
          variant="ghost"
        >
          {reviewed ? "Reviewed" : "Mark reviewed"}
        </Button>
        <Dialog
          footer={
            <>
              <Button onClick={() => setOpen(false)} variant="ghost">
                Cancel
              </Button>
              <Button disabled={!excerpt.trim()} onClick={add}>
                Save excerpt
              </Button>
            </>
          }
          onOpenChange={(next) => {
            setOpen(next);
            if (next) {
              setExcerpt("");
            }
          }}
          open={open}
          title="Add excerpt"
          trigger={
            <Button disabled={!paper} variant="ghost">
              Add excerpt
            </Button>
          }
        >
          <Textarea
            label="Excerpt"
            onValueChange={setExcerpt}
            rows={5}
            showLabel
            value={excerpt}
          />
        </Dialog>
        <Button
          disabled={!(sections.length && (findings.length || topics.length))}
          onClick={scan}
          title={sections.length ? undefined : NEEDS_TEXT}
          variant="ghost"
        >
          Scan for relevant passages
        </Button>
      </div>
    </div>
  );
}
