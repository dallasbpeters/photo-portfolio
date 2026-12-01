import ArrowDown01Icon from "@hugeicons-pro/core-stroke-sharp/ArrowDown01Icon";
import NoteAddIcon from "@hugeicons-pro/core-stroke-sharp/NoteAddIcon";
import { useState } from "react";
import { Button } from "../kit/Button";
import { Dialog } from "../kit/Dialog";
import { Text } from "../kit/Text";
import { Textarea } from "../kit/Textarea";
import { useToast } from "../kit/Toast";
import { Glyph } from "./Glyph";
import { paperCatalog, topicStatuses } from "./topicEvidence";
import type { StudyState } from "./useStudy";

interface Note {
  at: string;
  text: string;
}

const STATUS_WORD: Record<string, string> = {
  excluded: "Excluded",
  reviewed: "Reviewed",
  shortlisted: "Shortlisted",
};

const notesKey = (project: string, topicId: string) =>
  `pretext-topic-notes-${project}-${topicId}`;

function readNotes(project: string, topicId: string): Note[] {
  try {
    return JSON.parse(localStorage.getItem(notesKey(project, topicId)) ?? "[]");
  } catch {
    return [];
  }
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });

/**
 * Notes and review history for the selected finding or topic, at the foot
 * of Screening Progress: Add note is a ghost button, Review history a
 * disclosure with a chevron, so both read as actions.
 */
export function TopicNotes({
  project,
  state,
  topicId,
  topicName,
}: {
  project: string;
  state: StudyState;
  topicId: string;
  topicName: string;
}) {
  const { toast } = useToast();
  const [notes, setNotes] = useState(() => readNotes(project, topicId));
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const save = (next: Note[]) => {
    setNotes(next);
    try {
      localStorage.setItem(notesKey(project, topicId), JSON.stringify(next));
    } catch {
      // Kept for this visit without storage.
    }
  };
  const catalog = paperCatalog(state);
  const decisions = Object.entries(topicStatuses(state, topicId))
    .filter(([, status]) => STATUS_WORD[status])
    .map(([id, status]) => ({
      status: STATUS_WORD[status],
      title: catalog.find((p) => p.id === id)?.title ?? "A paper",
    }));
  const searches = state.searchLog.filter((s) => s.topic === topicName);

  return (
    <div className="topic-notes">
      {notes.length ? (
        <ul className="topic-notes__list">
          {notes.map((n) => (
            <li key={n.at}>
              <Text variant="small">{n.text}</Text>
              <Text className="topic-notes__when" variant="small">
                {when(n.at)}
              </Text>
            </li>
          ))}
        </ul>
      ) : null}
      <Dialog
        confirmLabel="Save note"
        description={topicName}
        onConfirm={() => {
          const text = draft.trim();
          if (!text) {
            return;
          }
          const note = { at: new Date().toISOString(), text };
          const before = notes;
          save([...notes, note]);
          setDraft("");
          toast("Note added.", {
            actionLabel: "Undo",
            onAction: () => save(before),
          });
        }}
        title="Add a note"
        trigger={
          <Button leadingIcon={<Glyph icon={NoteAddIcon} />} variant="ghost">
            Add note
          </Button>
        }
      >
        <Textarea
          label="Note"
          onValueChange={setDraft}
          placeholder="Why you kept or left out a paper, what to check later…"
          showLabel
          value={draft}
        />
      </Dialog>
      <Button
        aria-expanded={open}
        className="topic-notes__history"
        onClick={() => setOpen((o) => !o)}
        trailingIcon={<Glyph icon={ArrowDown01Icon} />}
        variant="no-border-text"
      >
        Review history
      </Button>
      {open ? (
        <ol className="topic-notes__list">
          {searches.map((s) => (
            <li key={`${s.date}-${s.query}`}>
              <Text variant="small">
                Searched “{s.query}”: {s.records} records
              </Text>
              <Text className="topic-notes__when" variant="small">
                {s.date}
              </Text>
            </li>
          ))}
          {decisions.map((d) => (
            <li key={d.title}>
              <Text variant="small">
                {d.status}: {d.title}
              </Text>
            </li>
          ))}
          {searches.length || decisions.length ? null : (
            <li>
              <Text className="notice" variant="small">
                Nothing decided on this topic yet.
              </Text>
            </li>
          )}
        </ol>
      ) : null}
    </div>
  );
}
