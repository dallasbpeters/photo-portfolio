import { Trash2 } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { PinKind } from "../../config/pinKinds";
import type { ReviewDoc, ReviewPin } from "../../config/review";
import {
  MAX_REVIEW_FIXES,
  type PrioritizedFix,
  prioritizedFixes,
  REVIEW_FIX_PRIORITIES,
  type ReviewFixPriority,
} from "../../config/reviewPriorities";
import type { ReviewRecord } from "../../services/reviewService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { type CollapsedBlocks, EditorBlock } from "./EditorBlock";

const PRIORITY_ITEMS = REVIEW_FIX_PRIORITIES.map(({ key, label }) => ({
  label,
  value: key,
}));

/** The note kind that puts a note in a priority; accessibility stays itself. */
const kindFor = (priority: ReviewFixPriority, kind: PinKind): PinKind => {
  if (priority === "must-fix") {
    return kind === "accessibility" ? kind : "issue";
  }
  return priority === "recommended" ? "recommendation" : "suggestion";
};

type DocUpdate = (update: (doc: ReviewDoc) => ReviewDoc) => void;

const editPin = (
  doc: ReviewDoc,
  id: string,
  edit: (pin: ReviewPin) => ReviewPin | null
): ReviewDoc => ({
  ...doc,
  screens: doc.screens.map((screen) =>
    screen.pins.some((pin) => pin.id === id)
      ? {
          ...screen,
          pins: screen.pins.flatMap((pin) => {
            if (pin.id !== id) {
              return [pin];
            }
            const next = edit(pin);
            return next ? [next] : [];
          }),
        }
      : screen
  ),
});

const retitleRecommendation = (
  doc: ReviewDoc,
  id: string,
  title: string
): ReviewDoc => ({
  ...doc,
  sections: doc.sections.map((section) => ({
    ...section,
    recommendations: section.recommendations?.map((r) =>
      r.id === id ? { ...r, title } : r
    ),
  })),
});

function FixRow({
  fix,
  onChange,
}: {
  fix: PrioritizedFix;
  onChange: DocUpdate;
}) {
  const isNote = fix.anchor.startsWith("note-");
  const isRecommendation = fix.anchor.startsWith("review-recommendation-");
  return (
    <li className="space-y-1">
      <p className="text-2xs text-white/60">
        {fix.label} · {fix.context}
      </p>
      <div className="flex items-center gap-2">
        {isNote || isRecommendation ? (
          <Input
            aria-label={`${fix.label} title`}
            onChange={(e) => {
              const title = e.target.value;
              onChange((doc) =>
                isNote
                  ? editPin(doc, fix.id, (pin) => ({ ...pin, title }))
                  : retitleRecommendation(doc, fix.id, title)
              );
            }}
            size="lg"
            value={fix.title}
          />
        ) : (
          <p className="flex-1 text-sm">{fix.title}</p>
        )}
        {isNote ? (
          <>
            <Select
              items={PRIORITY_ITEMS}
              onValueChange={(value) => {
                if (value !== null) {
                  onChange((doc) =>
                    editPin(doc, fix.id, (pin) => ({
                      ...pin,
                      kind: kindFor(value as ReviewFixPriority, pin.kind),
                    }))
                  );
                }
              }}
              value={fix.priority}
            >
              <SelectTrigger
                aria-label={`${fix.label} priority`}
                size="lg"
                width="fit"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              aria-label={`Delete ${fix.label}`}
              onClick={() =>
                onChange((doc) => editPin(doc, fix.id, () => null))
              }
              type="button"
              variant="ghost"
            >
              <Trash2 size={14} />
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}

/**
 * The priority fixes as the review page lists them, editable in place: a
 * fix's title, its priority, or the note itself. The list is still built
 * from the notes, so a change here is a change to that note.
 */
export function ReviewPriorityFixesEditor({
  collapse,
  doc,
  setDraft,
}: {
  collapse: CollapsedBlocks;
  doc: ReviewDoc;
  setDraft: Dispatch<SetStateAction<ReviewRecord>>;
}) {
  const onChange: DocUpdate = (update) =>
    setDraft((d) => ({ ...d, doc: update(d.doc) }));
  const fixes = prioritizedFixes(doc);
  return (
    <EditorBlock
      collapsed={collapse.isCollapsed("fixes")}
      onToggle={() => collapse.toggle("fixes")}
      title={`Priority fixes — ${fixes.length}`}
    >
      {fixes.length === 0 ? (
        <p className="text-sm text-white/60">
          Notes marked Issue, Accessibility, Recommendation or Suggestion show
          here.
        </p>
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-white/60">
            The page shows the first {MAX_REVIEW_FIXES}. Each one is a note:
            editing it here changes that note.
          </p>
          {REVIEW_FIX_PRIORITIES.map(({ key, label }) => {
            const group = fixes.filter((fix) => fix.priority === key);
            return group.length === 0 ? null : (
              <section className="space-y-3" key={key}>
                <h4 className="text-2xs text-white/70 uppercase tracking-micro-widest">
                  {label}
                </h4>
                <ol className="space-y-4">
                  {group.map((fix) => (
                    <FixRow fix={fix} key={fix.id} onChange={onChange} />
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </EditorBlock>
  );
}
