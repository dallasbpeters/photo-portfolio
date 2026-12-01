import AddCircleIcon from "@hugeicons-pro/core-stroke-sharp/AddCircleIcon";
import AiMagicIcon from "@hugeicons-pro/core-stroke-sharp/AiMagicIcon";
import Delete02Icon from "@hugeicons-pro/core-stroke-sharp/Delete02Icon";
import InformationCircleIcon from "@hugeicons-pro/core-stroke-sharp/InformationCircleIcon";
import PencilIcon from "@hugeicons-pro/core-stroke-sharp/PencilIcon";
import { type ReactNode, useState } from "react";
import { Alert } from "../kit/Alert";
import { Badge } from "../kit/Badge";
import { Button } from "../kit/Button";
import { Card } from "../kit/Card";
import { Dialog } from "../kit/Dialog";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Tooltip } from "../kit/Tooltip";
import type { BackgroundTopic } from "./backgroundTopics";
import { ScreeningDots, screeningCounts } from "./EvidenceFindings";
import { Glyph } from "./Glyph";
import { resultById } from "./studyData";
import type { StudyState, UpdateStudy } from "./useStudy";

export function BackgroundTopicList({
  state,
  update,
  active,
  legend,
  onSelect,
}: {
  state: StudyState;
  update: UpdateStudy;
  active?: string;
  legend: ReactNode;
  onSelect: (id: string) => void;
}) {
  const [editor, setEditor] = useState<BackgroundTopic | null>(null);
  const { toast } = useToast();
  const topics = state.backgroundTopics;
  /** Removes a topic where it stood in the list, with a minute to undo. */
  const remove = (topic: BackgroundTopic) => {
    const at = topics.findIndex((t) => t.id === topic.id);
    update((s) => ({
      ...s,
      backgroundTopics: s.backgroundTopics.filter((t) => t.id !== topic.id),
    }));
    if (editor?.id === topic.id) {
      setEditor(null);
    }
    toast(`Removed “${topic.title}”.`, {
      actionLabel: "Undo",
      onAction: () =>
        update((s) => ({
          ...s,
          backgroundTopics: [
            ...s.backgroundTopics.slice(0, at),
            topic,
            ...s.backgroundTopics.slice(at),
          ],
        })),
    });
  };
  const proposed = topics.filter((topic) => !topic.accepted).length;
  const candidates = state.resultOrder
    .flatMap((id) => {
      const row = resultById.get(id);
      return row
        ? [
            {
              accepted: false,
              description: row.finding,
              id: `topic-${id}`,
              title: row.title,
            },
          ]
        : [];
    })
    .filter(
      (row) => !topics.some((t) => t.id === row.id || t.title === row.title)
    );

  function save() {
    if (!editor?.title.trim()) {
      return;
    }
    const topic = { ...editor, title: editor.title.trim() };
    update((s) => ({
      ...s,
      backgroundTopics: s.backgroundTopics.some((t) => t.id === topic.id)
        ? s.backgroundTopics.map((t) => (t.id === topic.id ? topic : t))
        : [...s.backgroundTopics, topic],
    }));
    onSelect(topic.id);
    setEditor(null);
  }
  const editingExisting = topics.some((t) => t.id === editor?.id);
  const counts = (id: string) => screeningCounts(state, id);
  return (
    <div className="topic-list">
      <Text as="h3" className="topic-list__heading" variant="section-heading">
        Background topics ({topics.length})
        <Tooltip content="Subjects to read up on for your introduction and discussion, such as the disease or the standard treatment. You can add them at any time, even before you have Key findings.">
          <Button
            aria-label="What is a background topic?"
            className="screening__score-info"
            leadingIcon={<Glyph icon={InformationCircleIcon} />}
            variant="no-border-text"
          />
        </Tooltip>
      </Text>
      {legend}
      {proposed > 0 && (
        <Alert className="topic-list__notice" variant="info">
          Pretext proposed {proposed} background{" "}
          {proposed === 1 ? "topic" : "topics"} from your study objectives that
          you may want to search and synthesise literature for.
        </Alert>
      )}
      {topics.map((topic) => (
        <Card
          aria-label={topic.title}
          className="topic-card"
          data-current={active === topic.id || undefined}
          key={topic.id}
        >
          <div className="evidence-list">
            <div className="topic-card__header">
              <Button
                aria-pressed={active === topic.id}
                onClick={() => onSelect(topic.id)}
                variant="no-border-text"
              >
                {topic.title}
              </Button>
              <ScreeningDots
                hasShortlisted={counts(topic.id).papersShortlisted > 0}
                searched={counts(topic.id).papersFound > 0}
              />
              <Button
                aria-label={`Edit ${topic.title}`}
                leadingIcon={<Glyph icon={PencilIcon} />}
                onClick={() => setEditor(topic)}
                variant="no-border-text"
              />
              <Button
                aria-label={`Remove ${topic.title}`}
                leadingIcon={<Glyph icon={Delete02Icon} />}
                onClick={() => remove(topic)}
                variant="no-border-text"
              />
            </div>
            {Boolean(topic.description) && (
              <Text className="topic-card__description" variant="small">
                {topic.description}
              </Text>
            )}

            {counts(topic.id).papersFound > 0 ? (
              <Text className="topic-card__results" variant="small">
                {counts(topic.id).papersFound} results ·{" "}
                {counts(topic.id).papersShortlisted} shortlisted
              </Text>
            ) : null}
            {topic.accepted ? null : (
              // Decided in the centre pane, where the topic can be read in
              // full; the card only says it is waiting.
              <Badge className="topic-card__status" variant="optional">
                Proposed
              </Badge>
            )}
          </div>
        </Card>
      ))}
      {editor !== null && (
        <Dialog
          onOpenChange={(open) => {
            if (!open) {
              setEditor(null);
            }
          }}
          open
          showActions={false}
          title={editingExisting ? "Edit topic" : "Add topic"}
        >
          <form
            className="evidence-list"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Textarea
              label="Topic title"
              onValueChange={(title) => setEditor({ ...editor, title })}
              rows={2}
              showLabel
              value={editor.title}
            />
            <Textarea
              label="Description"
              onValueChange={(description) =>
                setEditor({ ...editor, description })
              }
              rows={4}
              showLabel
              value={editor.description}
            />
            <Button disabled={!editor.title.trim()} type="submit">
              {editingExisting ? "Save changes" : "Save topic"}
            </Button>
            <Button onClick={() => setEditor(null)} variant="ghost">
              Cancel
            </Button>
          </form>
        </Dialog>
      )}
      <Button
        className="topic-list__action"
        leadingIcon={<Glyph icon={AddCircleIcon} />}
        onClick={() =>
          setEditor({
            accepted: true,
            description: "",
            id: crypto.randomUUID(),
            title: "",
          })
        }
        variant="ghost"
      >
        Add topic
      </Button>
      <Button
        className="topic-list__action"
        disabled={!candidates.length}
        leadingIcon={<Glyph icon={AiMagicIcon} />}
        onClick={() =>
          update((s) => ({
            ...s,
            backgroundTopics: [
              ...s.backgroundTopics,
              ...candidates
                .slice(0, 2)
                .filter(
                  (t) =>
                    !s.backgroundTopics.some((current) => current.id === t.id)
                ),
            ],
          }))
        }
        variant="ghost"
      >
        Propose more topics
      </Button>
    </div>
  );
}
